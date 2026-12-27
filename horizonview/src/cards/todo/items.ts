import { startOfDay } from '$lib/ha/format';

export interface Item {
	uid: string;
	summary: string;
	status: 'needs_action' | 'completed';
	due?: string;
	description?: string;
}
/** Nur ein Tag ohne Uhrzeit: mittags lesen, sonst rutscht er in anderen Zeitzonen */
export const dueDate = (i: Item) => (i.due ? new Date(i.due.length === 10 ? `${i.due}T12:00` : i.due) : undefined);

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Offene Einträge für die Karte. `sort`: '' wie in der Liste, 'due' was zuerst fällig ist, 'name' nach Alphabet. */
export function arrange(items: Item[], sort: string | undefined, only: string | undefined, now: Date): Item[] {
	const time = (i: Item) => dueDate(i)?.getTime() ?? Infinity;
	const end = startOfDay(now, 1).getTime();
	const list = items.filter((i) => i.status !== 'completed' && (only === 'today' ? time(i) < end : only === 'dated' ? i.due : true));
	if (sort === 'name') return list.sort((a, b) => a.summary.localeCompare(b.summary, 'de', { numeric: true }));
	// Ohne Datum steht hinten. Infinity - Infinity wäre keine Zahl.
	return sort === 'due' ? list.sort((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b))) : list;
}

/** „Milch, Brot, Eier“ → was davon noch nicht auf der Liste steht */
export const quickAdds = (text: unknown, items: Item[]): string[] =>
	[...new Set(String(text ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))].filter((x) => !items.some((i) => i.status !== 'completed' && same(i.summary, x)));

/** Steht es schon abgehakt da? Dann wird es wieder geöffnet, statt doppelt zu erscheinen. */
export const finished = (name: string, items: Item[]) => items.find((i) => i.status === 'completed' && same(i.summary, name));
