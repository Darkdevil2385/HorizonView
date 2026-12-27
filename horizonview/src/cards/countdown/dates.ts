import { daysUntil, startOfDay } from '$lib/ha/format';
import type { CalEvent } from '../calendar/events';

export type DayKind = '' | 'year' | 'birthday' | 'since';
export interface DayItem {
	name?: string;
	kind?: DayKind;
	/** `2026-12-24` */
	date?: string;
	/** `18:30`, nur bei einmaligen Tagen */
	time?: string;
	icon?: string;
	color?: string;
	image?: string;
	person?: string;
	/** Beginn der Vorfreude, füllt den Ring */
	from?: string;
	/** `false`: Alter nicht nennen */
	age?: boolean;
}
export interface Day {
	id: string;
	name: string;
	kind: DayKind;
	date: Date;
	/** Hat eine Uhrzeit */
	exact: boolean;
	/** Tage bis dahin, bei „seit“ die vergangenen */
	days: number;
	/** So alt oder so viele Jahre an diesem Tag */
	age?: number;
	icon: string;
	color?: string;
	image?: string;
	person?: string;
	/** Anteil der Wartezeit, der schon vorbei ist */
	part?: number;
}

export function parseDay(text: unknown, time?: unknown): Date | undefined {
	const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(text ?? ''));
	if (!d) return;
	const t = /^(\d\d):(\d\d)/.exec(String(time ?? ''));
	const date = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t?.[1] ?? 0), Number(t?.[2] ?? 0));
	return Number.isNaN(date.getTime()) ? undefined : date;
}
/** Derselbe Tag in einem anderen Jahr. Der 29. Februar rückt sonst auf den 1. März. */
const inYear = (d: Date, year: number) => new Date(year, d.getMonth(), d.getDate());
const ICONS: Record<DayKind, string> = { '': 'mdi:calendar-star', year: 'mdi:calendar-heart', birthday: 'mdi:cake-variant', since: 'mdi:timer-sand-complete' };

/** Nächstes Mal, `undefined`: vorbei oder ohne Datum. `keep`: so viele Tage danach noch zeigen. */
export function nextOf(item: DayItem, id: string, now: Date, keep = 0): Day | undefined {
	const start = parseDay(item.date, item.kind ? undefined : item.time);
	if (!start) return;
	const kind = item.kind ?? '';
	const base = { id, name: item.name?.trim() ?? '', kind, icon: item.icon || ICONS[kind], color: item.color, image: item.image, person: item.person };
	if (kind === 'since') {
		const days = -daysUntil(start, now);
		return days < 0 ? undefined : { ...base, date: start, exact: false, days };
	}
	if (!kind) {
		const days = daysUntil(start, now);
		if (days < -keep) return;
		const from = parseDay(item.from);
		const part = from && start > from ? Math.min(1, Math.max(0, (now.getTime() - from.getTime()) / (start.getTime() - from.getTime()))) : undefined;
		return { ...base, date: start, exact: Boolean(item.time), days, part };
	}
	const today = startOfDay(now, -keep);
	let date = inYear(start, today.getFullYear());
	if (date < today) date = inYear(start, today.getFullYear() + 1);
	const age = date.getFullYear() - start.getFullYear();
	return { ...base, date, exact: false, days: daysUntil(date, now), age: item.age !== false && age > 0 ? age : undefined };
}

