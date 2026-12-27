import { expect, it, vi } from 'vitest';
import type { Card, Dashboard } from '../src/lib/types';
import { copyCard, lookKeys, paint, PALETTES, transferLook, withTemplate } from '../src/lib/layout/transfer';
import { cardsOf } from '../src/lib/layout/free';
import { column, dashboard, row, view } from '../src/lib/layout/tree';
import { designVars, readable } from '../src/lib/design';
import en from '../src/lib/en';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const make = (): Dashboard => {
	const d = dashboard('web', 'Web', [view('Start', 'mdi:home'), view('Licht', 'mdi:lamp')]);
	const card = (id: string, type: string, more: Partial<Card> = {}): Card => ({ id, type, config: { entity: `sensor.${id}` }, ...more });
	d.views[0].rows = [row([column([
		card('a', 'graph', { style: { color: '#112233', css: 'h3{}' }, frame: { glow: 'pulse', color: '#ff0000', when: [{ entity: 'light.a' }] }, config: { entity: 'sensor.a', view: 'bars', title: 'A' } }),
		card('b', 'graph', { frame: { visible: [{ entity: 'light.b' }] }, config: { entity: 'sensor.b', stroke: 3, title: 'B' } })
	])])];
	d.views[1].rows = [row([column([card('c', 'list', { style: { alpha: 10 }, config: { stroke: 9 } })])])];
	return d;
};
const at = (d: Dashboard, id: string) => d.views.flatMap(cardsOf).find((c) => c.id === id)!;

it('überträgt nur, was gewählt ist, und nur auf gewählte Karten', () => {
	const d = make();
	transferLook(d, at(d, 'a'), ['a', 'b'], { style: true });
	expect(at(d, 'b').style).toEqual({ color: '#112233', css: 'h3{}' });
	expect(at(d, 'b').style).not.toBe(at(d, 'a').style);
	expect(at(d, 'b').frame).toEqual({ visible: [{ entity: 'light.b' }] });
	expect(at(d, 'c').style).toEqual({ alpha: 10 });
});
it('lässt Bedingungen, Geräte und Namen stehen', () => {
	const d = make();
	transferLook(d, at(d, 'a'), ['b', 'c'], { glow: true, keys: ['view', 'stroke'] });
	expect(at(d, 'b').frame).toEqual({ visible: [{ entity: 'light.b' }], glow: 'pulse', color: '#ff0000' });
	expect(at(d, 'b').config).toEqual({ entity: 'sensor.b', title: 'B', view: 'bars' });
	expect(at(d, 'c').config).toEqual({ stroke: 9 });
	expect(at(d, 'c').frame).toEqual({ glow: 'pulse', color: '#ff0000' });
});
it('ohne eigenes Aussehen setzt es die anderen zurück', () => {
	const d = make();
	transferLook(d, at(d, 'b'), ['a', 'c'], { style: true, glow: true });
	expect([at(d, 'a').style, at(d, 'c').style, at(d, 'c').frame]).toEqual([undefined, undefined, undefined]);
	expect(at(d, 'a').frame).toEqual({ when: [{ entity: 'light.a' }] });
});
it('zählt Geräte, Messbereiche und Preise nicht zur Darstellung', async () => {
	const { cards } = await import('../src/cards');
	const keys = Object.fromEntries(cards.map((c) => [c.type, lookKeys(c.fields)]));
	expect(keys.graph).toEqual(expect.arrayContaining(['view', 'shape', 'stroke']));
	expect(keys.graph).not.toContain('min');
	for (const [type, bad] of [['energy', 'price'], ['gauge', 'max'], ['price', 'source'], ['vacuum', 'rooms'], ['graph', 'title'], ['weather', 'entity']]) expect(keys[type]).not.toContain(bad);
	// Lädt alle Karten, das dauert auf einem ausgelasteten Rechner
}, 20_000);
it('kopiert eine Karte in ein anderes Dashboard und findet die Seite dort über den Namen', () => {
	const web = make();
	const wall = dashboard('wall', 'Wall', [{ ...view('Start', 'x'), free: true }, view('licht', 'x')]);
	wall.views[0].rows = [row([column([{ id: 'w', type: 'list', config: {}, pos: { x: 0, y: 5, w: 10, h: 7 } }])])];
	const card: Card = { id: 'k', type: 'buttons', from: { id: 'x', config: {} }, pos: { x: 20, y: 1, w: 12, h: 8 }, config: { view: 'bars', buttons: [{ action: { type: 'view', view: web.views[1].id } }] } };
	const next = copyCard(card, web, wall, wall.views[0].id)!;
	expect(next.id).not.toBe('k');
	expect(next.from).toBeUndefined();
	expect(next.pos).toEqual({ x: 0, y: 12, w: 12, h: 8 });
	expect(next.config).toEqual({ view: 'bars', buttons: [{ action: { type: 'view', view: wall.views[1].id } }] });
	expect(card.config.buttons[0].action.view).toBe(web.views[1].id);
	expect(copyCard(card, web, wall, wall.views[1].id)!.pos).toBeUndefined();
	expect(wall.views[1].rows.length).toBe(1);
	expect(copyCard(card, web, wall, 'weg')).toBeUndefined();
});
it('Farbvorlagen lassen Größe und Abstände stehen', () => {
	expect(paint({ size: 120, pad: 4, color: '#000000', text: '#ffffff' }, { alpha: 0 })).toEqual({ size: 120, pad: 4, alpha: 0 });
	for (const p of PALETTES) {
		expect(p.name in en).toBe(true);
		expect(Object.keys(designVars(p.style)).length).toBeGreaterThan(0);
		if (p.style.color) expect(designVars(p.style)['--fg']).toBe(readable(p.style.color));
	}
});
it('gleicher Name ersetzt eine Vorlage', () => {
	const list = withTemplate(withTemplate([], { name: 'Mein Blau', style: { alpha: 1 } }), { name: 'mein blau', style: { alpha: 2 } });
	expect(list).toEqual([{ name: 'mein blau', style: { alpha: 2 } }]);
});
it('Vorlagen speichern lässt Sprache und Standard-Dashboard stehen', async () => {
	const { mkdtemp, rm } = await import('node:fs/promises');
	const { tmpdir } = await import('node:os');
	const { join } = await import('node:path');
	const { Store } = await import('../server/store');
	const dir = await mkdtemp(join(tmpdir(), 'hv-'));
	const store = new Store(dir);
	await store.saveSettings({ language: 'en', defaultDashboard: 'wall' });
	const templates = [{ name: 'Blau', style: { color: '#16233f' } }];
	await store.saveSettings({ templates });
	expect(await new Store(dir).settings()).toEqual({ language: 'en', defaultDashboard: 'wall', templates });
	await rm(dir, { recursive: true });
});
