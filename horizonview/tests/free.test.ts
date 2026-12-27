import { describe, expect, it } from 'vitest';
import { arrange, closeGaps, clamp, settle, snap, fitWidth, mergeCards, partsOf, rowHeight, splitCard } from '../src/lib/layout/free';
import { iso, weekPlan, weekStart } from '../src/cards/calendar/events';
import { card, column, duplicateCard, dashboard, row, view } from '../src/lib/layout/tree';

const at = (id: string, x: number, y: number, w: number, h: number) => ({ id, pos: { x, y, w, h } });
const rows = (items: { id: string; pos: { y: number } }[]) => Object.fromEntries(items.map((i) => [i.id, i.pos.y]));

describe('Freie Anordnung', () => {
	it('schiebt andere nach unten, die verschobene Karte bleibt', () => {
		expect(rows(settle([at('a', 0, 0, 24, 10), at('b', 0, 10, 24, 10), at('c', 24, 0, 24, 10), at('neu', 0, 4, 12, 10)], 'neu'))).toEqual({ neu: 4, a: 14, b: 24, c: 0 });
	});
	it('lässt Lücken stehen und schließt sie nur auf Wunsch', () => {
		const items = [at('a', 0, 5, 24, 10), at('b', 0, 30, 24, 10), at('c', 24, 30, 24, 10)];
		expect(rows(settle(items))).toEqual({ a: 5, b: 30, c: 30 });
		expect(rows(closeGaps(items))).toEqual({ a: 0, b: 10, c: 0 });
	});
	it('ändert die Zeilenhöhe mit dem Fenster ohne Sprung', () => {
		expect(rowHeight(80, 1000)).toBe(12.5);
		expect(rowHeight(80, 9000)).toBe(16);
		expect(rowHeight(80, 1600, true)).toBe(20);
		expect(rowHeight(0, 500)).toBe(10);
		for (let space = 200; space < 1500; space++) expect(Math.abs(rowHeight(80, space + 1) - rowHeight(80, space))).toBeLessThan(0.05);
	});
	it('setzt neue Karten nebeneinander ans Ende', () => {
		const old = { ...card('text'), pos: { x: 0, y: 0, w: 48, h: 12 } };
		expect(arrange([old, card('text'), card('text'), card('text'), card('text')]).map((i) => [i.pos.x, i.pos.y])).toEqual([[0, 0], [0, 12], [16, 12], [32, 12], [0, 34]]);
	});
	it('rastet an Nachbarn ein und bleibt im Raster', () => {
		expect(snap({ x: 13, y: 9, w: 12, h: 10 }, [{ x: 0, y: 0, w: 12, h: 8 }], { move: true })).toEqual({ x: 12, y: 8, w: 12, h: 10 });
		expect(clamp({ x: 46, y: -3, w: 2, h: 1 })).toEqual({ x: 45, y: 0, w: 3, h: 2 });
	});
	it('nimmt jeden Bildpunkt und rastet nur in der Nähe ein', () => {
		const other = [{ x: 0, y: 0, w: 12, h: 8 }];
		const reach: [number, number] = [0.2, 0.5];
		expect(snap({ x: 12.15, y: 20.3, w: 9.04, h: 10 }, other, { move: true }, reach)).toEqual({ x: 12, y: 20.3, w: 9.04, h: 10 });
		expect(snap({ x: 12.31, y: 8.6, w: 9.04, h: 10 }, other, { move: true }, reach)).toEqual({ x: 12.31, y: 8.6, w: 9.04, h: 10 });
		// Rundung allein ist keine Überlappung
		expect(rows(settle([at('a', 0, 0, 10.001, 8), at('b', 10, 0, 10, 8), at('c', 0, 7.999, 10, 8)]))).toEqual({ a: 0, b: 0, c: 7.999 });
	});
	it('teilt Knöpfe auf und legt Kopien darunter', () => {
		const c = { ...card('buttons', { columns: 2, buttons: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] }), pos: { x: 8, y: 20, w: 24, h: 30 } };
		const v = view('x', 'i', [row([column([c])])]);
		const d = dashboard('x', 'X', [v]);
		expect(duplicateCard(d, c.id)!.pos).toEqual({ x: 8, y: 50, w: 24, h: 30 });
		splitCard(v, c.id, 'buttons');
		expect(v.rows[0].columns[0].cards.slice(0, 3).map((x) => [x.config.buttons[0].name, x.pos])).toEqual([['A', { x: 8, y: 20, w: 12, h: 8 }], ['B', { x: 20, y: 20, w: 12, h: 8 }], ['C', { x: 8, y: 28, w: 12, h: 8 }]]);
	});
	it('füllt die Breite, wenn rechts etwas frei ist', () => {
		const fit = (items: ReturnType<typeof at>[]) => fitWidth(items).map((i) => [i.pos.x, i.pos.w, i.pos.y]);
		expect(fit([at('a', 0, 5, 16, 20), at('b', 16, 5, 9, 20), at('c', 25, 9, 16, 9)])).toEqual([[0, 18.732, 0], [18.732, 10.536, 0], [29.268, 18.732, 4]]);
		expect(fit([at('a', 0, 0, 24, 9), at('b', 24, 0, 24, 9)])).toEqual([[0, 24, 0], [24, 24, 0]]);
		expect(fit([at('a', 4, 0, 12, 9)])).toEqual([[4, 12, 0]]);
		expect(fitWidth([])).toEqual([]);
	});
	it('teilt eine Personen-Karte je Person auf', () => {
		const c = { ...card('presence', { title: 'Familie', speed: 40, persons: [{ entity: 'person.a' }, { entity: 'person.b' }] }), pos: { x: 0, y: 0, w: 21, h: 24 } };
		const v = view('x', 'i', [row([column([c])])]);
		splitCard(v, c.id, 'persons');
		expect(v.rows[0].columns[0].cards.map((x) => [x.config, x.pos])).toEqual([
			[{ speed: 40, columns: 1, single: true, persons: [{ entity: 'person.a' }] }, { x: 0, y: 0, w: 10.5, h: 24 }],
			[{ speed: 40, columns: 1, single: true, persons: [{ entity: 'person.b' }] }, { x: 10.5, y: 0, w: 10.5, h: 24 }]
		]);
	});
	it('macht das Aufteilen rückgängig, auch nach dem Verschieben', () => {
		const c = { ...card('presence', { title: 'Familie', columns: 2, persons: [{ entity: 'person.a' }, { entity: 'person.b' }] }), pos: { x: 0, y: 0, w: 21, h: 24 } };
		const v = view('x', 'i', [row([column([c, card('presence', { persons: [{ entity: 'person.z' }] })])])]);
		const cards = () => v.rows[0].columns[0].cards;
		splitCard(v, c.id, 'persons');
		expect(cards()).toHaveLength(3);
		expect(partsOf(v, cards()[2].id, 'persons')).toHaveLength(0);
		const back = mergeCards(v, cards()[1].id, 'persons')!;
		expect(cards()).toHaveLength(2);
		expect([back.config, back.pos, back.from]).toEqual([c.config, c.pos, undefined]);
		splitCard(v, back.id, 'persons');
		cards()[1].pos = { x: 36, y: 80, w: 10, h: 24 };
		expect(mergeCards(v, cards()[0].id, 'persons')!.pos).toEqual({ x: 0, y: 0, w: 21, h: 24 });
	});
	it('fügt früher aufgeteilte Karten zusammen, Knöpfe nur bei Berührung', () => {
		const one = (type: string, config: object, x: number) => ({ ...card(type, config), pos: { x, y: 0, w: 10, h: 8 } });
		const v = view('x', 'i', [row([column([
			one('presence', { single: true, columns: 1, speed: 40, persons: [{ entity: 'person.a' }] }, 0), one('presence', { single: true, columns: 1, persons: [{ entity: 'person.b' }] }, 30),
			one('buttons', { columns: 1, buttons: [{ name: 'A' }] }, 0), one('buttons', { columns: 1, buttons: [{ name: 'B' }] }, 10), one('buttons', { columns: 1, buttons: [{ name: 'weit weg' }] }, 38)
		])])]);
		const [p, , b] = v.rows[0].columns[0].cards;
		expect(mergeCards(v, p.id, 'persons')!.config).toEqual({ single: true, speed: 40, persons: [{ entity: 'person.a' }, { entity: 'person.b' }] });
		expect(mergeCards(v, b.id, 'buttons')!.config.buttons).toEqual([{ name: 'A' }, { name: 'B' }]);
		expect(v.rows[0].columns[0].cards).toHaveLength(3);
	});
});
describe('Woche im Kalender', () => {
	it('beginnt am Montag, mit fünf Tagen zeigt das Wochenende schon die nächste', () => {
		const start = (day: number, days: number, offset = 0) => iso(weekStart(new Date(2026, 11, day, 15), days, offset));
		expect([start(24, 7), start(24, 5), start(21, 5)]).toEqual(['2026-12-21', '2026-12-21', '2026-12-21']);
		expect([start(27, 7), start(27, 5), start(26, 5)]).toEqual(['2026-12-21', '2026-12-28', '2026-12-28']);
		expect([start(24, 7, 1), start(24, 7, -1)]).toEqual(['2026-12-28', '2026-12-14']);
	});
	it('zeigt untereinander fünf Tage ab heute, eigene Wahl geht vor', () => {
		expect(weekPlan(undefined, 390, true)).toEqual({ count: 5, rolling: true });
		expect([weekPlan('', 500, false), weekPlan('', 700, false)]).toEqual([{ count: 5, rolling: false }, { count: 7, rolling: false }]);
		expect([weekPlan('7', 390, true), weekPlan(5, 390, true), weekPlan('3t', 700, false)]).toEqual([{ count: 7, rolling: false }, { count: 5, rolling: false }, { count: 3, rolling: true }]);
	});
});
