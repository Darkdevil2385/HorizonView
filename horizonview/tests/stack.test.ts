import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
import { ahead, hourText, partsOf, weekOf, wordsOf, ZONES } from '../src/cards/clock/time';
import { cardsOf } from '../src/lib/layout/free';
import { shareCard, sharePage } from '../src/lib/layout/share';
import { copyCard, transferLook } from '../src/lib/layout/transfer';
import { allCards, card, column, dashboard, duplicateCard, findCard, inside, listOf, moveToView, putInside, removeCard, row, takeOut, view } from '../src/lib/layout/tree';
import { findMissing } from '../src/lib/missing';
import type { Card, Dashboard } from '../src/lib/types';

function home() {
	const [a, b, c] = [card('text', { title: 'A' }), card('device', { entity: 'light.weg' }), card('text', { title: 'C' })];
	const stack = card('stack', { cards: [a, b] });
	const d = dashboard('d', 'D', [view('Eins', '', [row([column([stack, c])])]), view('Zwei', '', [row([column([])])])]);
	return { a, b, c, stack, d };
}
const ids = (list: Card[]) => list.map((x) => x.id);
const everything = (d: Dashboard) => ids(d.views.flatMap(allCards));

describe('Kartenstapel', () => {
	it('findet Karten im Stapel und kennt ihn', () => {
		const { b, stack, c, d } = home();
		expect([findCard(d, b.id)?.stack?.id, findCard(d, b.id)?.index, findCard(d, c.id)?.stack]).toEqual([stack.id, 1, undefined]);
		expect([cardsOf(d.views[0]).length, allCards(d.views[0]).length]).toEqual([2, 4]);
	});
	it('neue Karten kommen in Spalte oder Stapel, auch in einen leeren', () => {
		const { stack, d } = home();
		const empty = card('stack');
		listOf(d, d.views[1].rows[0].columns[0].id)!.push(empty);
		listOf(d, empty.id)!.push(card('text'));
		listOf(d, stack.id)!.push(card('text'));
		expect([inside(empty).length, inside(stack).length, listOf(d, 'gibtsnicht')]).toEqual([1, 3, undefined]);
	});
	it('hineinlegen, herausnehmen, löschen und verschieben', () => {
		const { a, b, c, stack, d } = home();
		c.pos = { x: 0, y: 0, w: 9, h: 9 };
		putInside(d, c.id, stack.id);
		expect([ids(inside(stack)), ids(cardsOf(d.views[0])), c.pos]).toEqual([[a.id, b.id, c.id], [stack.id], undefined]);
		a.tab = 'Reiter';
		takeOut(d, a.id);
		expect([ids(cardsOf(d.views[0])), a.tab]).toEqual([[stack.id, a.id], undefined]);
		removeCard(d, b.id);
		moveToView(d, c.id, d.views[1].id);
		expect([inside(stack).length, ids(cardsOf(d.views[1]))]).toEqual([0, [c.id]]);
	});
	it('kein Stapel im Stapel, und nichts geht dabei verloren', () => {
		const { stack, d } = home();
		const other = card('stack', { cards: [] });
		d.views[0].rows[0].columns[0].cards.push(other);
		putInside(d, other.id, stack.id);
		putInside(d, stack.id, stack.id);
		expect(ids(cardsOf(d.views[0]))).toContain(other.id);
		expect(ids(cardsOf(d.views[0]))).toContain(stack.id);
	});
	it('jede Kopie bekommt eigene Kennungen, auch innen', () => {
		const { stack, d } = home();
		duplicateCard(d, stack.id);
		duplicateCard(d, inside(stack)[0].id);
		copyCard(stack, d, d, d.views[1].id);
		sharePage(d.views[0], d, d);
		const target = card('stack', { cards: [] });
		d.views[1].rows[0].columns[0].cards.push(target);
		shareCard(stack, d, d, [{ card: target.id }], 'all');
		const all = everything(d);
		expect(inside(target).length).toBe(3);
		expect(new Set(all).size).toBe(all.length);
	});
	it('Aussehen übertragen und fehlende Geräte suchen reicht bis in den Stapel', () => {
		const { a, b, c, d } = home();
		transferLook(d, { ...c, style: { color: '#112233' } }, [a.id], { style: true });
		expect(a.style).toEqual({ color: '#112233' });
		expect(findMissing(d, () => false)).toEqual([{ id: 'light.weg', uses: [{ view: d.views[0].id, card: b.id, type: 'device' }] }]);
	});
});

describe('Uhr', () => {
	const at = new Date('2026-12-26T19:30:15Z');
	it('rechnet in andere Zeitzonen, auch über Mitternacht und mit halben Stunden', () => {
		expect([partsOf(at, 'Europe/Berlin').h, partsOf(at, 'Asia/Kolkata').m, partsOf(at, 'Asia/Tokyo').day - partsOf(at, 'UTC').day]).toEqual([20, 0, 1]);
		expect([partsOf(new Date('2026-12-26T23:00:00Z'), 'Europe/Berlin').h]).toEqual([0]);
		expect(ahead(at, 'Asia/Kolkata') - ahead(at, 'UTC')).toBe(5.5);
	});
	it('alle angebotenen Zeitzonen gibt es', () => {
		for (const [zone] of ZONES) expect(() => partsOf(at, zone)).not.toThrow();
	});
	it('Kalenderwoche auch um den Jahreswechsel', () => {
		const week = (iso: string) => weekOf(Date.parse(iso) / 86_400_000);
		expect(['2026-12-26', '2026-12-31', '2027-01-03', '2027-01-04', '2024-12-30', '2025-01-01', '2021-01-01'].map(week)).toEqual([52, 53, 53, 1, 1, 1, 53]);
	});
	it('12 Stunden: Mitternacht und Mittag sind 12', () => {
		expect([hourText(0, true), hourText(12, true), hourText(15, true), hourText(7)]).toEqual(['12', '12', '3', '07']);
	});
	it('sagt die Zeit in Worten', () => {
		const de = (h: number, m: number) => wordsOf({ h, m }, false).replace('Es ist ', '');
		expect([de(7, 30), de(7, 0), de(1, 0), de(12, 58), de(0, 2), de(19, 15), de(7, 24), de(23, 45), de(7, 36)]).toEqual(['halb acht', 'sieben Uhr', 'ein Uhr', 'ein Uhr', 'zwölf Uhr', 'Viertel nach sieben', 'fünf vor halb acht', 'Viertel vor zwölf', 'fünf nach halb acht']);
		const en = (h: number, m: number) => wordsOf({ h, m }, true).replace('It is ', '');
		expect([en(7, 30), en(7, 45), en(7, 0), en(12, 40), en(23, 59)]).toEqual(['half past seven', 'quarter to eight', 'seven o’clock', 'twenty to one', 'twelve o’clock']);
	});
});
