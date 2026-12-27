import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Keys } from '../src/lib/types.ts';
import { gameArtwork } from './games.ts';
import type { Store } from './store.ts';

export interface Artwork {
	/** breites Hintergrundbild und Schriftzug */
	picture?: string;
	logo?: string;
	/** Handlung, Bewertung von 0 bis 10, Genres, Jahr und Länge */
	info?: { overview?: string; rating?: number; genres?: string[]; year?: string; minutes?: number };
}
interface Image {
	file_path?: string;
	vote_average?: number;
	iso_639_1?: string | null;
	aspect_ratio?: number;
}
interface Hit {
	id: number;
	media_type?: string;
	title?: string;
	name?: string;
	original_title?: string;
	original_name?: string;
	release_date?: string;
	first_air_date?: string;
	popularity?: number;
}

const API = 'https://api.themoviedb.org/3';
const IMAGES = 'https://image.tmdb.org/t/p';
const KEEP = 14 * 86_400_000;
export const plain = (s = '') => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();

/** Bester Treffer: gleicher Name zählt am meisten, dann das Jahr, dann die Bekanntheit */
export function bestHit(hits: Hit[], title: string, year = ''): Hit | undefined {
	const wanted = plain(title);
	const score = (h: Hit) => {
		const names = [h.title, h.name, h.original_title, h.original_name].map(plain).filter(Boolean);
		const same = names.includes(wanted) ? 1000 : names.some((n) => n.startsWith(wanted) || wanted.startsWith(n)) ? 400 : 0;
		const right = year && (h.release_date || h.first_air_date || '').startsWith(year) ? 300 : 0;
		return same ? same + right + Math.min(200, h.popularity ?? 0) : 0;
	};
	return hits.filter((h) => (h.media_type === 'movie' || h.media_type === 'tv') && score(h) > 0).sort((a, b) => score(b) - score(a))[0];
}
export function bestLogo(logos: Image[]): string | undefined {
	const score = (i: Image) => ({ de: 40, en: 30 })[i.iso_639_1 ?? ''] ?? (i.iso_639_1 ? 0 : 20);
	return logos.filter((i) => i.file_path && !i.file_path.endsWith('.svg')).sort((a, b) => score(b) + (b.vote_average ?? 0) - score(a) - (a.vote_average ?? 0))[0]?.file_path;
}

/** Leeres fällt weg, eine Bewertung aus zwei Stimmen sagt nichts */
export function infoOf(d: any): Artwork['info'] {
	const info = {
		overview: String(d.overview ?? '').trim().slice(0, 1200) || undefined,
		rating: d.vote_count >= 10 && d.vote_average ? Math.round(d.vote_average * 10) / 10 : undefined,
		genres: (d.genres ?? []).map((g: { name?: string }) => g.name).filter(Boolean).slice(0, 3),
		year: String(d.release_date || d.first_air_date || '').slice(0, 4) || undefined,
		minutes: d.runtime || undefined
	};
	return JSON.parse(JSON.stringify(info));
}

type Cache = Record<string, { at: number; art: Artwork }>;
let cache: Promise<Cache> | undefined;
const running = new Map<string, Promise<Artwork>>();

/** Nach einem neuen Schlüssel wird alles neu gesucht */
export async function forgetArtwork(store: Store) {
	cache = undefined;
	await rm(join(store.dir, 'artwork.json'), { force: true });
}

