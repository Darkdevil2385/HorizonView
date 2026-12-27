import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { designVars, readable, wallOf } from '../src/lib/design';

it('ohne Angaben bleibt alles, wie es ist', () => {
	expect([designVars(undefined), designVars({}), designVars({ size: 100 }), wallOf({}), wallOf(undefined)]).toEqual([{}, {}, {}, undefined, undefined]);
});
it('wählt zur Hintergrundfarbe eine lesbare Schrift', () => {
	expect([readable('#000000'), readable('#ffffff'), readable('#ffcf61'), readable('#006658')]).toEqual(['#ffffff', '#172137', '#172137', '#ffffff']);
	expect(designVars({ color: '#ffffff' })['--fg']).toBe('#172137');
	expect(designVars({ color: '#ffffff', alpha: 20 })['--fg']).toBeUndefined();
	expect(designVars({ color: '#ffffff', text: '#ff0000' })['--fg']).toBe('#ff0000');
});
it('nimmt nur gültige Werte', () => {
	expect(designVars({ color: 'red;}', accent: 'x', round: 999, pad: -5 })).toEqual({ '--round': '60px', '--tile-round': '60px', '--pad-own': '0px', '--pad': '0px' });
	expect(designVars({ alpha: 0 })['--panel']).toBe('transparent');
	expect(wallOf({ image: 'a").b' })).toContain('url("a%22).b")');
});
it('Zustandsfarben passen zur Karte, nicht zum Dashboard', () => {
	const css = readFileSync('src/app.css', 'utf8');
	const tones = (d: object) => ['--hot', '--cold', '--good', '--warn', '--bad'].map((n) => designVars(d)[n]);
	const [dark, light] = [css.indexOf(':root {'), css.indexOf(':root.light {')].map((at) => css.slice(at, css.indexOf('}', at)));
	for (const n of ['--hot', '--cold', '--good', '--warn', '--bad']) {
		expect(dark).toContain(`${n}: ${designVars({ color: '#12443c' })[n]};`);
		expect(light).toContain(`${n}: ${designVars({ color: '#ffffff' })[n]};`);
	}
	expect(tones({ color: '#12443c', alpha: 20 })).toEqual(Array(5).fill(undefined));
	expect(tones({ text: '#ffffff' })).toEqual(tones({ color: '#12443c' }));
});
