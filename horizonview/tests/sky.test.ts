import { expect, it } from 'vitest';
import { phaseOf, SCENES, skyColors, type Phase } from '../src/cards/weather/sky';

const now = new Date('2026-12-24T12:00:00Z');
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();
const sun = (state: string, attributes: Record<string, any>) => ({ state, attributes });

it('erkennt die Tageszeit am Sonnenstand', () => {
	expect([20, 0, -20].map((elevation) => phaseOf(sun('x', { elevation, rising: true }), now))).toEqual(['day', 'dawn', 'night']);
	expect(phaseOf(sun('x', { elevation: 2, rising: false }), now)).toBe('dusk');
});
it('kommt ohne Sonnenstand mit den Zeiten aus', () => {
	expect(phaseOf(sun('above_horizon', { next_rising: at(900), next_setting: at(200) }), now)).toBe('day');
	expect(phaseOf(sun('above_horizon', { next_rising: at(900), next_setting: at(20) }), now)).toBe('dusk');
	expect(phaseOf(sun('below_horizon', { next_rising: at(300), next_setting: at(900) }), now)).toBe('night');
	expect(phaseOf(sun('above_horizon', { elevation: 30 }), now, 'clear-night')).toBe('night');
});
it('weiße Schrift ist auf jedem Himmel lesbar', () => {
	const light = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
	const bad = Object.keys(SCENES).flatMap((c) => (['day', 'dawn', 'dusk', 'night'] as Phase[]).flatMap((p) => skyColors(c, p).filter((color) => 1.05 / (light(color) + 0.05) < 4.3).map((color) => `${c} ${p} ${color}`)));
	expect(bad).toEqual([]);
});