/** Ostersonntag, gregorianisch */
export function easter(year: number): Date {
	const [a, b, c] = [year % 19, Math.floor(year / 100), year % 100];
	const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
	const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const n = h + l - 7 * m + 114;
	return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const add = (d: Date, days: number) => startOfDay(d, days);
/** Der wievielte Sonntag im Monat, -1: der letzte */
function sunday(year: number, month: number, nth: number): Date {
	if (nth < 0) {
		const last = new Date(year, month + 1, 0);
		return add(last, -last.getDay());
	}
	const first = new Date(year, month, 1);
	return add(first, ((7 - first.getDay()) % 7) + (nth - 1) * 7);
}
/** Vierter Advent ist der letzte Sonntag vor dem 25. Dezember */
const advent = (year: number) => {
	const eve = new Date(year, 11, 24);
	return add(eve, -eve.getDay() - 21);
};
export const FEASTS: [id: string, name: string, icon: string, date: (year: number) => Date][] = [
	['newyear', 'Neujahr', 'mdi:firework', (y) => new Date(y, 0, 1)],
	['valentine', 'Valentinstag', 'mdi:heart', (y) => new Date(y, 1, 14)],
	['carnival', 'Rosenmontag', 'mdi:party-popper', (y) => add(easter(y), -48)],
	['easter', 'Ostern', 'mdi:egg-easter', easter],
	['mother', 'Muttertag', 'mdi:flower-tulip', (y) => sunday(y, 4, 2)],
	['father', 'Vatertag', 'mdi:account-tie', (y) => add(easter(y), 39)],
	['whitsun', 'Pfingsten', 'mdi:bird', (y) => add(easter(y), 49)],
	['summertime', 'Beginn der Sommerzeit', 'mdi:clock-fast', (y) => sunday(y, 2, -1)],
	['wintertime', 'Ende der Sommerzeit', 'mdi:clock-end', (y) => sunday(y, 9, -1)],
	['halloween', 'Halloween', 'mdi:halloween', (y) => new Date(y, 9, 31)],
	['advent', '1. Advent', 'mdi:candle', advent],
	['nicholas', 'Nikolaus', 'mdi:shoe-formal', (y) => new Date(y, 11, 6)],
	['christmas', 'Heiligabend', 'mdi:pine-tree', (y) => new Date(y, 11, 24)],
	['silvester', 'Silvester', 'mdi:glass-flute', (y) => new Date(y, 11, 31)]
];
export function feast(id: string, now: Date, keep = 0): Day | undefined {
	const f = FEASTS.find((x) => x[0] === id);
	if (!f) return;
	const today = startOfDay(now, -keep);
	let date = f[3](today.getFullYear());
	if (date < today) date = f[3](today.getFullYear() + 1);
	return { id: `feast:${id}`, name: f[1], kind: 'year', date, exact: false, days: daysUntil(date, now), icon: f[2] };
}

const BIRTHDAY = /geburtstag|birthday|🎂/i;
/** „Annas Geburtstag“ oder „Anna hat Geburtstag“ wird zu „Anna“. Das s am Ende bleibt, wenn der Name damit aufhören könnte. */
export function birthdayName(summary: string): string {
	const text = summary.replace(/🎂|🎉|🎁/gu, '').replace(/\([^)]*\)/g, '').trim();
	const short = text.replace(/^geburtstag(?:\s+von)?[\s:–-]+/i, '').replace(/[\s:–-]+(?:hat\s+)?geburtstag$/i, '').replace(/['’]s?\s+birthday$/i, '').replace(/[\s:–-]+birthday$/i, '').trim();
	return short || text;
}
/** Termine aus Kalendern. Jeder erscheint einmal, mit seinem nächsten Tag. */
export function fromEvents(events: CalEvent[], word: string, now: Date): Day[] {
	const wanted = word.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
	const seen = new Set<string>();
	return events.flatMap((e): Day[] => {
		const text = e.summary.toLowerCase();
		if (seen.has(text) || daysUntil(e.start, now) < 0 || (wanted.length && !wanted.some((w) => text.includes(w)))) return [];
		seen.add(text);
		const birthday = BIRTHDAY.test(e.summary);
		return [{ id: `cal:${e.id}`, name: birthday ? birthdayName(e.summary) : e.summary, kind: birthday ? 'birthday' : '', date: e.start, exact: !e.allDay, days: daysUntil(e.start, now), icon: birthday ? ICONS.birthday : ICONS[''] }];
	});
}
/** Was zuerst kommt steht vorn, „seit“ zuletzt */
export const inOrder = (days: Day[]) => days.sort((a, b) => Number(a.kind === 'since') - Number(b.kind === 'since') || (a.kind === 'since' ? 0 : a.date.getTime() - b.date.getTime()));

/** Tage, Stunden, Minuten und Sekunden bis dahin. Tage zählen im Kalender, damit die Zeitumstellung nichts verschiebt. */
export function untilParts(date: Date, now: Date): [days: number, hours: number, minutes: number, seconds: number] {
	if (date <= now) return [0, 0, 0, 0];
	let days = daysUntil(date, now);
	const at = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, now.getHours(), now.getMinutes(), now.getSeconds());
	if (at(days) > date) days--;
	const rest = Math.floor((date.getTime() - at(days).getTime()) / 1000);
	return [days, Math.floor(rest / 3600), Math.floor((rest % 3600) / 60), rest % 60];
}
