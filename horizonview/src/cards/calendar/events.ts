import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { startOfDay } from '$lib/ha/format';
import type { Config } from '$lib/types';

export interface CalEvent {
	id: string;
	calendar: string;
	/** Alle Kalender, in denen er steht */
	calendars: string[];
	summary: string;
	start: Date;
	end: Date;
	allDay: boolean;
	location?: string;
	description?: string;
}

/** Ganztägige Termine kommen als `2026-12-24`: als Ortszeit lesen, sonst rutschen sie um einen Tag */
const parse = (value: string) => {
	const day = /^(\d{4})-(\d\d)-(\d\d)$/.exec(value);
	return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
};

export function toEvents(response: Record<string, { events?: any[] }>): CalEvent[] {
	const seen = new Map<string, CalEvent>();
	const out: CalEvent[] = [];
	for (const [calendar, { events }] of Object.entries(response ?? {}))
		for (const e of events ?? []) {
			const start = parse(e.start);
			const end = parse(e.end ?? e.start);
			if (Number.isNaN(start.getTime())) continue;
			// Derselbe Termin in zwei Kalendern (Familie und Person) erscheint einmal
			const id = `${e.summary}|${start.getTime()}|${end.getTime()}`;
			const known = seen.get(id);
			if (known) {
				if (!known.calendars.includes(calendar)) known.calendars.push(calendar);
				continue;
			}
			const event: CalEvent = { id, calendar, calendars: [calendar], summary: e.summary || t('(ohne Titel)'), start, end, allDay: String(e.start).length === 10, location: e.location, description: e.description };
			seen.set(id, event);
			out.push(event);
		}
	return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export async function loadEvents(calendars: string[], from: Date, days: number): Promise<CalEvent[]> {
	if (!calendars.length) return [];
	const result = await ha.quiet(
		'calendar.get_events',
		{ start_date_time: from.toISOString(), end_date_time: startOfDay(from, days).toISOString() },
		{ entity_id: calendars },
		true
	);
	return toEvents(result?.response);
}

/** Läuft der Termin an diesem Tag? Das Ende zählt nicht mehr dazu. */
export const onDay = (e: CalEvent, day: Date) =>
	e.start < startOfDay(day, 1) && (e.end > startOfDay(day) || (e.start >= startOfDay(day) && e.end.getTime() === e.start.getTime()));

/** Sechs Wochen ab dem Montag vor dem Monatsersten */
export function monthDays(year: number, month: number): Date[] {
	const first = new Date(year, month, 1);
	const back = (first.getDay() + 6) % 7;
	const days = new Date(year, month + 1, 0).getDate();
	return Array.from({ length: Math.ceil((back + days) / 7) * 7 }, (_, i) => new Date(year, month, 1 - back + i));
}

/** Montag der gezeigten Woche. Mit nur fünf Tagen ist am Wochenende schon die nächste dran. */
export function weekStart(now: Date | number, days: number, offset = 0): Date {
	const monday = (new Date(now).getDay() + 6) % 7;
	return startOfDay(now, (monday >= days ? 7 : 0) - monday + offset * 7);
}

/**
 * Wie viele Tage die Wochenansicht zeigt. `rolling` beginnt heute statt am Montag.
 * Untereinander sind es ohne eigene Wahl fünf Tage ab heute: So bleibt die Zahl beim Blättern gleich.
 */
export function weekPlan(week: unknown, width: number, narrow: boolean): { count: number; rolling: boolean } {
	const [, days, from] = /^(\d)(t?)$/.exec(String(week ?? '')) ?? [];
	if (days) return { count: Number(days), rolling: from === 't' };
	return narrow ? { count: 5, rolling: true } : { count: width >= 660 ? 7 : 5, rolling: false };
}

/** Lädt alle zehn Minuten neu. In einem `$effect` benutzen. */
export function watchEvents(calendars: string[], from: Date, days: number, onData: (e: CalEvent[]) => void, onError: () => void) {
	let alive = true;
	const load = () => loadEvents(calendars, from, days).then((e) => alive && onData(e)).catch(() => alive && onError());
	load();
	const timer = setInterval(load, 10 * 60_000);
	return () => {
		alive = false;
		clearInterval(timer);
	};
}

const COLORS = ['#e874b4', '#6aa8ff', '#5fc7a0', '#e8a33d', '#a58bff'];
/** Farbton von 0 bis 360, bei Grau und unbekannten Angaben nichts */
function hue(color: string): number | undefined {
	const [r, g, b] = (/^#(..)(..)(..)$/.exec(color) ?? []).slice(1).map((x) => parseInt(x, 16));
	const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
	if (!(max - min > 20)) return;
	const part = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
	return (part * 60 + 360) % 360;
}
/** Eingestellte Kalender mit fester Farbe. Ohne eigene Farbe bekommt ein Kalender eine, die keiner gewählten ähnelt. */
export function calendarsOf(config: Config) {
	const list = ((config.calendars ?? []) as Config[]).filter((c) => c.entity);
	const chosen = list.map((c) => hue(String(c.color ?? ''))).filter((h) => h !== undefined);
	const free = COLORS.filter((c) => chosen.every((h) => Math.abs(((hue(c)! - h + 540) % 360) - 180) > 30));
	const colors = free.length ? free : COLORS;
	return list.map((c, i) => ({ entity: c.entity as string, color: (c.color as string) || colors[i % colors.length], own: Boolean(c.color) }));
}

const SHARED = /famil|gemeinsam|gemeinschaft|shared|haushalt|household/i;
/**
 * Zu wem gehört ein Termin, der in mehreren Kalendern steht? Der Familienkalender sammelt oft die Termine aller,
 * dann zählt die Person. Steht er bei mehreren Personen, ist er gemeinsam und der Familienkalender zählt.
 * Gemeinsam ist ein Kalender, der so heißt, oder der einzige ohne eigene Farbe neben solchen mit.
 */
export function ownerOf(event: CalEvent, calendars: ReturnType<typeof calendarsOf>, nameOf: (id: string) => string = String): string {
	const found = calendars.filter((c) => event.calendars.includes(c.entity));
	const named = calendars.filter((c) => SHARED.test(`${c.entity} ${nameOf(c.entity)}`));
	const plain = calendars.filter((c) => !c.own);
	const common = named.length ? named : plain.length === 1 ? plain : [];
	const shared = (c: (typeof found)[number]) => common.includes(c);
	const people = found.filter((c) => !shared(c));
	return (people.length === 1 ? people[0] : (found.find(shared) ?? found[0]))?.entity ?? event.calendar;
}

/** `2026-12-24` in Ortszeit */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface NewEvent {
	calendar: string;
	day: Date;
	summary: string;
	allDay: boolean;
	from: string;
	to: string;
	location?: string;
	description?: string;
}
/** Angaben für `calendar.create_event`. Endet ein Termin vor dem Anfang, geht er über Mitternacht. */
export function eventData(e: NewEvent): Record<string, unknown> {
	const over = !e.allDay && e.to <= e.from;
	return {
		summary: e.summary.trim(),
		...(e.description?.trim() ? { description: e.description.trim() } : {}),
		...(e.location?.trim() ? { location: e.location.trim() } : {}),
		...(e.allDay ? { start_date: iso(e.day), end_date: iso(startOfDay(e.day, 1)) } : { start_date_time: `${iso(e.day)} ${e.from}:00`, end_date_time: `${iso(startOfDay(e.day, over ? 1 : 0))} ${e.to}:00` })
	};
}
export const createEvent = (e: NewEvent) => ha.call('calendar.create_event', eventData(e), { entity_id: e.calendar });

export interface Found {
	uid: string;
	recurrence_id?: string;
}
/** Sucht die Kennung eines Termins. `calendar.get_events` nennt sie nicht, das Abo der HA-Oberfläche schon. */
export function findUid(e: CalEvent, calendar: string, onFound: (f: Found) => void) {
	const text = (v: any) => (typeof v === 'string' ? v : (v?.dateTime ?? v?.date ?? ''));
	return ha.subscribe<{ events?: any[] }>({ type: 'calendar/event/subscribe', entity_id: calendar, start: startOfDay(e.start).toISOString(), end: startOfDay(e.start, 1).toISOString() }, (d) => {
		const hit = (d?.events ?? []).find((x) => x.uid && (x.summary || t('(ohne Titel)')) === e.summary && parse(text(x.start)).getTime() === e.start.getTime());
		if (hit) onFound({ uid: hit.uid, recurrence_id: hit.recurrence_id || undefined });
	});
}
export const deleteEvent = (entity_id: string, f: Found) => ha.send({ type: 'calendar/event/delete', entity_id, uid: f.uid, ...(f.recurrence_id ? { recurrence_id: f.recurrence_id } : {}) });
