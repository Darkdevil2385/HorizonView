import { startOfDay } from '$lib/ha/format';
import type { Config } from '$lib/types';
import type { Tick } from './family';
import type { Kid } from './kids';

/** Wochentage zum Antippen, 0 ist Montag */
export const DAYS: [string, string][] = [['0', 'Mo'], ['1', 'Di'], ['2', 'Mi'], ['3', 'Do'], ['4', 'Fr'], ['5', 'Sa'], ['6', 'So']];
const weekday = (d: Date) => (d.getDay() + 6) % 7;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Fortlaufende Nummer des Tages und der Woche, ohne Rücksicht auf Sommerzeit */
const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
const weekNumber = (d: Date) => Math.floor((dayNumber(d) + 3) / 7);
export const nameOfTask = (x: Config) => String(x.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);

export interface Task {
	name: string;
	icon?: string;
	points: number;
	/** Für diesen Tag wird abgehakt. Einmal pro Woche: der Montag. */
	day: string;
	weekly: boolean;
	/** Einer für alle */
	once: boolean;
	done: boolean;
}
export interface Todo {
	kid: Kid;
	tasks: Task[];
	done: number;
}
/** Unter diesem Namen liegen die Haken. Karten mit demselben haken gemeinsam ab. */
export const listOf = (config: Config, fallback: string) => String(config.board || config.title || fallback).replace(/\s+/g, ' ').trim().slice(0, 60);
export const onDay = (days: unknown, d: Date) => !Array.isArray(days) || !days.length || days.includes(String(weekday(d)));

/** Was jedes Kind heute zu tun hat und was davon fertig ist */
export function todosOf(items: Config[], kids: Kid[], ticks: Tick[], list: string, now: Date, points: (x: Config) => number): Todo[] {
	const today = startOfDay(now);
	const monday = iso(startOfDay(now, -weekday(now)));
	const mine = ticks.filter((x) => x.list === list);
	const all = kids.map((kid) => ({ kid, tasks: [] as Task[], done: 0 }));
	const seen = new Set<string>();
	for (const x of items) {
		const name = nameOfTask(x);
		if (!name || seen.has(name)) continue;
		seen.add(name);
		const weekly = x.every === 'week';
		if (!weekly && !onDay(x.days, today)) continue;
		const day = weekly ? monday : iso(today);
		const chosen = kids.filter((k) => (x.who ?? []).includes(k.key));
		// Ein umbenanntes Kind steht noch unter altem Namen darin: dann gilt die Aufgabe für alle
		const who = chosen.length ? chosen : kids;
		const same = mine.filter((k) => k.task === name && k.day === day);
		const once = x.turn === 'one';
		const turn = x.turn === 'week' || x.turn === 'day' ? who[(x.turn === 'week' ? weekNumber(today) : dayNumber(today)) % who.length] : undefined;
		for (const row of all) {
			const done = same.some((k) => k.who === row.kid.key);
			// Abgehaktes bleibt beim Kind stehen, das es gemacht hat, auch wenn jemand anderes dran war
			if (!done && (!who.includes(row.kid) || (turn && turn !== row.kid) || (once && same.length))) continue;
			row.tasks.push({ name, icon: x.icon, points: points(x), day, weekly, once, done });
			if (done) row.done++;
		}
	}
	return all;
}
/** Punkte der letzten Tage aus den Haken, heute zuletzt. Wöchentliche zählen am Tag, an dem sie abgehakt wurden. */
export function pointsPerDay(ticks: Tick[], who: string, now: Date, count = 7): { date: Date; points: number }[] {
	return Array.from({ length: count }, (_, i) => {
		const date = startOfDay(now, i - count + 1);
		const day = iso(date);
		return { date, points: ticks.filter((x) => x.who === who && iso(new Date(x.at)) === day).reduce((n, x) => n + x.points, 0) };
	});
}

const TASKS: [RegExp, string][] = [
	[/zähne|zahn|teeth/, 'toothbrush'], [/anziehen|dress/, 'tshirt-crew'], [/frühstück|breakfast/, 'food-croissant'], [/bett|\bbed/, 'bed'], [/spülmasch|geschirr|dish/, 'dishwasher'], [/müll|abfall|tonne|trash|garbage/, 'trash-can'],
	[/hund|gassi|dog/, 'dog'], [/katze|futter|füttern|haustier|pet|feed/, 'paw'], [/dusche|baden|waschen|gesicht|shower|wash/, 'shower'], [/schuh|shoe/, 'shoe-sneaker'], [/ranzen|schultasche|rucksack|tasche|bag/, 'bag-personal'],
	[/brotdose|pausenbrot|snack/, 'food-apple-outline'], [/trink|flasche|bottle/, 'bottle-soda'], [/haar|kämm|hair/, 'hair-dryer'], [/jacke|kleider|wäsche|laundry|jacket/, 'hanger'], [/tisch|table/, 'table-chair'], [/blume|pflanze|gieß|plant/, 'watering-can'],
	[/hausaufgabe|homework|lernen/, 'book-open-variant'], [/lesen|read|geschichte/, 'book-open-page-variant'], [/saug|kehren|fegen|wisch|putz|clean|sweep/, 'broom'], [/zimmer|spielzeug|aufräum|room|toys|tidy/, 'toy-brick'], [/übe|klavier|gitarre|musik|practice/, 'music-note'], [/schlaf|sleep/, 'sleep'], [/garten|rasen|laub|garden/, 'leaf']
];
export const taskIcon = (x: { name: string; icon?: string }) => x.icon || `mdi:${TASKS.find(([re]) => re.test(x.name.toLowerCase()))?.[1] ?? 'star-circle'}`;
