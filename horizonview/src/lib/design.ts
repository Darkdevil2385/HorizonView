export type Kind = 'normal' | 'milk' | 'flat' | 'outline' | 'raised';
export const KINDS: [Kind, string][] = [['normal', 'Standard'], ['milk', 'Milchglas'], ['flat', 'Flach'], ['outline', 'Umriss'], ['raised', 'Erhaben']];
/** Angaben, die den Stil überdecken würden */
export const SURFACE = ['kind', 'alpha', 'rim', 'rimWidth'] as const;

/** Eigenes Aussehen, für eine Karte (`card.style`) oder alle (`look.card`) */
export interface Design {
	/** Machart der Karte. Eigene Farben, Deckkraft und Rand gehen vor. */
	kind?: Kind;
	color?: string;
	/** Deckkraft des Hintergrunds in Prozent, 0 = keiner */
	alpha?: number;
	image?: string;
	text?: string;
	accent?: string;
	round?: number;
	pad?: number;
	rim?: string;
	rimWidth?: number;
	/** Größe des Inhalts in Prozent */
	size?: number;
	css?: string;
}
/** Hintergrund des ganzen Dashboards */
export interface Wall {
	from?: string;
	to?: string;
	image?: string;
	/** Bild abdunkeln in Prozent */
	dim?: number;
}

/** Nur echte Farben, sonst könnte ein Tippfehler die ganze Angabe ungültig machen */
const hex = (c: unknown): string | undefined => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined);
const num = (n: unknown, min: number, max: number): number | undefined => (n === undefined || n === '' || !Number.isFinite(Number(n)) ? undefined : Math.min(max, Math.max(min, Number(n))));
const picture = (src: string) => `center / cover no-repeat url("${src.replace(/["\\\n]/g, encodeURIComponent)}")`;

/** Dunkle oder helle Schrift, je nachdem was man auf der Farbe besser liest (WCAG) */
export function readable(color: string): string {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return 1.05 / (light + 0.05) >= (light + 0.05) / 0.066 ? '#ffffff' : '#172137';
}

/** Farben für Zustände, wie in `app.css`: links für dunkle, rechts für helle Karten */
const TONES: Record<string, [string, string]> = { '--hot': ['#ffae60', '#c2620c'], '--cold': ['#86cfff', '#1668a8'], '--good': ['#5fdc9c', '#0f7a45'], '--warn': ['#ffc45c', '#8a5a00'], '--bad': ['#ff7d7d', '#b3261e'] };

/** Mehrere Ebenen, die letzte gewinnt. Ein eigener Stil ersetzt auch Deckkraft und Rand der Ebenen davor. */
export function mergeDesign(...layers: (Design | undefined)[]): Design {
	let out: Design = {};
	for (const d of layers) {
		if (d?.kind) {
			out = { ...out };
			for (const k of SURFACE) delete out[k];
		}
		out = { ...out, ...d };
	}
	return out;
}

/** Deckkraft einer eigenen Farbe, wenn keine angegeben ist */
const DENSE: Record<Kind, number> = { normal: 70, milk: 45, flat: 100, outline: 10, raised: 100 };
/** Schein von links oben, macht aus einer Fläche Glas oder ein Relief */
const sheen = (from: string, to: string) => `linear-gradient(145deg, ${from}, ${to})`;
const NO_SHADOW = '0 0 #0000';
/** Was ein Stil ausmacht. Alles wird gesetzt, sonst gälte in einem Stapel noch der Stil von außen. */
function kindVars(kind: Kind, color: string | undefined): Record<string, string> {
	const ground = color ?? 'var(--rail)';
	if (kind === 'milk') return { '--panel': sheen('var(--milk-from)', 'var(--milk-to)'), '--rim': 'var(--milk-rim)', '--rim-width': '1px', '--shadow': 'var(--shadow-0)', '--blur': 'var(--milk-blur)', '--chip': 'var(--panel)' };
	if (kind === 'flat') return { '--panel': ground, '--rim': 'transparent', '--rim-width': '1px', '--shadow': NO_SHADOW, '--blur': 'none', '--chip': 'var(--panel)' };
	if (kind === 'outline') return { '--panel': 'transparent', '--rim': color ?? 'color-mix(in srgb, var(--fg) 42%, transparent)', '--rim-width': '2px', '--shadow': NO_SHADOW, '--blur': 'none', '--chip': 'var(--panel)' };
	if (kind === 'raised') return { '--panel': sheen(`color-mix(in srgb, #fff 9%, ${ground})`, ground), '--rim': 'transparent', '--rim-width': '1px', '--shadow': 'var(--lift)', '--blur': 'none', '--chip': 'var(--panel)' };
	return { '--panel': 'var(--panel-0)', '--rim': 'var(--line)', '--rim-width': '1px', '--shadow': 'var(--shadow-0)', '--blur': 'var(--blur-0)', '--chip': 'var(--box)' };
}

