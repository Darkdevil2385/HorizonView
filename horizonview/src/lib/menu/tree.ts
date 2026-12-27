import type { Look, MenuGroup, View } from '$lib/types';

/** Ein Eintrag im Menü: eine Seite, mit oder ohne Unterseiten, oder eine Gruppe ohne eigene Seite */
export interface Entry {
	id: string;
	name: string;
	icon: string;
	view?: View;
	group?: MenuGroup;
	children: View[];
}

/** Die Seite, unter der diese steht. Es gibt nur eine Ebene, im Kreis geht es nicht. */
function parentOf(v: View, views: View[], groups: MenuGroup[]): string | undefined {
	if (!v.under || v.under === v.id) return;
	if (groups.some((g) => g.id === v.under)) return v.under;
	const up = views.find((x) => x.id === v.under);
	return up && !(up.under && up.under !== up.id && (groups.some((g) => g.id === up.under) || views.some((x) => x.id === up.under))) ? up.id : undefined;
}

/** `all`: auch ausgeblendete Seiten und leere Gruppen, zum Bearbeiten */
export function menuTree(views: View[], groups: MenuGroup[] = [], all = false): Entry[] {
	const shown = views.filter((v) => all || !v.hidden);
	const out: Entry[] = [];
	const ofGroup = (id: string) => {
		const have = out.find((e) => e.group?.id === id);
		if (have) return have;
		const group = groups.find((g) => g.id === id)!;
		out.push({ id, name: group.name, icon: group.icon, group, children: [] });
		return out.at(-1)!;
	};
	const later: [string, View][] = [];
	for (const v of shown) {
		// Ist die Seite darüber ausgeblendet, rückt diese eine Ebene hoch
		const up = parentOf(v, shown, groups);
		if (!up) out.push({ id: v.id, name: v.name, icon: v.icon, view: v, children: [] });
		else if (groups.some((g) => g.id === up)) ofGroup(up).children.push(v);
		else later.push([up, v]);
	}
	for (const [up, v] of later) out.find((e) => e.id === up)!.children.push(v);
	if (all) for (const g of groups) ofGroup(g.id);
	return out;
}
const pagesOf = (e: Entry): View[] => [...(e.view ? [e.view] : []), ...e.children];
/** Alle Seiten in der Reihenfolge, in der das Menü sie zeigt */
export const menuPages = (views: View[], groups?: MenuGroup[], all = false): View[] => menuTree(views, groups, all).flatMap(pagesOf);

/** Eintrag samt Unterseiten verschieben, eine Unterseite nur innerhalb ihrer Gruppe. Gibt die neue Reihenfolge zurück. */
export function moveEntry(views: View[], groups: MenuGroup[] | undefined, id: string, by: -1 | 1): View[] {
	const tree = menuTree(views, groups, true);
	const swap = <T>(list: T[], at: number) => {
		const to = at + by;
		if (at >= 0 && to >= 0 && to < list.length) [list[at], list[to]] = [list[to], list[at]];
	};
	swap(tree, tree.findIndex((e) => e.id === id));
	for (const e of tree) swap(e.children, e.children.findIndex((v) => v.id === id));
	return tree.flatMap(pagesOf);
}

/** Was fertige Formen festlegen. Platz, Größe, Ausrichtung und eigene Einträge bleiben. */
const SHAPE = ['navLabels', 'navForm', 'navNames', 'navMark'] as const;
type Shape = Pick<Look, (typeof SHAPE)[number]>;
/** Jede geht links, rechts, oben und unten */
export const MENUS: { name: string; look: Shape }[] = [
	{ name: 'Leiste', look: {} },
	{ name: 'Mit Text', look: { navNames: 'beside', navMark: 'fill' } },
	{ name: 'Klappt auf', look: { navForm: 'open', navMark: 'fill' } },
	{ name: 'Menüknopf', look: { navForm: 'button', navMark: 'fill' } },
	{ name: 'Am Rand', look: { navForm: 'edge', navMark: 'line' } },
	{ name: 'Einzelne Knöpfe', look: { navForm: 'pills', navLabels: false } },
	{ name: 'Reiter', look: { navForm: 'edge', navNames: 'beside', navMark: 'line' } },
	{ name: 'Dock', look: { navLabels: false } }
];
const same = (key: keyof Shape, a: unknown, b: unknown) => (key === 'navLabels' ? (a !== false) === (b !== false) : (a || undefined) === (b || undefined));
export const isMenu = (look: Look, menu: { look: Shape }) => SHAPE.every((k) => same(k, look[k], menu.look[k]));
export function applyMenu(look: Look, menu: { look: Shape }) {
	for (const k of SHAPE) delete look[k];
	Object.assign(look, menu.look);
}

export interface MenuShape {
	place: 'left' | 'right' | 'top' | 'bottom';
	/** an der Seite */
	tall: boolean;
	form: 'bar' | 'edge' | 'pills' | 'open' | 'button';
	names: 'under' | 'beside' | 'none';
	mark: 'round' | 'fill' | 'line' | 'text';
	/** Unterpunkte im Menü ausklappen statt daneben */
	fold: boolean;
	size: number;
}
/** Angaben zusammenfassen */
export function menuShape(look: Look | undefined): MenuShape {
	const place = look?.nav ?? 'left';
	const tall = place === 'left' || place === 'right';
	const form = look?.navForm ?? 'bar';
	const wide = form === 'button' || form === 'open';
	const names = form === 'button' ? 'beside' : form === 'open' || look?.navLabels === false ? 'none' : (look?.navNames ?? 'under');
	// Quer ist ein Fenster das Übliche, ausklappen geht auf Wunsch auch dort
	const fold = wide || (look?.navSub ? look.navSub === 'fold' : tall && names === 'beside');
	return { place, tall, form, names, mark: look?.navMark ?? 'round', fold, size: Math.min(150, Math.max(70, look?.navSize ?? 100)) / 100 };
}
/** Ändert sich, sobald das Menü anders viel Platz braucht */
export const menuKey = (look: Look | undefined): string => JSON.stringify([look?.nav, look?.navLabels, look?.navForm, look?.navNames, look?.navSize, look?.navPhone]);
