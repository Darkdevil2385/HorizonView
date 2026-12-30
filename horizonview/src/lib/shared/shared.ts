/** Timer und Zettel, die alle Geräte gemeinsam sehen. Prüft und ändert den Stand, läuft auf dem Server und in der Vorschau. */

export interface Countdown {
	id: string;
	name: string;
	icon?: string;
	color?: string;
	/** Eingestellte Dauer in Millisekunden */
	total: number;
	/** Läuft bis dahin (Uhr des Servers). Fehlt es, ist er angehalten und `left` gilt. */
	end?: number;
	left?: number;
	/** Wer Bescheid bekommt, `notify.…` */
	notify?: string;
	/** Text der Nachricht, in der Sprache des Dashboards */
	message?: string;
	/** Nachricht ist raus */
	sent?: boolean;
	/** Einem Sprachgerät angesagt, liegt in Home Assistant und nicht hier */
	spoken?: boolean;
}
export interface Note {
	id: string;
	/** Name der Pinnwand, leer: die erste */
	board: string;
	text: string;
	color?: string;
	by?: string;
	at: number;
	pin?: boolean;
	/** Verschwindet dann von selbst */
	until?: number;
}
export interface Shared {
	timers: Countdown[];
	notes: Note[];
}
/** Antwort des Servers. `now` gleicht falsch gehende Uhren aus. */
export type SharedAnswer = Shared & { now: number };

export type Change =
	| { do: 'start'; name: string; ms: number; icon?: string; color?: string; notify?: string; message?: string }
	| { do: 'pause' | 'resume' | 'again' | 'stop'; id: string }
	| { do: 'more'; id: string; ms: number }
	| { do: 'note'; id?: string; text: string; board?: string; color?: string; by?: string; pin?: boolean; /** Tage bis zum Verschwinden, 0: bleibt */ days?: number }
	| { do: 'unnote'; id: string };

export const MAX_MS = 24 * 3_600_000;
export const MAX_TIMERS = 12;
export const MAX_NOTES = 100;
export const MAX_TEXT = 600;
/** So lange steht ein abgelaufener Timer noch da, wenn ihn niemand wegtippt */
export const STAY = 15 * 60_000;

const HEX = /^#[0-9a-f]{6}$/i;
const ICON = /^[a-z0-9-]{1,40}:[a-z0-9-]{1,80}$/;
export const RECEIVER = /^notify\.[a-z0-9_]{1,120}$/;
const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const color = (v: unknown) => (typeof v === 'string' && HEX.test(v) ? v : undefined);
const span = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_MS ? Math.round(v) : undefined);

/** Abgelaufenes und Verschwundenes weglassen */
export const tidy = (s: Shared, now: number): Shared => ({
	timers: s.timers.filter((x) => x.end === undefined || now - x.end < STAY),
	notes: s.notes.filter((n) => !n.until || n.until > now)
});
export const leftOf = (x: Countdown, now: number) => Math.max(0, x.end === undefined ? (x.left ?? 0) : x.end - now);
export const isDone = (x: Countdown, now: number) => x.end !== undefined && x.end <= now;

/** Was der Knopf in der Kopfzeile zeigt: was zuerst abläuft, sonst ein angehaltener. `more`: so viele gibt es noch. */
export function nextTimer(timers: Countdown[], now: number): { name: string; left: number; still: boolean; more: number } | undefined {
	const [first] = [...timers].sort((a, b) => Number(a.end === undefined) - Number(b.end === undefined) || leftOf(a, now) - leftOf(b, now));
	return first && { name: first.name, left: leftOf(first, now), still: first.end === undefined, more: timers.length - 1 };
}

