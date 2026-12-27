import { mix, worldOf, WORLDS, type Tones, type World } from './worlds';

/** Eine Regel aus dem eigenen CSS, so weit sie hier zählt */
export interface Rule {
	selector: string;
	get: (name: string) => string;
}
const hex = (v: string) => {
	const c = v.trim().toLowerCase();
	return /^#[0-9a-f]{6}$/.test(c) ? c : /^#[0-9a-f]{3}$/.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : undefined;
};
const NAMES: (keyof Tones)[] = ['bg', 'left', 'right', 'bottom', 'accent'];

/**
 * Designs aus dem eigenen CSS: `:root[data-design="kirsche"] { … }` für dunkel, mit `.light` für hell.
 * Fehlt eine Farbe, kommt sie vom mitgelieferten Design mit diesem Namen oder wird passend abgeleitet.
 */
export function readWorlds(rules: Rule[]): World[] {
	const found = new Map<string, { name?: string; dots?: string[]; dark: Partial<Tones>; light: Partial<Tones> }>();
	for (const rule of rules) {
		for (const one of rule.selector.split(',')) {
			const id = /^\s*:root(?:\.light)?\[data-design=["']?([a-z0-9-]{1,40})["']?\](?:\.light)?\s*$/.exec(one)?.[1];
			if (!id) continue;
			const w = found.get(id) ?? found.set(id, { dark: {}, light: {} }).get(id)!;
			const side = one.includes('.light') ? w.light : w.dark;
			for (const n of NAMES) side[n] = hex(rule.get(`--w-${n}`)) ?? side[n];
			w.name = rule.get('--design-name').trim().replace(/^["']|["']$/g, '').trim().slice(0, 40) || w.name;
			const dots = rule.get('--w-dots').trim().split(/[\s,]+/).map(hex);
			if (dots.length === 3 && dots.every(Boolean)) w.dots = dots as string[];
		}
	}
	return [...found].flatMap(([id, own]) => {
		const base = worldOf(id);
		// Mehr als eine Grundfarbe und eine Akzentfarbe muss niemand angeben
		if (!base && !own.dark.bg && !own.light.bg) return [];
		const bg = own.dark.bg ?? base?.dark.bg ?? mix(own.light.bg!, '#000000', 0.88);
		const accent = own.dark.accent ?? base?.dark.accent ?? (own.light.accent ? mix(own.light.accent, '#ffffff', 0.55) : '#83ead1');
		const dark: Tones = { bg, left: mix(bg, accent, 0.25), right: mix(bg, accent, 0.12), bottom: mix(bg, accent, 0.16), accent, ...pick(base?.dark), ...pick(own.dark) };
		const pale = own.light.bg ?? base?.light.bg ?? mix(accent, '#ffffff', 0.88);
		const ink = own.light.accent ?? base?.light.accent ?? mix(accent, '#000000', 0.6);
		const light: Tones = { bg: pale, left: mix(pale, accent, 0.3), right: mix(pale, accent, 0.15), bottom: mix(pale, accent, 0.2), accent: ink, ...pick(base?.light), ...pick(own.light) };
		return [{ id, name: own.name ?? base?.name ?? id, dark, light, dots: own.dots ?? base?.dots ?? [mix(accent, '#ffffff', 0.35), accent, mix(accent, '#000000', 0.25)] }];
	});
}
const pick = (t: Partial<Tones> | undefined) => Object.fromEntries(Object.entries(t ?? {}).filter(([, v]) => v)) as Partial<Tones>;

class OwnWorlds {
	private list = $state.raw<World[]>([]);
	/** Mitgelieferte und eigene. Ein eigenes mit gleichem Namen ersetzt das mitgelieferte. */
	all = $derived([...WORLDS.map((w) => this.list.find((o) => o.id === w.id) ?? w), ...this.list.filter((o) => !worldOf(o.id))]);
	find = (id: unknown): World | undefined => this.all.find((w) => w.id === id);
	read(sheet: CSSStyleSheet | null | undefined) {
		const rules: Rule[] = [];
		for (const r of sheet?.cssRules ?? []) if (r instanceof CSSStyleRule) rules.push({ selector: r.selectorText, get: (name) => r.style.getPropertyValue(name) });
		this.list = readWorlds(rules);
	}
}
export const ownWorlds = new OwnWorlds();
