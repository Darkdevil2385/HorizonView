import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { applyDesign, cleanLook, DESIGNS, designFile, isDesign, readDesign } from '../src/lib/layout/designs';
import { readWorlds } from '../src/lib/layout/ownWorlds.svelte';
import { landscape, mix, worldOf, WORLDS, worldVars } from '../src/lib/layout/worlds';
import { dashboard } from '../src/lib/layout/tree';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const light = (c: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const css = readFileSync('src/app.css', 'utf8');
const block = (at: string) => {
	const text = css.slice(css.indexOf(`${at} {`), css.indexOf('}', css.indexOf(`${at} {`)));
	return Object.fromEntries([...text.matchAll(/(--[\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
};
const full = (c: string) => (c.length === 4 ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c);

describe('Farbwelten', () => {
	it('das Standarddesign steht vorn und bleibt ohne Angaben', () => {
		expect(DESIGNS.map((d) => d.name)).toEqual(['HorizonView', 'Aurora', 'Ozean', 'Wald', 'Lavendel', 'Abendrot', 'Graphit']);
		expect(DESIGNS[0].look).toEqual({});
		expect([worldVars(undefined, true), worldOf('constructor'), worldOf(undefined)]).toEqual([{}, undefined, undefined]);
	});
	it('alle Farben sind gültig, hell und dunkel sind verschieden', () => {
		for (const w of WORLDS) {
			expect([...Object.values(w.dark), ...Object.values(w.light), ...w.dots].filter((c) => !/^#[0-9a-f]{6}$/.test(c)), w.name).toEqual([]);
			expect([w.dots.length, light(w.dark.bg) < 0.05, light(w.light.bg) > 0.75]).toEqual([3, true, true]);
			expect(worldVars(w, true)['--w-accent']).toBe(w.light.accent);
			expect(worldVars(w, false)['--w-accent']).toBe(w.dark.accent);
		}
	});
	it('Schrift bleibt überall lesbar, auch mitten im Farbschein', () => {
		const [dark, bright] = [block(':root.world'), block(':root.world.light')];
		for (const w of WORLDS) for (const [c, v, glass] of [[w.dark, dark, 0.055], [w.light, bright, 0.51]] as const) {
			for (const ground of [c.bg, c.left, c.right, c.bottom]) {
				const card = mix(ground, '#ffffff', glass);
				expect(contrast(v['--fg'], card), `${w.name} ${ground}`).toBeGreaterThan(6);
				expect(contrast(v['--dim'], card), `${w.name} ${ground}`).toBeGreaterThan(4.5);
				expect(contrast(c.accent, card), `${w.name} ${ground}`).toBeGreaterThan(4);
			}
			expect(contrast(full(v['--on-accent']), c.accent), w.name).toBeGreaterThan(4.5);
		}
	});
	it('wechseln lässt Hell und Dunkel stehen und räumt Altes auf', () => {
		const d = dashboard('a', 'A', []);
		// So war „Mitternacht“ gespeichert
		d.look = { ...d.look, mode: 'dark', accent: '#6aa8ff', wall: { from: '#070b18', to: '#1b2a52' }, card: { color: '#111b33', alpha: 75, accent: '#6aa8ff' } };
		expect(DESIGNS.some((x) => isDesign(d.look, x))).toBe(false);
		applyDesign(d, { world: 'ozean' });
		expect(d.look).toMatchObject({ mode: 'dark', world: 'ozean' });
		expect([d.look.accent, d.look.wall, d.look.card]).toEqual([undefined, undefined, undefined]);
		expect(DESIGNS.find((x) => isDesign(d.look, x))?.name).toBe('Ozean');
		applyDesign(d, {});
		expect(d.look.world).toBeUndefined();
	});
	it('kommt mit in die Design-Datei, Unbekanntes nicht', () => {
		const look = { ...dashboard('a', 'A', []).look, world: 'wald', accent: '#112233' };
		expect(readDesign(designFile('Meins', look)).look).toMatchObject({ world: 'wald', accent: '#112233' });
		expect(cleanLook({ world: 'x"}body{' })).toEqual({});
	});
	it('Vorschaubild ist jedes Mal gleich', () => {
		expect(landscape(WORLDS[0], false)).toEqual(landscape(WORLDS[0], false));
		expect(landscape(WORLDS[0], true).stars).toEqual([]);
		expect(landscape(WORLDS[1], false).hills).toHaveLength(4);
	});
});

describe('Eigene Designs aus CSS', () => {
	const rule = (selector: string, text: Record<string, string>) => ({ selector, get: (n: string) => text[n] ?? '' });
	it('liest Name, Farben und beide Fassungen', () => {
		const [w] = readWorlds([
			rule(':root[data-design="kirsche"]', { '--design-name': ' "Kirsche"', '--w-bg': ' #1d1020', '--w-accent': '#F9C', '--w-dots': '#111111, #222222 #333333' }),
			rule(':root[data-design="kirsche"].light', { '--w-bg': '#fdf0f6', '--w-accent': '#a3275f' })
		]);
		expect(w).toMatchObject({ id: 'kirsche', name: 'Kirsche', dark: { bg: '#1d1020', accent: '#ff99cc' }, light: { bg: '#fdf0f6', accent: '#a3275f' }, dots: ['#111111', '#222222', '#333333'] });
		expect(Object.values({ ...w.dark, ...w.light }).every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
	});
	it('zwei Farben genügen, die helle Fassung bleibt lesbar', () => {
		const [w] = readWorlds([rule(":root[data-design='rot']", { '--w-bg': '#200808', '--w-accent': '#ff8a80' })]);
		expect(w.name).toBe('rot');
		expect(contrast('#142238', w.light.bg)).toBeGreaterThan(7);
		expect(contrast(w.light.accent, w.light.bg)).toBeGreaterThan(4.5);
	});
	it('ändert ein mitgeliefertes nur dort, wo etwas steht', () => {
		const [w] = readWorlds([rule(':root[data-design="ozean"]', { '--w-accent': '#ffffff' })]);
		expect(w).toEqual({ ...worldOf('ozean')!, dark: { ...worldOf('ozean')!.dark, accent: '#ffffff' } });
	});
	it('anderes CSS und falsche Farben zählen nicht', () => {
		expect(readWorlds([rule(':root', { '--w-bg': '#000000' }), rule(':root[data-design="a"] .glass', { '--w-bg': '#000000' }), rule(':root[data-design="b"]', { '--w-bg': 'red' }), rule('.x[data-design="c"]', { '--w-bg': '#000000' })])).toEqual([]);
	});
	it('die Vorlage im Code-Fenster ist ein gültiges, lesbares Design', () => {
		const text = readFileSync('src/shell/CodeEditor.svelte', 'utf8').replace(/\$\{t\('([^']+)'\)\}/g, '$1');
		const rules = [...text.slice(text.indexOf('const SAMPLE')).matchAll(/(:root\[[^{]+?) \{([^}]*--w-bg[^}]*)\n\}/g)].map((m) => rule(m[1], Object.fromEntries([...m[2].matchAll(/(--[\w-]+): ([^;]+);/g)].map((x) => [x[1], x[2]]))));
		const [w] = readWorlds(rules);
		expect([rules.length, w.id, w.dots.length]).toEqual([2, 'mein-design', 3]);
		for (const c of [w.dark, w.light]) expect(contrast(c.accent, c.bg)).toBeGreaterThan(4.5);
	});
});
