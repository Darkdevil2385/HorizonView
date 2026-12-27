import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { APPS } from './apps';
import type { FilmInfo } from './info';

export interface Artwork {
	picture?: string;
	logo?: string;
	info?: FilmInfo;
}
type Attributes = Record<string, any>;
const known = new Map<string, Promise<Artwork>>();

/** Wonach gesucht wird. Leer bei Musik, App-Namen und Ähnlichem, dafür gibt es kein Filmbild. */
export function artworkQuery(a: Attributes, id = ''): { title: string; kind: string; year?: string } | undefined {
	const type = String(a.media_content_type ?? '').toLowerCase();
	if (a.media_artist || type === 'music' || type === 'channel') return undefined;
	const title = String(a.media_series_title || a.media_title || '').trim();
	const plain = title.toLowerCase();
	const app = [a.app_name, a.app_id, a.source, 'android tv', 'unknown', 'none', 'idle', 'home'].map((x) => String(x ?? '').toLowerCase());
	if (title.length < 2 || app.includes(plain) || APPS.some(([name]) => name.toLowerCase() === plain) || /^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(title)) return undefined;
	const year = /^\d{4}$/.test(String(a.media_year ?? '')) ? { year: String(a.media_year) } : {};
	if (type === 'game' || /playstation|ps[45]|psn|xbox/i.test(id)) return { title, kind: 'game', ...year };
	return { title, kind: a.media_series_title || type.startsWith('tv') || type === 'episode' ? 'tv' : type === 'movie' ? 'movie' : '', ...year };
}

export function findArtwork(q: { title: string; kind: string; year?: string }): Promise<Artwork> {
	const { tmdb, igdbId, igdbSecret } = app.boot?.keys ?? {};
	if (!tmdb && !(igdbId && igdbSecret)) return Promise.resolve({});
	const query = new URLSearchParams(q).toString();
	let job = known.get(query);
	if (!job) {
		job = ha.headers().then((headers) => fetch(`hv/artwork?${query}`, { headers })).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
		known.set(query, job);
	}
	return job;
}
