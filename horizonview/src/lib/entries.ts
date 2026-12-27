import type { CardDef, Field } from '$cards/types';

/** Felder für Karten mit mehreren Einträgen, stehen vor den eigenen */
export const singleFields = (def: CardDef): Field[] =>
	def.entries
		? [
				{ key: 'single', label: 'Jeder Eintrag als eigene Karte', type: 'toggle', on: def.entries.on },
				...(def.fields.some((f) => f.key === 'columns') ? [] : [{ key: 'columns', label: 'Nebeneinander', hint: 'Ohne Angabe so viele, wie hinpassen.', type: 'number', min: 1, max: 6, when: (c) => def.entries!.on ? c.single !== false : Boolean(c.single) } satisfies Field])
			]
		: [];
