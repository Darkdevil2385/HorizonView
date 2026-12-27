import { readable } from '$lib/design';
import type { Kind } from '$lib/week';

/** Kühl bei 16 Grad, warm ab 24 */
const COLD = [143, 208, 255];
const MILD = [255, 209, 128];
const HOT = [255, 141, 98];
const mix = (a: number[], b: number[], p: number) => a.map((x, i) => Math.round(x + (b[i] - x) * p));
const hex = (c: number[]) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;

/** Farbe eines Balkens und passende Schrift */
export function toneOf(kind: Kind, level?: number, color?: string): { back: string; ink: string } {
	if (color) return { back: color, ink: readable(color) };
	if (kind === 'climate') {
		// Über 40 kann es nur Fahrenheit sein
		const warm = level === undefined ? 20 : level > 40 ? ((level - 32) * 5) / 9 : level;
		const p = Math.min(1, Math.max(0, (warm - 16) / 8));
		return { back: hex(p < 0.5 ? mix(COLD, MILD, p * 2) : mix(MILD, HOT, p * 2 - 1)), ink: '#1f2433' };
	}
	if (kind === 'light') return { back: hex(mix([184, 160, 104], [255, 207, 97], Math.min(1, (level ?? 100) / 100))), ink: '#1f2433' };
	return { back: 'var(--accent)', ink: 'var(--on-accent)' };
}
