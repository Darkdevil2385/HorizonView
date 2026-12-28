import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { clock, dayName, money, number, power } from '../src/lib/ha/format';
import { cards } from '../src/cards';
import { EASY, EASY_CARDS, EASY_DESIGN } from '../src/editor/easy';
import { ha } from '../src/lib/ha/ha.svelte';
import { allCardsFields, designFields } from '../src/editor/designFields';
import { cardsOf } from '../src/lib/layout/free';
import { iconFor } from '../src/cards/scenes/logic';
import { starterDashboard, starterPages, starterRooms } from '../src/lib/layout/starter';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

it('„Einfach“ nennt nur Felder, die es gibt, und nie mehr als sechs', () => {
	for (const [type, keys] of Object.entries(EASY)) {
		const known = cards.find((c) => c.type === type)!.fields.map((f) => f.key);
		expect(keys.filter((k) => !known.includes(k)), type).toEqual([]);
		expect(keys.length).toBeLessThanOrEqual(6);
	}
	expect(EASY_DESIGN.every((k) => designFields.some((f) => f.key === k))).toBe(true);
	expect(EASY_CARDS.every((k) => allCardsFields.some((f) => f.key === k))).toBe(true);
	// Karten ohne eigene Liste sind von sich aus kurz
	expect(cards.filter((c) => !EASY[c.type] && c.fields.filter((f) => !f.advanced).length > 5).map((c) => c.type)).toEqual([]);
});

const home = (states: Record<string, object>, areas: [string, string][] = [], inArea: [string, string][] = []) => {
	ha.update(Object.fromEntries(Object.entries(states).map(([id, attributes]) => [id, { entity_id: id, state: '1', attributes, last_changed: '', last_updated: '', context: {} }])) as any);
	ha.areas = areas.map(([area_id, name]) => ({ area_id, name })) as any;
	ha.registry = new Map(inArea.map(([entity_id, area_id]) => [entity_id, { entity_id, area_id }])) as any;
};
it('leeres Home Assistant ergibt eine leere Startseite', () => {
	home({});
	expect([starterRooms(), starterPages()]).toEqual([[], []]);
	const d = starterDashboard('a', 'A');
	expect([d.views.length, cardsOf(d.views[0]).length, d.views[0].rows.length]).toEqual([1, 0, 0]);
});
it('unter den Personen steht, was gerade läuft, Szenen ohne Symbol bekommen ein passendes', () => {
	home({ 'person.a': {}, 'scene.gute_nacht': { friendly_name: 'Gute Nacht' }, 'scene.kino': { friendly_name: 'Kino', icon: 'mdi:popcorn' }, 'scene.x': { friendly_name: 'Szene 3' } });
	const start = starterDashboard('a', 'A').views[0];
	expect(start.rows[0].columns.map((c) => c.cards.map((x) => x.type))).toEqual([['presence', 'now']]);
	expect(cardsOf(start).find((c) => c.type === 'scenes')!.config.items).toEqual([{ entity: 'scene.gute_nacht', icon: 'mdi:weather-night' }, { entity: 'scene.kino' }, { entity: 'scene.x' }]);
});
it('Symbole nach dem Namen', () => {
	expect(['Alles aus', 'Good morning', 'scene.movie_time', 'Wir sind weg', 'Nach Hause', 'Aussicht', 'Gemütlich'].map(iconFor)).toEqual(['mdi:power', 'mdi:weather-sunset-up', 'mdi:movie-open-outline', 'mdi:home-export-outline', 'mdi:home-import-outline', undefined, 'mdi:sofa-outline']);
});
it('baut nur gewählte Räume und Seiten', () => {
	home({ 'light.a': {}, 'climate.a': {}, 'cover.a': {} }, [['wz', 'Wohnzimmer'], ['kue', 'Küche'], ['leer', 'Keller']], [['light.a', 'wz'], ['cover.a', 'kue']]);
	expect(starterRooms().map((r) => [r.name, r.count])).toEqual([['Wohnzimmer', 1], ['Küche', 1]]);
	expect(starterPages().map((p) => p.key)).toEqual(['light', 'climate', 'cover']);
	const d = starterDashboard('a', 'A', { rooms: ['kue'], pages: ['cover'], look: { mode: 'dark', card: { alpha: 0 } } });
	expect(d.views.map((v) => v.name)).toEqual(['Start', 'Rollos']);
	expect(cardsOf(d.views[0]).map((c) => c.config.area)).toEqual(['kue']);
	expect(d.look).toMatchObject({ mode: 'dark', effects: 'full', card: { alpha: 0 } });
});
it('Energie nur mit Leistung in Watt, nicht mit Zählern', () => {
	home({ 'sensor.pv_power_total': { unit_of_measurement: 'kWh' } });
	expect(starterPages()).toEqual([]);
	home({ 'sensor.pv_power': { unit_of_measurement: 'W' } });
	expect(starterPages().map((p) => [p.key, p.rows[0].map((c) => c.config)])).toEqual([['energy', [{ solar: 'sensor.pv_power' }]]]);
});
it('Alarmanlage und Kameras teilen sich eine Seite', () => {
	home({ 'camera.tuer': {}, 'camera.robo_map': {}, 'alarm_control_panel.haus': {} });
	expect(starterPages().map((p) => [p.name, p.count, p.rows.map((r) => r.map((c) => c.type))])).toEqual([['Sicherheit', 2, [['alarm'], ['cameras']]]]);
});

it('Klimagerät ohne eigenen Fühler: Home Assistant meldet null, das Dashboard entsteht trotzdem', () => {
	home({ 'climate.a': { current_temperature: null, temperature: null }, 'climate.b': { current_temperature: 21.4 }, 'weather.a': { temperature: null } });
	expect('current_temperature' in ha.get('climate.a')!.attributes).toBe(false);
	expect(starterDashboard('zuhause', 'Zuhause').climate).toBe('climate.b');
	home({ 'climate.a': { current_temperature: null } });
	expect(starterDashboard('zuhause', 'Zuhause').climate).toBeUndefined();
});

it('Ohne Wert steht ein Strich da', () => {
	expect([number(null), number(undefined), number(Number.NaN), power(null), money(null), clock(new Date('')), dayName(new Date(''))]).toEqual(['–', '–', '–', '–', '– €', '–', '–']);
	expect(number(0)).toBe('0');
});

it('Gleicher Stand meldet keine Änderung, auch mit null darin', () => {
	const e = { entity_id: 'climate.a', state: 'heat', attributes: { current_temperature: null }, last_changed: '', last_updated: '', context: {} } as any;
	let n = 0;
	const stop = ha.onChange(() => n++);
	ha.update({ 'climate.a': e });
	ha.update({ 'climate.a': e });
	stop();
	expect(n).toBe(1);
});

it('Fehlerfänger und Ersatzanzeige heißen verschieden, sonst ruft Svelte die falsche auf', () => {
	for (const file of ['Safe', 'CardView']) expect(readFileSync(`src/shell/${file}.svelte`, 'utf8')).not.toContain('onerror={failed}');
});
