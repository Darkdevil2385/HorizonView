import type { Design, Wall } from '$lib/design';
import { FONTS, KINDS } from '$lib/design';
import { t } from '$lib/i18n';
import type { Dashboard, Look } from '$lib/types';
import { allCards } from './tree';
import type { Template } from './transfer';
import { worldOf, WORLDS, type World } from './worlds';

/** Ganze Designs: Hell oder dunkel, Farben, Hintergrund und Schrift auf einmal. Als Datei lassen sie sich weitergeben. */
export type DesignLook = Pick<Look, 'mode' | 'world' | 'accent' | 'font' | 'dense' | 'wall' | 'card'>;
export interface Theme {
	name: string;
	look: Partial<DesignLook>;
}
/** Das Standarddesign und die Farbwelten. Hell oder dunkel bleibt, wie es eingestellt ist: Jedes kann beides. */
export const designsOf = (worlds: World[]): Theme[] => [{ name: 'HorizonView', look: {} }, ...worlds.map((w) => ({ name: w.name, look: { world: w.id } }))];
export const DESIGNS = designsOf(WORLDS);
export const DESIGN_KEYS: (keyof DesignLook)[] = ['mode', 'world', 'accent', 'font', 'dense', 'wall', 'card'];

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);
const tidy = <T extends object>(o: T): T | undefined => {
	const rest = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
	return Object.keys(rest).length ? (rest as T) : undefined;
};
/** Nur bekannte Angaben. Bilder und eigenes CSS bleiben draußen: Bilder gibt es nur bei dir, CSS aus fremder Hand wäre ein Risiko. */
export const cleanStyle = (d: Design | undefined): Design | undefined =>
	d && typeof d === 'object' ? tidy({ kind: KINDS.find(([id]) => id === d.kind)?.[0], color: hex(d.color), alpha: num(d.alpha, 0, 100), text: hex(d.text), accent: hex(d.accent), round: num(d.round, 0, 60), pad: num(d.pad, 0, 50), rim: hex(d.rim), rimWidth: num(d.rimWidth, 0, 10), size: num(d.size, 50, 200) }) : undefined;
export function cleanLook(l: Partial<DesignLook> | undefined): Partial<DesignLook> {
	const wall: Wall | undefined = l?.wall && tidy({ from: hex(l.wall.from), to: hex(l.wall.to) });
	return tidy<Partial<DesignLook>>({
		mode: ['auto', 'light', 'dark', 'time', 'system'].includes(l?.mode ?? '') ? l!.mode : undefined,
		world: worldOf(l?.world)?.id,
		accent: hex(l?.accent),
		font: l?.font && Object.hasOwn(FONTS, l.font) ? l.font : undefined,
		dense: l?.dense === true ? true : undefined,
		wall,
		card: cleanStyle(l?.card)
	}) ?? {};
}
/** `all`: auch Karten mit eigenem Aussehen bekommen das neue Design */
export function applyDesign(d: Dashboard, look: Partial<DesignLook>, all = false) {
	const target = d.look as unknown as Record<string, unknown>;
	for (const key of DESIGN_KEYS) {
		if (look[key] !== undefined) target[key] = copy(look[key]);
		else if (key !== 'mode') delete target[key];
	}
	if (all) for (const c of d.views.flatMap(allCards)) delete c.style;
}
/** Ist genau dieses Design gerade gewählt? */
export function isDesign(look: Look, theme: Theme): boolean {
	const sorted = (v: unknown): unknown => (v && typeof v === 'object' ? Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)) : (v ?? null));
	return DESIGN_KEYS.every((k) => (k === 'mode' ? !theme.look.mode || look.mode === theme.look.mode : JSON.stringify(sorted(look[k])) === JSON.stringify(sorted(theme.look[k]))));
}

export interface DesignFile {
	name: string;
	look: Partial<DesignLook>;
	templates: Template[];
}
export const designFile = (name: string, look: Look, templates: Template[] = []): string =>
	JSON.stringify({ type: 'horizonview-design', version: 1, name, look: cleanLook(look), templates: templates.map((x) => ({ name: x.name, style: cleanStyle(x.style) })).filter((x) => x.style) }, null, '\t');
/** Hat das Design etwas, das nicht mit in die Datei kommt? */
export const leavesOut = (look: Look, templates: Template[] = []) => Boolean((look.world && !worldOf(look.world)) || look.wall?.image || look.card?.image || look.card?.css || templates.some((x) => x.style.image || x.style.css));

export function readDesign(text: string): DesignFile {
	let raw: any;
	try {
		raw = JSON.parse(text);
	} catch {
		raw = undefined;
	}
	if (raw?.type !== 'horizonview-design' || typeof raw.look !== 'object') throw new Error(t('Die Datei ist kein HorizonView-Design.'));
	const templates = (Array.isArray(raw.templates) ? raw.templates : []).slice(0, 60).flatMap((x: any): Template[] => {
		const style = cleanStyle(x?.style);
		const name = String(x?.name ?? '').trim().slice(0, 40);
		return style && name ? [{ name, style }] : [];
	});
	return { name: String(raw.name || t('Design')).slice(0, 60), look: cleanLook(raw.look), templates };
}
