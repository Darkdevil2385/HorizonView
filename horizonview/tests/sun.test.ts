import { describe, expect, it } from 'vitest';
import { moonHeight, moonOf, moonPath, phaseName, sunDay, sunHeight } from '../src/cards/sun/astro';
import { placeOf } from '../src/cards/sun/place';

const BERLIN = { lat: 52.52, lon: 13.405 };
/** Abstand in Minuten zu einer Zeit in UTC */
const off = (time: number | undefined, utc: string) => Math.abs(time! - Date.parse(utc)) / 60_000;

describe('Sonne', () => {
	it('Auf- und Untergang in Berlin', () => {
		const summer = sunDay(new Date(2026, 5, 21), BERLIN);
		expect(off(summer.rise, '2026-06-21T02:43Z')).toBeLessThan(2);
		expect(off(summer.set, '2026-06-21T19:33Z')).toBeLessThan(2);
		expect(summer.top).toBeCloseTo(60.9, 0);
		const winter = sunDay(new Date(2026, 11, 21), BERLIN);
		expect(off(winter.rise, '2026-12-21T07:15Z')).toBeLessThan(2);
		expect(off(winter.set, '2026-12-21T14:54Z')).toBeLessThan(2);
		expect(winter.goldEnd! > winter.rise! && winter.dawn! < winter.rise! && winter.dusk! > winter.set!).toBe(true);
	});
	it('Tagundnachtgleiche am Äquator: mittags fast senkrecht', () => {
		expect(sunHeight(Date.parse('2026-03-20T12:07Z'), { lat: 0, lon: 0 })).toBeGreaterThan(89);
	});
	it('Polartag und Polarnacht', () => {
		const north = { lat: 78.2, lon: 15.6 };
		expect(sunDay(new Date(2026, 5, 21), north)).toMatchObject({ rise: undefined, set: undefined, light: 86_400_000 });
		expect(sunDay(new Date(2026, 11, 21), north)).toMatchObject({ rise: undefined, set: undefined, light: 0 });
	});
});
describe('Mond', () => {
	it('Voll- und Neumond', () => {
		// Sonnenfinsternis am 12. August 2026, Mondfinsternis am 28. August 2026
		const m = moonOf(new Date(Date.parse('2026-08-05T12:00Z')), BERLIN);
		expect(off(m.fresh, '2026-08-12T17:37Z')).toBeLessThan(20);
		expect(off(m.full, '2026-08-28T04:18Z')).toBeLessThan(20);
		expect(moonOf(new Date(Date.parse('2026-08-28T04:18Z')), BERLIN)).toMatchObject({ name: 'Vollmond' });
		expect(moonOf(new Date(Date.parse('2026-08-12T17:37Z')), BERLIN).lit).toBeLessThan(0.01);
	});
	it('bei der Finsternis stehen Sonne und Mond am selben Fleck', () => {
		// Totalität in Nordspanien, 12. August 2026
		const [time, spot] = [Date.parse('2026-08-12T18:28Z'), { lat: 42.34, lon: -3.7 }];
		expect(Math.abs(moonHeight(time, spot) - sunHeight(time, spot))).toBeLessThan(1.5);
	});
	it('Namen der Phasen', () => {
		expect([0, 45, 90, 135, 180, 225, 270, 315, 357].map(phaseName)).toEqual(['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel', 'Neumond']);
	});
	it('die helle Seite ist zunehmend rechts, im Süden links', () => {
		expect(moonPath(45)).toBe('M50 0A50 50 0 0 1 50 100A35.36 50 0 0 0 50 0Z');
		expect(moonPath(135)).toBe('M50 0A50 50 0 0 1 50 100A35.36 50 0 0 1 50 0Z');
		expect(moonPath(45, true)).toBe('M50 0A50 50 0 0 0 50 100A35.36 50 0 0 1 50 0Z');
	});
});
it('Standort nur, wenn er eingestellt ist', () => {
	expect([placeOf(undefined), placeOf({ latitude: 0, longitude: 0 }), placeOf({ latitude: 52.5, longitude: 13.4 })]).toEqual([undefined, undefined, { lat: 52.5, lon: 13.4 }]);
});
