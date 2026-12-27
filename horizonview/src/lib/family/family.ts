/** Essensplan, Haken und Punkte der Familie, auf allen Geräten gleich. Prüft und ändert den Stand, läuft auf dem Server und in der Vorschau. */

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Slot = (typeof SLOTS)[number];
export interface Meal {
	/** `2026-12-24` */
	day: string;
	slot: Slot;
	text: string;
	/** Zutaten für den Einkaufszettel */
	items?: string[];
}
export interface Tick {
	/** Name der Liste, damit „Zähne putzen“ morgens und abends zwei Haken sind */
	list: string;
	task: string;
	/** Kind, siehe `kids.ts` */
	who: string;
	day: string;
	points: number;
	at: number;
}
/** Eingelöst (`points` unter 0) oder extra bekommen */
export interface Entry {
	id: string;
	who: string;
	name: string;
	points: number;
	at: number;
}
export interface Family {
	/** Ändert sich mit dem Stand. So muss der Server Gleiches nicht noch einmal schicken. */
	rev: number;
	meals: Meal[];
	ticks: Tick[];
	/** Punktestand je Kind. Haken verschwinden nach einer Weile, die Punkte bleiben. */
	scores: Record<string, number>;
	entries: Entry[];
}
export type FamilyAnswer = Family | { rev: number; same: true };

export type FamilyChange =
	| { do: 'meal'; day: string; slot: Slot; /** Leer: löschen */ text: string; items?: string[] }
	/** Zwei Mahlzeiten tauschen, auch mit einem leeren Platz */
	| { do: 'swap'; day: string; slot: Slot; to: string }
	| { do: 'tick'; list: string; task: string; who: string; day: string; on: boolean; points?: number; /** Einer für alle: Wer zuerst kommt */ once?: boolean }
	| { do: 'points'; who: string; name: string; points: number }
	| { do: 'undo'; id: string };

export const nothing = (): Family => ({ rev: 0, meals: [], ticks: [], scores: {}, entries: [] });
export const MAX_POINTS = 1000;
const MAX_MEALS = 1600;
const MAX_TICKS = 6000;
const MAX_ENTRIES = 100;
const MAX_KIDS = 40;
/** So lange bleiben Haken und Mahlzeiten stehen, Mahlzeiten als Vorschläge */
const TICK_DAYS = 45;
const MEAL_DAYS = 400;

const DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const dayOf = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
const slotOf = (v: unknown) => SLOTS.find((s) => s === v);
const whole = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= max ? v : undefined);
/** Diese Namen würden im Punktestand etwas anderes treffen als ein Kind */
const nameOk = (who: string) => who && !['__proto__', 'constructor', 'prototype'].includes(who);
const ago = (now: number, days: number) => new Date(now - days * 86_400_000).toISOString().slice(0, 10);

export const tidyFamily = (f: Family, now: number): Family => {
	const [ticks, meals] = [ago(now, TICK_DAYS), ago(now, MEAL_DAYS)];
	return { ...f, ticks: f.ticks.filter((x) => x.day >= ticks), meals: f.meals.filter((m) => m.day >= meals) };
};

/** Neuer Stand nach einer Änderung, oder warum sie nicht geht */
export function applyFamily(state: Family, sent: unknown, now: number, id: string): Family | { error: string } {
	const c = (sent ?? {}) as Record<string, unknown>;
	const f = { ...tidyFamily(state, now), rev: Math.max(now, state.rev + 1) };
	const add = (who: string, n: number) => ({ ...f.scores, [who]: (f.scores[who] ?? 0) + n });
	const full = (who: string) => !(who in f.scores) && Object.keys(f.scores).length >= MAX_KIDS;
	switch (c.do) {
		case 'meal': {
			const [day, slot, text] = [dayOf(c.day), slotOf(c.slot), line(c.text, 120)];
			if (!day || !slot) return { error: 'Ungültige Angabe' };
			const rest = f.meals.filter((m) => m.day !== day || m.slot !== slot);
			if (!text) return { ...f, meals: rest };
			if (rest.length >= MAX_MEALS) return { error: 'Der Essensplan ist voll' };
			const items = Array.isArray(c.items) ? c.items.map((x) => line(x, 80)).filter(Boolean).slice(0, 40) : [];
			return { ...f, meals: [...rest, { day, slot, text, ...(items.length ? { items } : {}) }] };
		}
		case 'swap': {
			const [day, slot, to] = [dayOf(c.day), slotOf(c.slot), dayOf(c.to)];
			if (!day || !slot || !to) return { error: 'Ungültige Angabe' };
			return { ...f, meals: f.meals.map((m) => (m.slot !== slot ? m : m.day === day ? { ...m, day: to } : m.day === to ? { ...m, day } : m)) };
		}
		case 'tick': {
			const [list, task, who, day] = [line(c.list, 60), line(c.task, 80), line(c.who, 80), dayOf(c.day)];
			const points = c.points === undefined ? 0 : whole(c.points, MAX_POINTS);
			if (!task || !nameOk(who) || !day || points === undefined || points < 0) return { error: 'Ungültige Angabe' };
			const same = f.ticks.filter((x) => x.list === list && x.task === task && x.day === day);
			const mine = same.find((x) => x.who === who);
			if (c.on !== true) return mine ? { ...f, ticks: f.ticks.filter((x) => x !== mine), scores: mine.points ? add(who, -mine.points) : f.scores } : f;
			// Zweimal angetippt oder von zwei Geräten: Die Punkte gibt es nur einmal
			if (mine) return f;
			if (c.once === true && same.length) return { error: 'Das hat schon jemand erledigt' };
			if (f.ticks.length >= MAX_TICKS || full(who)) return { error: 'Das ist zu viel auf einmal' };
			return { ...f, ticks: [...f.ticks, { list, task, who, day, points, at: now }], scores: points ? add(who, points) : f.scores };
		}
		case 'points': {
			const [who, name, points] = [line(c.who, 80), line(c.name, 80), whole(c.points, MAX_POINTS)];
			if (!nameOk(who) || !points) return { error: 'Ungültige Angabe' };
			if (full(who)) return { error: 'Das ist zu viel auf einmal' };
			if ((f.scores[who] ?? 0) + points < 0) return { error: 'Dafür reichen die Punkte nicht' };
			return { ...f, scores: add(who, points), entries: [{ id, who, name, points, at: now }, ...f.entries].slice(0, MAX_ENTRIES) };
		}
		case 'undo': {
			const x = f.entries.find((e) => e.id === c.id);
			return x ? { ...f, scores: add(x.who, -x.points), entries: f.entries.filter((e) => e !== x) } : f;
		}
	}
	return { error: 'Ungültige Angabe' };
}

/** Aus einer Datei gelesen: Was nicht passt, zählt als leer */
export function readFamily(raw: unknown): Family {
	const f = (raw ?? {}) as Partial<Family>;
	const list = <T>(v: T[] | undefined) => (Array.isArray(v) ? v : []);
	const scores = f.scores && typeof f.scores === 'object' ? Object.fromEntries(Object.entries(f.scores).filter(([, n]) => Number.isFinite(n))) : {};
	return { rev: Number(f.rev) || 0, meals: list(f.meals), ticks: list(f.ticks), scores, entries: list(f.entries) };
}