interface Fan {
	url?: string;
	lang?: string;
	likes?: string;
}
/** Bei Filmen hat Fanart.tv oft die schöneren Schriftzüge */
async function fanart(key: string, id: number): Promise<Artwork> {
	const res = await fetch(`https://webservice.fanart.tv/v3/movies/${id}?api_key=${key}`, { signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
	if (!res?.ok) return {};
	const data = (await res.json()) as Record<string, Fan[] | undefined>;
	const score = (i: Fan) => ({ de: 3e6, en: 2e6 })[i.lang ?? ''] ?? (!i.lang || i.lang === '00' ? 1e6 : 0);
	const best = (list: Fan[] = []) => list.filter((i) => i.url).sort((a, b) => score(b) + Number(b.likes ?? 0) - score(a) - Number(a.likes ?? 0))[0]?.url?.replace(/^http:/, 'https:');
	return { logo: best(data.hdmovielogo) ?? best(data.movielogo), picture: data.moviebackground?.[0]?.url?.replace(/^http:/, 'https:') };
}

/** Film- und Serienbilder von TMDB und Fanart.tv, Spiele von IGDB. Ohne Schlüssel oder Treffer leer. */
export async function artwork(store: Store, { tmdb = '', fanart: fan, igdbId, igdbSecret }: Keys, title: string, year: string, kind: string): Promise<Artwork> {
	title = title.trim().slice(0, 120);
	year = /^\d{4}$/.test(year) ? year : '';
	const game = kind === 'game';
	kind = kind === 'tv' || kind === 'movie' ? kind : 'multi';
	const games = Boolean(game && igdbId && igdbSecret);
	if ((!tmdb && !games) || title.length < 2) return {};
	const file = join(store.dir, 'artwork.json');
	cache ??= readFile(file, 'utf8').then((raw) => JSON.parse(raw)).catch(() => ({}));
	const known = await cache;
	// Die 2 am Ende: ältere Einträge kennen noch keine Angaben zum Film
	const key = `${plain(title)}|${year}|${game ? 'game' : kind}|2`;
	if (known[key] && Date.now() - known[key].at < KEEP) return known[key].art;
	const active = running.get(key);
	if (active) return active;

	const get = async (path: string, query: Record<string, string>) => {
		// Neue Schlüssel sind lange Tokens für den Header, alte kurze gehören in die Adresse
		const long = tmdb.length > 60;
		const params = new URLSearchParams(long ? query : { ...query, api_key: tmdb });
		const res = await fetch(`${API}${path}?${params}`, { headers: long ? { Authorization: `Bearer ${tmdb}` } : {}, signal: AbortSignal.timeout(10_000) });
		if (!res.ok) throw new Error(`TMDB antwortet mit ${res.status}`);
		return (await res.json()) as any;
	};
	const film = async (): Promise<Artwork> => {
		const { results = [] } = await get(`/search/${kind}`, { query: title, language: 'de-DE', ...(year && kind !== 'multi' ? { [kind === 'tv' ? 'first_air_date_year' : 'year']: year } : {}) });
		const hit = bestHit((results as Hit[]).map((h) => ({ ...h, media_type: h.media_type ?? kind })), title, year);
		const art: Artwork = {};
		if (hit) {
			const more = await get(`/${hit.media_type}/${hit.id}`, { language: 'de-DE', append_to_response: 'images', include_image_language: 'de,en,null' });
			const { backdrops = [], logos = [] } = more.images ?? {};
			art.info = infoOf(more);
			// Ohne Sprache heißt: ohne Schrift im Bild
			const clean = (backdrops as Image[]).filter((i) => !i.iso_639_1);
			const picture = (clean.length ? clean : (backdrops as Image[])).sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0]?.file_path;
			const logo = bestLogo(logos);
			if (picture) art.picture = `${IMAGES}/w1280${picture}`;
			if (logo) art.logo = `${IMAGES}/w500${logo}`;
			if (fan && hit.media_type === 'movie') {
				const better = await fanart(fan, hit.id);
				art.logo = better.logo ?? art.logo;
				art.picture = better.picture ?? art.picture;
			}
		}
		return art;
	};
	const job = (async (): Promise<Artwork> => {
		const found = games ? await gameArtwork(igdbId!, igdbSecret!, title) : undefined;
		const art = found ?? (tmdb ? await film() : {});
		known[key] = { at: Date.now(), art };
		const recent = Object.entries(known).sort((a, b) => b[1].at - a[1].at).slice(0, 400);
		await mkdir(store.dir, { recursive: true });
		await writeFile(file, JSON.stringify(Object.fromEntries(recent)), 'utf8').catch(() => {});
		return art;
	})()
		.catch((e) => {
			console.error('HorizonView: Filmbild nicht gefunden:', (e as Error).message);
			return {};
		})
		.finally(() => running.delete(key));
	running.set(key, job);
	return job;
}
