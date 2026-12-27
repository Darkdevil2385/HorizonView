import { describe, expect, it } from 'vitest';
import { ringColor, ringsOf } from '../src/cards/gauge/values';
import { asState, changes, daysBack, partsOf, phaseOf, sumOf, ticksOf, toneOf } from '../src/cards/timeline/bars';
import { designVars, KINDS, mergeDesign } from '../src/lib/design';
import { cleanStyle } from '../src/lib/layout/designs';
import { paint, PALETTES } from '../src/lib/layout/transfer';

const H = 3_600_000;
describe('Zeitbalken', () => {
	it('fasst gleiche Zustände zusammen und schneidet am Rand ab', () => {
		const parts = partsOf([{ time: 5 * H, state: 'off' }, { time: 0, state: 'on' }, { time: 2 * H, state: 'on' }, { time: 7 * H, state: 'on' }], H, 9 * H);
		expect(parts).toEqual([{ from: H, to: 5 * H, state: 'on' }, { from: 5 * H, to: 7 * H, state: 'off' }, { from: 7 * H, to: 9 * H, state: 'on' }]);
		expect(sumOf(parts)).toEqual({ time: 6 * H, count: 2, state: 'on' });
	});
	it('was vor dem ersten Eintrag war, bleibt leer', () => {
		expect(partsOf([{ time: 3 * H, state: 'on' }], 0, 4 * H)).toEqual([{ from: 3 * H, to: 4 * H, state: 'on' }]);
		expect(changes(['on', 'on', 'off', 'off', 'on'].map((state, time) => ({ time, state }))).map((m) => m.time)).toEqual([0, 2, 4]);
		expect([partsOf([], 0, H), sumOf([]).count]).toEqual([[], 0]);
	});
	it('„öffnet“ und „offen“ sind einmal offen', () => {
		const s = sumOf(partsOf([{ time: 0, state: 'opening' }, { time: 1000, state: 'open' }, { time: H, state: 'closed' }], 0, 2 * H));
		expect([s.count, s.time, s.state]).toEqual([1, H, 'open']);
	});
	it('kennt an, aus, weg und alles andere', () => {
		expect(['on', 'locked', 'unavailable', 'Küche', 'docked', 'home', 'armed_away'].map(phaseOf)).toEqual(['on', 'off', 'gone', 'other', 'off', 'on', 'on']);
		expect([asState('3', undefined, true), asState('3', 5, true), asState('0', undefined, true), asState('unavailable', 5, true), asState('3', undefined, false)]).toEqual(['on', 'off', 'off', 'unavailable', '3']);
	});
	it('Farben: eigene je Zustand, dann die des Geräts, dann bekannte', () => {
		const own = [{ state: 'Heizen', color: '#112233' }];
		expect([toneOf('heat', own, undefined, [], 'Heizen'), toneOf('heat', [], undefined), toneOf('heat', [], '#ffffff'), toneOf('off', [], '#ffffff'), toneOf('unavailable', [], '#ffffff')]).toEqual(['#112233', 'var(--hot)', '#ffffff', undefined, undefined]);
		// Eine leere Zeile im Editor färbt nichts
		expect(toneOf('on', [{ color: '#112233' }], undefined, [], '')).toBe('var(--accent)');
		expect(toneOf('Bad', [], undefined, ['Bad', 'Küche'])).not.toBe(toneOf('Küche', [], undefined, ['Bad', 'Küche']));
	});
	it('Tage gehen von Mitternacht bis Mitternacht, auch bei der Zeitumstellung', () => {
		const days = daysBack(7, +new Date(2026, 2, 31, 15));
		expect(days[0]).toEqual({ from: +new Date(2026, 2, 31), to: +new Date(2026, 3, 1) });
		expect(days.every((d) => new Date(d.from).getHours() === 0 && new Date(d.to).getHours() === 0)).toBe(true);
		expect(days.slice(1).every((d, i) => d.to === days[i].from)).toBe(true);
	});
	it('Beschriftung bleibt bei jedem Zeitraum überschaubar', () => {
		for (const h of [1, 3, 12, 24, 72, 168, 240]) {
			const n = ticksOf(+new Date(2026, 5, 1, 13, 20), +new Date(2026, 5, 1, 13, 20) + h * H).length;
			expect(n, `${h} h`).toBeGreaterThan(0);
			expect(n, `${h} h`).toBeLessThan(8);
		}
	});
});
it('Ringe überlappen nicht und lassen Platz in der Mitte', () => {
	for (let n = 1; n <= 8; n++) {
		const { width, radii, hole } = ringsOf(n, 30, true);
		expect(radii).toHaveLength(n);
		expect(radii.every((r, i) => !i || radii[i - 1] - r > width)).toBe(true);
		expect(hole).toBeGreaterThanOrEqual(67.9);
	}
	expect(ringsOf(1, 16, true).width).toBe(16);
	expect(ringColor(0)).not.toBe(ringColor(1));
});
describe('Stil der Karten', () => {
	it('jeder setzt dieselben Angaben, sonst gälte im Stapel der äußere weiter', () => {
		const keys = KINDS.map(([kind]) => Object.keys(designVars({ kind })).sort().join());
		expect(new Set(keys).size).toBe(1);
		expect(designVars({ kind: 'gibtsnicht' as any })).toEqual({});
	});
	it('eigene Farben gehen vor', () => {
		expect(designVars({ kind: 'flat', color: '#112233' })['--panel']).toContain('#112233 100%');
		expect(designVars({ kind: 'outline', color: '#112233' })['--rim']).toBe('#112233');
		expect(designVars({ kind: 'outline', rim: '#445566', rimWidth: 5 })).toMatchObject({ '--rim': '#445566', '--rim-width': '5px' });
		expect(designVars({ kind: 'raised', alpha: 0 })).toMatchObject({ '--panel': 'transparent', '--shadow': '0 0 #0000' });
	});
	it('ein eigener Stil ersetzt Deckkraft und Rand von allen Karten, aber nicht die Farben', () => {
		const all = { color: '#111b33', alpha: 75, rim: '#ff0000', accent: '#6aa8ff' };
		expect(mergeDesign(all, undefined, { kind: 'outline' })).toEqual({ kind: 'outline', color: '#111b33', accent: '#6aa8ff' });
		expect(mergeDesign(all, { round: 5 })).toEqual({ ...all, round: 5 });
		expect(all.alpha).toBe(75);
	});
	it('bleibt bei Farbvorlagen und kommt in der Datei mit', () => {
		expect(paint({ kind: 'raised', color: '#000000' }, PALETTES[2].style).kind).toBe('raised');
		expect([cleanStyle({ kind: 'milk' }), cleanStyle({ kind: 'url(x)' as any })]).toEqual([{ kind: 'milk' }, undefined]);
	});
});