/** Neuer Stand nach einer Änderung, oder warum sie nicht geht */
export function apply(state: Shared, sent: unknown, now: number, id: string): Shared | { error: string } {
	const c = (sent ?? {}) as Record<string, unknown>;
	const s = tidy(state, now);
	const timer = (fn: (x: Countdown) => Countdown | undefined): Shared => ({ ...s, timers: s.timers.flatMap((x) => (x.id === c.id ? (fn(x) ?? []) : x)) });
	switch (c.do) {
		case 'start': {
			const total = span(c.ms);
			if (!total || total < 1000) return { error: 'Ungültige Dauer' };
			if (s.timers.length >= MAX_TIMERS) return { error: 'Es laufen schon sehr viele Timer' };
			const notify = typeof c.notify === 'string' && RECEIVER.test(c.notify) ? c.notify : undefined;
			return { ...s, timers: [...s.timers, { id, name: line(c.name, 60), icon: typeof c.icon === 'string' && ICON.test(c.icon) ? c.icon : undefined, color: color(c.color), total, end: now + total, notify, message: notify ? line(c.message, 160) : undefined }] };
		}
		case 'pause':
			return timer((x) => (x.end === undefined || x.end <= now ? x : { ...x, left: x.end - now, end: undefined }));
		case 'resume':
			return timer((x) => (x.end === undefined ? { ...x, end: now + (x.left ?? x.total), left: undefined } : x));
		case 'again':
			return timer((x) => ({ ...x, end: now + x.total, left: undefined, sent: undefined }));
		case 'stop':
			return timer(() => undefined);
		case 'more': {
			const by = span(c.ms);
			if (!by) return { error: 'Ungültige Dauer' };
			return timer((x) => {
				// Ein abgelaufener läuft ab jetzt weiter, sonst käme „+1 Minute“ schon wieder abgelaufen heraus
				const left = Math.min(MAX_MS, Math.max(1000, leftOf(x, now) + by));
				const next = { ...x, total: Math.max(x.total, left), sent: undefined };
				return x.end === undefined ? { ...next, left } : { ...next, end: now + left };
			});
		}
		case 'note': {
			const text = typeof c.text === 'string' ? c.text.replace(/\r/g, '').trim().slice(0, MAX_TEXT) : '';
			if (!text) return { error: 'Der Zettel ist leer' };
			const old = s.notes.find((n) => n.id === c.id);
			if (c.id !== undefined && !old) return { error: 'Den Zettel gibt es nicht mehr' };
			if (!old && s.notes.length >= MAX_NOTES) return { error: 'Die Pinnwand ist voll' };
			const days = typeof c.days === 'number' && c.days >= 0 && c.days <= 366 ? c.days : undefined;
			const note: Note = {
				id: old?.id ?? id,
				board: old ? old.board : line(c.board, 40),
				text,
				color: color(c.color),
				by: old ? old.by : line(c.by, 40) || undefined,
				at: old?.at ?? now,
				pin: c.pin === true || undefined,
				until: days === undefined ? old?.until : days ? now + days * 86_400_000 : undefined
			};
			return { ...s, notes: old ? s.notes.map((n) => (n === old ? note : n)) : [note, ...s.notes] };
		}
		case 'unnote':
			return { ...s, notes: s.notes.filter((n) => n.id !== c.id) };
	}
	return { error: 'Ungültige Angabe' };
}

/** Zettel einer Pinnwand: angeheftete zuerst, dann die neuesten */
export const notesOf = (notes: Note[], board: string) =>
	notes.filter((n) => n.board === board.trim().replace(/\s+/g, ' ').slice(0, 40)).sort((a, b) => Number(Boolean(b.pin)) - Number(Boolean(a.pin)) || b.at - a.at);

/** `1:05:09`, `12:30`, `0:07`. Aufgerundet, damit ein neuer Timer mit seiner vollen Dauer beginnt. */
export function timeText(ms: number): string {
	const all = Math.max(0, Math.ceil(ms / 1000));
	const two = (n: number) => String(n).padStart(2, '0');
	const h = Math.floor(all / 3600);
	return `${h ? `${h}:${two(Math.floor((all % 3600) / 60))}` : Math.floor(all / 60)}:${two(all % 60)}`;
}
