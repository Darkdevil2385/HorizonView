import { expect, it, vi } from 'vitest';
import { cardDef, cards } from '../src/cards';
import { offer, offersFor, unusedFirst } from '../src/editor/offers';
import { ha } from '../src/lib/ha/ha.svelte';
import { titleOf } from '../src/lib/images';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
const home = (states: Record<string, object>) => {
	ha.update(Object.fromEntries(Object.entries(states).map(([id, attributes]) => [id, { entity_id: id, state: '20', attributes, last_changed: '', last_updated: '', context: {} }])) as any);
	ha.areas = [];
	ha.registry = new Map() as any;
};
const fits = () => Object.fromEntries(cards.map((c) => [c.type, offer(c).fit]));

it('ohne Geräte passt nichts, frei gestaltbare Karten gehen trotzdem', () => {
	home({});
	const f = fits();
	expect(Object.values(f)).not.toContain('ready');
	expect([f.text, f.web, f.picture, f.weather, f.vehicle, f.waste, f.energy]).toEqual(['free', 'free', 'free', 'missing', 'missing', 'missing', 'missing']);
	expect(cards.filter((c) => offer(c).preview).map((c) => c.type).sort()).toEqual(['clock', 'countdown', 'guest', 'stack', 'text', 'timer']);
});
it('Vorhandenes passt und zeigt die eigenen Geräte', () => {
	home({ 'weather.home': {}, 'light.a': {}, 'sensor.t': { unit_of_measurement: '°C' }, 'person.a': {} });
	const f = fits();
	expect([f.weather, f.presence, f.climate]).toEqual(['ready', 'ready', 'missing']);
	expect(offer(cardDef('weather')!).preview).toMatchObject({ entity: 'weather.home' });
	// Beispiel nur in der Vorschau, die neue Karte bleibt leer
	const graph = offer(cardDef('graph')!);
	expect([graph.preview!.entities, graph.config.entities, graph.example]).toEqual([['sensor.t'], [], true]);
	// Landkarten und fremde Seiten lädt die Liste nicht
	expect([offer(cardDef('map')!).fit, offer(cardDef('map')!).preview]).toEqual(['ready', undefined]);
});
it('Karten für ein Gerät: allgemeine zuletzt, Unbenutztes zuerst', () => {
	const list = offersFor('light.a', cards);
	expect(list.map((o) => o.def.type)).toEqual(['lights', 'device']);
	expect(unusedFirst(list, new Set(['lights'])).map((o) => o.def.type)).toEqual(['device', 'lights']);
	expect(titleOf('Mein Auto-3f9a2c1b77d0.webp')).toBe('Mein Auto');
});
it('Kennungen, die kein Text sind, halten das Fenster nicht auf', () => {
	home({ 'device_tracker.auto_position': {}, 'sensor.auto_odometer': { unit_of_measurement: 'km' }, 'sensor.auto_soc': { unit_of_measurement: '%', device_class: 'battery' }, 'light.a': {} });
	// So liefern es manche Integrationen: Zahl oder Liste statt Text
	ha.devices = new Map([['d', { id: 'd', name: 3008, model: 12 }]]) as any;
	ha.registry = new Map(Object.entries({ 'device_tracker.auto_position': 4711, 'sensor.auto_odometer': ['a', 1], 'sensor.auto_soc': 12, 'light.a': 5 }).map(([entity_id, unique_id]) => [entity_id, { entity_id, unique_id, device_id: 'd', original_name: 7, translation_key: null }])) as any;
	const f = fits();
	expect([f.device, f.text]).toEqual(['free', 'free']);
	expect(offersFor('sensor.auto_soc', cards).length).toBeGreaterThan(0);
	ha.devices = new Map();
});
it('Scheitert der Vorschlag einer Karte, bleiben die anderen da', () => {
	home({ 'light.a': {} });
	const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const broken = { ...cardDef('clock')!, type: 'kaputt', create: () => { throw new TypeError('x'); }, suggest: () => { throw new TypeError('x'); } } as any;
	expect(offer(broken)).toMatchObject({ config: {}, fit: 'missing' });
	expect(offersFor('light.a', [broken, ...cards]).length).toBe(offersFor('light.a', cards).length);
	quiet.mockRestore();
});
it('Beim Einlesen wird aus Zahlen und Listen Text, Fehlendes bleibt leer', async () => {
	const answers: Record<string, unknown> = {
		'config/area_registry/list': [],
		'config/device_registry/list': [{ id: 'd', name: 3008, model: null, area_id: 'bad' }],
		'config/entity_registry/list': [{ entity_id: 'light.a', unique_id: 4711, original_name: ['a', 1], translation_key: null, device_id: 'd' }]
	};
	const send = vi.spyOn(ha, 'send').mockImplementation((async (m: { type: string }) => answers[m.type]) as any);
	await (ha as any).loadRegistry();
	expect(ha.registry.get('light.a')).toMatchObject({ unique_id: '4711', original_name: 'a,1', translation_key: null, area_id: 'bad' });
	expect(ha.devices.get('d')).toMatchObject({ name: '3008', model: null });
	send.mockRestore();
	ha.devices = new Map();
});
