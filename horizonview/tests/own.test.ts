import { expect, it, vi } from 'vitest';
vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
import { importOwn, isOwn, readOwn, toYaml } from '../src/lib/import/own';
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
it('YAML: hin und zurück ohne Verlust, auch mit Zeiten, Farben und Sonderzeichen', () => {
	const config = { text: 'Zeile 1\nZeile 2: „ja“ # kein Kommentar', from: '06:30', day: '2026-12-28', yes: 'on', no: 'no', color: '#123456', n: 0.5, off: false, list: [{ entity: 'light.a', name: '' }], css: '.a {\n\tcolor: red;\n}' };
	const d = dashboard('web', 'Web', [view('Start', 'mdi:home', [row([column([card('text', config)])])])]);
	d.rev = 7;
	const text = toYaml({ ...d, greeting: undefined });
	expect(text).toContain("from: '06:30'");
	expect(text).not.toContain('rev:');
	expect(readOwn(text)).toEqual({ ...d, rev: 0 });
	expect(isOwn(text) && isOwn(JSON.stringify(d))).toBe(true);
	expect(isOwn('views:\n  - name: Alt\n    sections: []')).toBe(false);
	expect(isOwn('a: [')).toBe(false);
	expect(importOwn(text, () => 'neu', ['Web']).dashboard).toMatchObject({ id: 'neu', name: 'Web 2', rev: 0, views: JSON.parse(JSON.stringify(d.views)) });
	expect(() => readOwn('views:\n  - a: [\nb: c')).toThrow('In Zeile');
});
