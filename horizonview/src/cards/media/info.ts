import { titleOf } from './apps';

type Attributes = Record<string, any>;

/** Was ein Gerät laut Home Assistant kann (`supported_features`) */
export const CAN = { pause: 1, seek: 2, volume: 4, mute: 8, previous: 16, next: 32, on: 128, off: 256, step: 1024, source: 2048, play: 16384, shuffle: 32768, sound: 65536, repeat: 262144 };
/** Ohne Angabe wird nichts ausgeblendet */
export const can = (a: Attributes | undefined, what: keyof typeof CAN) => a?.supported_features === undefined || Boolean(a.supported_features & CAN[what]);

/** Musik, Radio und Podcasts haben ein quadratisches Cover statt eines Filmbilds */
export const isMusic = (a: Attributes) => Boolean(a.media_artist) || /^(music|audio|podcast|track|album|playlist)/i.test(String(a.media_content_type ?? '')) || /audio/i.test(String(a.media_type ?? ''));

/** Länge in Sekunden, 0 wenn unbekannt */
export const lengthOf = (a: Attributes) => Number(a.media_duration) || Number(a.duration_ticks) / 1e7 || 0;

/** Radio und Fernsehsender haben kein Ende */
export const isLive = (a: Attributes) => Boolean(titleOf(a)) && !lengthOf(a) && (isMusic(a) || /channel/i.test(String(a.media_content_type ?? '')));

/** Bildformat, wie es der Medienserver meldet */
export function pictureFormat(a: Attributes): string | undefined {
	const text = `${a.dynamic_range ?? ''} ${a.video_range_type ?? ''} ${a.video_range ?? ''} ${a.dv_profile != null ? 'dovi' : ''}`;
	if (/dovi|dolby/i.test(text)) return 'Dolby Vision';
	if (/hdr10(plus|\+)/i.test(text)) return 'HDR10+';
	return /hdr10/i.test(text) ? 'HDR10' : /hlg/i.test(text) ? 'HLG' : /hdr/i.test(text) ? 'HDR' : undefined;
}

/** Angaben, die bei der Filmsuche dazukommen */
export interface FilmInfo {
	overview?: string;
	rating?: number;
	genres?: string[];
	year?: string;
	minutes?: number;
}
export interface Fact {
	text: string;
	/** mit Rand, z. B. Bildformat */
	badge?: boolean;
	icon?: string;
}
/** Jahr, Genre, Bewertung und Ähnliches. Was der Medienserver weiß, geht vor. */
export function factsOf(a: Attributes, info: FilmInfo | undefined, number: (n: number) => string): Fact[] {
	if (!titleOf(a) || isMusic(a)) return [];
	const stars = Number(a.community_rating) || info?.rating;
	const age = String(a.official_rating ?? '').replace(/^(FSK|DE)[- ]?(\d+)$/i, 'FSK $2');
	const genres = (Array.isArray(a.genres) && a.genres.length ? a.genres : (info?.genres ?? [])).slice(0, 2);
	const format = pictureFormat(a);
	const out: Fact[] = [];
	if (stars) out.push({ text: number(stars), icon: 'mdi:star' });
	if (a.media_year ?? a.year ?? info?.year) out.push({ text: String(a.media_year ?? a.year ?? info?.year) });
	if (genres.length) out.push({ text: genres.join(', ') });
	if (age) out.push({ text: age, badge: true });
	if (format) out.push({ text: format, badge: true });
	return out;
}

/** Zeile unter dem Titel. `named`: Der Name der Serie steht schon als Schriftzug darüber. */
export function lineOf(a: Attributes, named = false): string {
	const title = titleOf(a);
	if (a.media_series_title) {
		const episode = a.media_season != null && a.media_episode != null ? `S${a.media_season} E${a.media_episode}` : '';
		const own = a.media_title && a.media_title !== a.media_series_title ? a.media_title : '';
		return [named ? '' : own && a.media_series_title, episode, named ? own : ''].filter(Boolean).join(' · ');
	}
	// Bei Podcasts heißen beide gleich, ein Sender ohne Liedangabe steht schon im Titel
	return [a.media_artist, a.media_album_name].filter((x, i, all) => x && all.indexOf(x) === i && String(x).toLowerCase() !== title.toLowerCase()).join(' · ');
}

/** Wo es läuft. Der Medienserver kennt den Namen des Geräts, sonst zählt der eingetragene. */
export const deviceOf = (a: Attributes, name: string, title: string): string => (title && a.client && a.device_name ? a.device_name : name);
