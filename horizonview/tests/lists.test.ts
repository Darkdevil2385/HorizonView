import type { HassEntity } from 'home-assistant-js-websocket';
import { expect, test } from 'vitest';
import { byDay, causeOf, entriesOf, type Entry } from '../src/cards/logbook/entries';
import { latest } from '../src/cards/scenes/logic';
import { arrange, finished, quickAdds, type Item } from '../src/cards/todo/items';
import { armModes, countdown } from '../src/lib/entity/alarm';

const E = (entity_id: string, state: string, attributes: Record<string, unknown> = {}, last_changed = '') => ({ entity_id, state, attributes, last_changed }) as HassEntity;
const now = new Date(2026, 11, 24, 18, 0);
const I = (summary: string, due?: string, status: Item['status'] = 'needs_action'): Item => ({ uid: summary, summary, status, due });
const items = [I('Zahnarzt', '2026-12-28'), I('Brot'), I('Äpfel', '2026-12-24'), I('Miete', '2026-12-20'), I('Käse', undefined, 'completed')];
const names = (sort?: string, only?: string) => arrange(items, sort, only, now).map((i) => i.summary);

test('Aufgaben: Reihenfolge und Auswahl', () => {
	expect(names()).toEqual(['Zahnarzt', 'Brot', 'Äpfel', 'Miete']);
	expect(names('due')).toEqual(['Miete', 'Äpfel', 'Zahnarzt', 'Brot']);
	expect(names('name')).toEqual(['Äpfel', 'Brot', 'Miete', 'Zahnarzt']);
	expect(names('due', 'today')).toEqual(['Miete', 'Äpfel']);
	expect(names('', 'dated')).toEqual(['Zahnarzt', 'Äpfel', 'Miete']);
});
test('Schnell hinzufügen: nur was fehlt, Abgehaktes wird wieder geöffnet', () => {
	expect(quickAdds('Milch, brot ,Käse,, Milch', items)).toEqual(['Milch', 'Käse']);
	expect(quickAdds(undefined, items)).toEqual([]);
	expect(finished(' käse', items)?.uid).toBe('Käse');
	expect(finished('Brot', items)).toBeUndefined();
});
test('Alarm: Arten der Anlage, eigene Auswahl und Countdown', () => {
	const e = E('alarm_control_panel.a', 'arming', { supported_features: 23, delay: 30 }, new Date(now.getTime() - 12_000).toISOString());
	expect(armModes(e).map((m) => m[1])).toEqual(['arm_home', 'arm_away', 'arm_night']);
	expect(armModes(e, ['arm_night', 'arm_vacation', 'arm_custom_bypass']).map((m) => m[1])).toEqual(['arm_night', 'arm_custom_bypass']);
	expect(countdown(e, now)).toBe(18);
	expect(countdown({ ...e, state: 'armed_away' }, now)).toBeUndefined();
	expect(countdown(E('a.b', 'arming', {}, e.last_changed), now)).toBeUndefined();
});
const L = (entity_id: string, state: string, when: number, more: Partial<Entry> = {}): Entry => ({ entity_id, state, when, ...more });
test('Logbuch: neueste zuerst, Filter und je Gerät das Letzte', () => {
	const raw = [L('lock.a', 'locked', 1), L('lock.a', 'unlocked', 3), L('cover.b', 'open', 2), L('cover.b', 'unavailable', 9)];
	const get = (config: object) => entriesOf(raw, config).map((x) => x.when);
	expect([get({}), get({ onlyOn: true }), get({ view: 'last' }), get({ limit: 1 })]).toEqual([[3, 2, 1], [3, 2], [3, 2], [3]]);
});
test('Logbuch: Auslöser und Tage', () => {
	const people = [E('person.a', 'home', { friendly_name: 'Alex', user_id: 'u1' })];
	expect(causeOf(L('light.a', 'on', 1, { context_entity_id: 'automation.x', context_entity_id_name: 'Abends' }), people)).toBe('Abends');
	expect(causeOf(L('light.a', 'on', 1, { context_user_id: 'u1' }), people)).toBe('Alex');
	expect(causeOf(L('light.a', 'on', 1, { context_user_id: 'fremd' }), people)).toBeUndefined();
	const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime() / 1000;
	expect(byDay([L('a.b', 'on', at(24, 9)), L('a.b', 'on', at(24, 1)), L('a.b', 'on', at(23, 23))]).map((d) => d.entries.length)).toEqual([2, 1]);
});
test('Zuletzt gestartet: Szene nach Zustand, Skript nach letztem Lauf', () => {
	const scene = E('scene.a', '2026-12-24T10:00:00Z');
	expect(latest([E('scene.b', 'unknown'), scene, undefined])).toBe('scene.a');
	expect(latest([scene, E('script.c', 'off', { last_triggered: '2026-12-24T11:00:00Z' })])).toBe('script.c');
	expect(latest([E('scene.b', 'unknown')])).toBeUndefined();
});
