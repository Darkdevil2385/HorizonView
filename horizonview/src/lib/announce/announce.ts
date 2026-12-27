/** Durchsagen: gemeinsame Regeln für Server und Browser */
export interface Announcement {
	id: number;
	text: string;
	/** Wer sie geschickt hat */
	by?: string;
	/** Nur auf diesen Dashboards, sonst überall */
	to?: string[];
	/** Gerät, das sie geschickt hat. Dort erscheint sie nicht. */
	from?: string;
	at: number;
}
/** `last`: bis hierhin ist alles zugestellt */
export interface Announced {
	list: Announcement[];
	last: number;
}
export interface AnnounceConfig {
	on?: boolean;
	sound?: string;
	volume?: number;
	/** Sprachausgabe von Home Assistant, leer: von selbst, `text`: nicht vorlesen */
	voice?: string;
	/** So lange steht sie da, 0: bis jemand tippt */
	seconds?: number;
	/** In dieser Zeit ohne Ton */
	quietFrom?: string;
	quietTo?: string;
	phrases?: { text?: string }[];
}
export const MAX_ANNOUNCE = 300;
/** Ältere bekommt niemand mehr, auch nicht nach einer Unterbrechung */
export const ANNOUNCE_FRESH = 60_000;

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');
/** Prüft, was ein Browser schickt */
export function announcement(sent: unknown, id: number, now: number): Announcement | { error: string } {
	const c = (sent ?? {}) as Record<string, unknown>;
	const text = line(c.text, MAX_ANNOUNCE);
	if (!text) return { error: 'Die Durchsage ist leer' };
	const to = Array.isArray(c.to) ? c.to.filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(0, 50) : [];
	return { id, text, by: line(c.by, 40) || undefined, to: to.length ? to : undefined, from: line(c.from, 40) || undefined, at: now };
}
/** Ist sie für dieses Gerät gedacht? */
export const isFor = (a: Announcement, device: string, dashboard: string | undefined) => a.from !== device && (!a.to || a.to.includes(dashboard ?? ''));

export interface Voice {
	engine_id: string;
	name?: string;
	supported_languages?: string[];
	deprecated?: boolean;
}
/** Passende Sprache einer Stimme, z. B. `de_DE` für `de` */
export const languageOf = (v: Voice, language: string) => v.supported_languages?.find((x) => x.toLowerCase().replace('_', '-') === language.toLowerCase()) ?? v.supported_languages?.find((x) => x.toLowerCase().split(/[-_]/)[0] === language.split('-')[0]);
/** Ohne Auswahl: eine, die unsere Sprache kann, am liebsten eine im Haus statt im Internet */
export function voiceFor(voices: Voice[], wanted: string | undefined, language: string): Voice | undefined {
	if (wanted === 'text') return;
	if (wanted) return voices.find((v) => v.engine_id === wanted);
	const fine = voices.filter((v) => !v.deprecated && languageOf(v, language));
	return fine.find((v) => /piper/i.test(v.engine_id)) ?? fine[0];
}
export const speechId = (v: Voice, text: string, language: string) => {
	const lang = languageOf(v, language);
	return `media-source://tts/${v.engine_id}?message=${encodeURIComponent(text)}${lang ? `&language=${encodeURIComponent(lang)}` : ''}`;
};
