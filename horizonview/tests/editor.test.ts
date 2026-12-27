import { expect, it, vi } from 'vitest';
import type { Field } from '../src/cards/types';
import { cards } from '../src/cards/index';
import { isChanged, resetField } from '../src/editor/changed';
import { FOR, TOPICS } from '../src/editor/help';
import { matching } from '../src/editor/reachable';
import { cardTabs } from '../src/editor/tabs';
import { card } from '../src/lib/layout/tree';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
const view: Field = { key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Modern'], ['list', 'Liste']] };
const on: Field = { key: 'motion', label: 'Bewegung', type: 'toggle', on: true };
const days: Field = { key: 'days', label: 'Anzahl Tage', type: 'number', min: 1, max: 10, start: 5 };
const show: Field = { key: 'show', label: 'Zeigen', type: 'chips', start: ['a', 'b'], options: [['a', 'A'], ['b', 'B']] };

it('erkennt geänderte Werte, Geräte und Namen zählen nicht', () => {
	expect(isChanged(view, {}, {})).toBe(false);
	expect(isChanged(view, { view: 'list' }, {})).toBe(true);
	expect(isChanged(on, { motion: false }, {})).toBe(true);
	expect(isChanged(on, { motion: true }, {})).toBe(false);
	expect(isChanged(days, { days: 5 }, {})).toBe(false);
	expect(isChanged(days, { days: 6 }, {})).toBe(true);
	expect(isChanged(show, { show: ['a', 'b'] }, {})).toBe(false);
	// Andere Reihenfolge ist eine Änderung, nichts gewählt auch
	expect(isChanged(show, { show: ['b', 'a'] }, {})).toBe(true);
	expect(isChanged(show, { show: [] }, {})).toBe(true);
	expect(isChanged({ key: 'entity', label: 'Gerät', type: 'entity' }, { entity: 'light.a' }, {})).toBe(false);
	expect(isChanged({ key: 'name', label: 'Name', type: 'text' }, { name: 'x' }, {})).toBe(false);
});
it('Startwerte einer neuen Karte gelten als üblich, dorthin führt auch das Zurücksetzen', () => {
	expect(isChanged(days, { days: 7 }, { days: 7 })).toBe(false);
	const config = { days: 9, view: 'list', entity: 'light.a' };
	resetField('days', config, { days: 7 });
	resetField('view', config, {});
	expect(config).toEqual({ days: 7, entity: 'light.a' });
});
it('eine neue Karte zeigt nirgends „geändert“', () => {
	for (const def of cards) {
		const config = def.create?.() ?? {};
		expect(def.fields.filter((f) => isChanged(f, config, config)).map((f) => `${def.type}.${f.key}`)).toEqual([]);
	}
});
it('sucht in den Feldern einer Karte, Treffer im Namen zuerst', () => {
	const hint: Field = { key: 'x', label: 'Zeitraum', hint: 'Wie viele Tage', type: 'text' };
	const say = (s: string) => s;
	expect(matching([hint, days, view], 'tage', say).map((f) => f.key)).toEqual(['days', 'x']);
	expect(matching([view], 'liste', say)).toEqual([view]);
	expect(matching([view], 'nichts', say)).toEqual([]);
});
it('ein Punkt zeigt, in welchem Reiter etwas eingestellt ist', () => {
	const marks = (extra: object) => cardTabs({ ...card('text', {}), ...extra } as any).filter((x) => x[2]).map((x) => x[0]);
	expect(marks({})).toEqual([]);
	expect(marks({ style: { color: '#ffffff' } })).toEqual(['look']);
	expect(marks({ frame: { glow: 'pulse' } })).toEqual(['look']);
	expect(marks({ frame: { visible: [{ entity: 'light.a' }] } })).toEqual(['when']);
	expect(marks({ frame: { time: { days: ['mo'] } } })).toEqual(['when']);
});
it('jede Hilfe zu einem Bereich gibt es', () => {
	expect(Object.values(FOR).flat().filter((id) => !TOPICS.some((x) => x.id === id))).toEqual([]);
});
