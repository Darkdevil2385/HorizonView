import { describe, expect, it } from 'vitest';
import { browserOf, clean, filled, foreign, harmless, rawOf } from '../src/lib/trouble/clean';

const HOME = 'http://192.168.1.20:8099';
describe('Fehlerfenster', () => {
	it('verrät nichts über das Zuhause', () => {
		const text = clean(
			`Service light.turn_on für „Annas Lampe“ fehlgeschlagen: sensor.annas_auto_akku, Anna, Küche, anna@example.org, http://192.168.1.20:8099/api/x?token=abc, 10.0.0.7, aa:bb:cc:dd:ee:ff, eyJhbGciOiJ.eyJpc3.abc-_1, a1b2c3d4e5f6a7b8c9d0e1f2a3b4, Unexpected token 'A', "Anna wohnt hier" is not valid JSON`,
			['Anna', 'Küche', 'Lampe']
		);
		for (const secret of ['anna', 'küche', 'example', '192.168', '10.0.0', 'token=', 'aa:bb', 'eyj', 'a1b2c3', 'wohnt', 'akku']) expect(text.toLowerCase(), secret).not.toContain(secret);
		expect(text).toContain('sensor.…');
		expect(text).toContain('is not valid JSON');
	});
	it('lässt stehen, was beim Suchen hilft', () => {
		expect(clean("TypeError: Cannot read properties of undefined (reading 'temperature')", ['Anna'])).toBe("TypeError: Cannot read properties of undefined (reading 'temperature')");
		expect(clean(`at Xe (${HOME}/assets/index-B4x.js:12:345)`)).toBe('at Xe (index-B4x.js:12:345)');
		expect(clean(`at Xe (${HOME}/assets/index-B4x.js?v=2:12:345)`)).toBe('at Xe (index-B4x.js:12:345)');
		expect(clean("Can't open, it doesn't exist")).toBe("Can't open, it doesn't exist");
	});
	it('unterscheidet eigene Fehler von fremden', () => {
		expect(foreign(`TypeError: x\n    at Xe (${HOME}/assets/index-B4x.js:12:345)`, HOME)).toBeUndefined();
		expect(foreign(`TypeError: x\n    at render (${HOME}/hacsfiles/bubble-card/bubble-card.js?hacstag=1:1:2)\n    at Xe (${HOME}/assets/a.js:1:1)`, HOME)).toBe('bubble-card.js');
		expect(foreign(`render@${HOME}/hv/code/custom.js?v=3:1:2`, HOME)).toBe('custom.js');
		expect(foreign('TypeError: x\n at a (chrome-extension://abc/b.js:1:2)', HOME)).toBe('Browser-Erweiterung');
		expect(foreign('', HOME)).toBeUndefined();
	});
	it('stört nicht bei Abbrüchen und fehlender Verbindung', () => {
		for (const e of [new TypeError('Failed to fetch'), Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }), { code: 'not_found', message: 'Entity not found' }, 3, undefined, 'ResizeObserver loop completed with undelivered notifications.', new TypeError('Failed to fetch dynamically imported module: x')]) expect(harmless(e)).toBe(true);
		expect(harmless(new TypeError('x is undefined'))).toBe(false);
		expect(rawOf(new TypeError('x is undefined')).message).toBe('TypeError: x is undefined');
	});
	it('füllt das Formular bei GitHub aus und bleibt kurz genug', () => {
		const form = 'https://github.com/name/projekt/issues/new?template=fehler.yml';
		const url = new URL(filled(form, { title: 'TypeError: ä & b', version: '0.9.74', was: '', geraet: 'Edge 143, Windows', technik: 'eins\nzwei' }));
		expect(Object.fromEntries(url.searchParams)).toEqual({ template: 'fehler.yml', title: 'Fehler: TypeError: ä & b', version: '0.9.74', geraet: 'Edge 143, Windows', technik: 'eins\nzwei' });
		expect(filled(form, { title: 'ü'.repeat(500), version: '1', was: 'ö'.repeat(900), geraet: 'x', technik: Array(200).fill('at Xe (index.js:1:2) äöü').join('\n') }).length).toBeLessThanOrEqual(7000);
		expect(filled('https://example.org/hilfe', { title: '', version: '', was: '', geraet: '', technik: '' })).toBe('https://example.org/hilfe');
	});
	it('nennt Browser und System ohne Gerätemodell', () => {
		expect(browserOf('Mozilla/5.0 (Linux; Android 14; SM-X210 Build/UP1A) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36')).toBe('Chrome 143, Android 14');
		expect(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605 Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari 18, iOS 18');
		expect(browserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox 140, Linux');
	});
});
