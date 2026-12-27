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
