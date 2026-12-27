import { plain } from '$lib/search/query';
import type { Field } from '$cards/types';
import type { Config } from '$lib/types';

/** Das Feld selbst oder, wenn es gerade nicht zu sehen ist, das davor, von dem es abhängt */
export function reachable(fields: Field[], config: Config, key: string): Field | undefined {
	const shown = (f: Field) => !f.when || f.when(config);
	return fields.slice(0, fields.findIndex((f) => f.key === key) + 1).findLast(shown);
}

/** Hinweis, Auswahl und Unterfelder: danach lässt sich ein Feld auch finden */
export const wordsOf = (f: Field): string[] => [f.hint ?? '', ...('options' in f ? (f.options ?? []).map((o) => o[1]) : []), ...('fields' in f ? f.fields.flatMap((x) => [x.label, ...wordsOf(x)]) : [])];
/** Felder, in denen jedes Wort vorkommt. Treffer im Namen stehen vorn. `say` übersetzt. */
export function matching(fields: Field[], query: string, say: (s: string) => string): Field[] {
	const words = plain(query).split(/\s+/).filter(Boolean);
	const inName = (f: Field) => words.every((w) => plain(say(f.label)).includes(w));
	const hits = fields.filter((f) => words.every((w) => plain([f.label, ...wordsOf(f)].map(say).join(' ')).includes(w)));
	return [...hits.filter(inName), ...hits.filter((f) => !inName(f))];
}