/** CSS-Variablen für ein Aussehen. `url` macht aus einem Pfad eine vollständige Adresse. */
export function designVars(d: Design | undefined, url: (path: string) => string = (p) => p): Record<string, string> {
	const out: Record<string, string> = {};
	if (!d) return out;
	const color = hex(d.color);
	const kind = KINDS.find(([id]) => id === d.kind)?.[0];
	if (kind) Object.assign(out, kindVars(kind, color));
	const alpha = num(d.alpha, 0, 100) ?? (color ? DENSE[kind ?? 'normal'] : undefined);
	const image = d.image?.trim();
	const tint = `color-mix(in srgb, ${color ?? 'var(--rail)'} ${alpha}%, transparent)`;
	if (image) out['--panel'] = `linear-gradient(${alpha === undefined ? '#0006 0 0' : `${tint} 0 0`}), ${picture(url(image))}`;
	else if (alpha !== undefined) out['--panel'] = !alpha ? 'transparent' : kind === 'milk' ? `${sheen('#ffffff30', '#ffffff0a')}, ${tint}` : kind === 'raised' ? sheen(`color-mix(in srgb, #fff 9%, ${tint})`, tint) : tint;
	if (alpha === 0 && !image) Object.assign(out, { '--blur': 'none', '--shadow': '0 0 #0000', '--rim': 'transparent' });
	const text = hex(d.text) ?? (image && alpha === undefined ? '#ffffff' : color && alpha! >= 50 ? readable(color) : undefined);
	if (text) {
		const mix = (n: number) => `color-mix(in srgb, ${text} ${n}%, transparent)`;
		Object.assign(out, { '--fg': text, '--dim': mix(78), '--box': mix(11), '--hover': mix(20), '--line': mix(16), color: text });
		// Dunkle Karte im hellen Design (und umgekehrt): „Morgen“, Regen und Warnungen müssen lesbar bleiben
		const dark = readable(text) !== '#ffffff';
		for (const [name, [onDark, onLight]] of Object.entries(TONES)) out[name] = dark ? onDark : onLight;
	}
	if (hex(d.text)) out['--own-text'] = d.text!;
	const accent = hex(d.accent);
	if (accent) Object.assign(out, { '--accent': accent, '--on-accent': readable(accent) });
	const round = num(d.round, 0, 60);
	if (round !== undefined) Object.assign(out, { '--round': `${round}px`, '--tile-round': `${round}px` });
	const pad = num(d.pad, 0, 50);
	if (pad !== undefined) Object.assign(out, { '--pad-own': `${pad}px` }, pad < 9 ? { '--pad': `${pad}px` } : {});
	const rim = hex(d.rim);
	if (rim) out['--rim'] = rim;
	const width = num(d.rimWidth, 0, 10) ?? (rim ? 2 : undefined);
	if (width !== undefined) out['--rim-width'] = `${width}px`;
	const size = num(d.size, 50, 200);
	if (size !== undefined && size !== 100) out['--size'] = String(size / 100);
	return out;
}
export const cssText = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('');

export function wallOf(w: Wall | undefined, url: (path: string) => string = (p) => p): string | undefined {
	if (w?.image?.trim()) {
		const dim = num(w.dim, 0, 90) ?? 0;
		return `linear-gradient(rgb(0 0 0 / ${dim}%) 0 0), ${picture(url(w.image.trim()))}`;
	}
	const [from, to] = [hex(w?.from), hex(w?.to)];
	return from || to ? `linear-gradient(120deg, ${from ?? to}, ${to ?? from})` : undefined;
}

/** Schriften, die jedes Gerät mitbringt. Von außen wird nichts geladen. */
export const FONTS: Record<string, string> = {
	system: 'system-ui, sans-serif',
	round: "ui-rounded, 'Arial Rounded MT Bold', 'Nunito', system-ui, sans-serif",
	serif: "Georgia, 'Times New Roman', serif",
	mono: 'ui-monospace, Consolas, monospace'
};
