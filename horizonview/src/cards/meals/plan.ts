import { startOfDay } from '$lib/ha/format';
import type { Meal, Slot } from '$lib/family/family';
import type { Config } from '$lib/types';
import { iso } from '../calendar/events';

export const SLOT_NAMES: [Slot, string][] = [['breakfast', 'Frühstück'], ['lunch', 'Mittagessen'], ['dinner', 'Abendessen'], ['snack', 'Snack']];
export const slotName = (slot: Slot) => SLOT_NAMES.find(([s]) => s === slot)![1];
/** Gewählte Mahlzeiten in der Reihenfolge des Tages */
export const slotsOf = (config: Config): Slot[] => {
	const chosen = (config.slots ?? []) as string[];
	const list = SLOT_NAMES.map(([s]) => s).filter((s) => chosen.includes(s));
	return list.length ? list : ['dinner'];
};
export const dateOf = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
/** Tage, die die Karte zeigt */
export function daysOf(config: Config, now: Date): string[] {
	const count = Math.min(14, Math.max(1, Number(config.days) || 7));
	const back = config.start === 'week' ? (now.getDay() + 6) % 7 : 0;
	return Array.from({ length: count }, (_, i) => iso(startOfDay(now, i - back)));
}
export const mealOf = (meals: Meal[], day: string, slot: Slot) => meals.find((m) => m.day === day && m.slot === slot);

const plain = (s: string) => s.trim().toLowerCase();
/** Frühere Gerichte: oft gekocht zuerst, was gerade erst dran war oder schon geplant ist, steht hinten */
export function favourites(meals: Meal[], slot: Slot, today: string): Meal[] {
	const seen = new Map<string, { meal: Meal; count: number; near: boolean }>();
	const week = iso(startOfDay(dateOf(today), -6));
	for (const m of [...meals].sort((a, b) => a.day.localeCompare(b.day))) {
		if (m.slot !== slot) continue;
		const old = seen.get(plain(m.text));
		// Die Zutaten vom letzten Mal, an dem welche dabeistanden
		seen.set(plain(m.text), { meal: m.items || !old ? m : { ...m, items: old.meal.items }, count: (old?.count ?? 0) + 1, near: Boolean(old?.near) || m.day >= week });
	}
	return [...seen.values()].sort((a, b) => Number(a.near) - Number(b.near) || b.count - a.count || a.meal.day.localeCompare(b.meal.day)).map((x) => x.meal);
}
/** Zutaten dieser Tage, jede einmal */
export function shopping(meals: Meal[], days: string[], slots: Slot[]): { item: string; from: string }[] {
	const out = new Map<string, { item: string; from: string }>();
	for (const m of meals) if (days.includes(m.day) && slots.includes(m.slot)) for (const item of m.items ?? []) if (!out.has(plain(item))) out.set(plain(item), { item, from: m.text });
	return [...out.values()];
}

const DISHES: [RegExp, string][] = [
	[/pizza|flammkuchen/, 'pizza'], [/burger/, 'hamburger'], [/taco|burrito|wrap|döner|kebab/, 'taco'], [/pommes|fries/, 'french-fries'],
	[/nudel|pasta|spag|lasagne|penne|carbonara|bolo|makkaroni|spätzle|noodle|tortellini|gnocchi/, 'pasta'], [/suppe|eintopf|soup|stew|chili|gulasch|curry/, 'pot-steam'],
	[/sushi|reis|risotto|rice|paella/, 'rice'], [/fisch|lachs|fish|salmon|forelle|garnele/, 'fish'], [/hähn|huhn|chicken|pute|ente|flügel/, 'food-drumstick'], [/wurst|würst|sausage|hotdog/, 'sausage'],
	[/steak|schnitzel|braten|fleisch|grill|frikadelle|rind|schwein|meat|roulade/, 'food-steak'], [/salat|salad|bowl/, 'bowl-mix'], [/spiegelei|omelett|rührei|eier\b|\bei\b|egg/, 'egg-fried'],
	[/pfannkuchen|pancake|crêpe|crepe|waffel|kaiserschmarrn/, 'food-croissant'], [/kuchen|torte|cake/, 'cake-variant'], [/müsli|porridge|haferflocken|joghurt|cereal/, 'bowl-mix'], [/brot|brötchen|toast|sandwich|bread/, 'bread-slice'],
	[/obst|apfel|fruit|apple/, 'food-apple'], [/kartoffel|gemüse|auflauf|gratin|vegetable|potato/, 'carrot'], [/restaurant|essen gehen|bestell|liefer|auswärts|takeaway|eat out/, 'silverware-fork-knife'], [/eis\b|ice cream/, 'ice-cream'], [/rest|leftover/, 'food-variant']
];
export const dishIcon = (text: string) => `mdi:${DISHES.find(([re]) => re.test(text.toLowerCase()))?.[1] ?? 'silverware-variant'}`;
