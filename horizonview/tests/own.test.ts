import { expect, it, vi } from 'vitest';
vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
import { importOwn } from '../src/lib/import/own';
import { card, column, dashboard, row, view } from '../src/lib/layout/tree';

it('liest ein gesichertes Dashboard als neues ein', () => {
	const d = dashboard('web', 'Web', [view('Start', 'i', [row([column([card('text', { text: 'Hallo' })])])])]);
	d.rev = 7;
	d.look.accent = '#123456';
	const back = importOwn(JSON.stringify(d), (n) => n.toLowerCase().replace(' ', '-'), ['Web', 'Web 2']).dashboard;
	expect([back.id, back.name, back.rev, back.look.accent]).toEqual(['web-3', 'Web 3', 0, '#123456']);
	expect(back.views).toEqual(d.views);
});
it('weist fremde Dateien ab', () => {
	for (const text of ['kein json', '{}', 'null', '{"views":[{"id":"a"}]}', '{"views":[{"id":"a","rows":[{"columns":[{"cards":[{}]}]}]}]}']) expect(() => importOwn(text, () => 'x', [])).toThrow('kein gesichertes');
});
