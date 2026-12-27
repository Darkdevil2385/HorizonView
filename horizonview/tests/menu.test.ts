import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { menuFields } from '../src/editor/settings';
import { shareSettings, sharePage } from '../src/lib/layout/share';
import { dashboard, view } from '../src/lib/layout/tree';
import { applyMenu, isMenu, menuKey, menuPages, MENUS, menuShape, menuTree, moveEntry } from '../src/lib/menu/tree';
import type { Look, MenuGroup, View } from '../src/lib/types';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
const v = (id: string, under?: string, hidden?: boolean): View => ({ id, name: id.toUpperCase(), icon: 'mdi:home', rows: [], ...(under ? { under } : {}), ...(hidden ? { hidden } : {}) });
const g = (id: string): MenuGroup => ({ id, name: id, icon: 'mdi:folder' });
/** `start, haus(licht rollo)` */
const say = (views: View[], groups?: MenuGroup[], all = false) => menuTree(views, groups, all).map((e) => e.id + (e.children.length ? `(${e.children.map((c) => c.id).join(' ')})` : '')).join(' ');
const look = (l: Partial<Look> = {}) => ({ mode: 'auto', effects: 'full', ...l }) as Look;

it('ohne Unterpunkte bleibt das Menü, wie es war', () => {
	expect(say([v('a'), v('b'), v('c', undefined, true)])).toBe('a b');
	expect(menuShape(look())).toEqual({ place: 'left', tall: true, form: 'bar', names: 'under', mark: 'round', fold: false, size: 1 });
	expect(menuShape(look({ nav: 'top', navLabels: false }))).toMatchObject({ place: 'top', names: 'none', form: 'bar' });
	expect(MENUS.filter((m) => isMenu(look(), m)).map((m) => m.name)).toEqual(['Leiste']);
});
it('Seiten stehen unter Gruppen oder anderen Seiten', () => {
	const views = [v('start'), v('licht', 'haus'), v('energie'), v('rollo', 'haus'), v('strom', 'energie')];
	expect(say(views, [g('haus')])).toBe('start haus(licht rollo) energie(strom)');
	expect(menuPages(views, [g('haus')]).map((x) => x.id)).toEqual(['start', 'licht', 'rollo', 'energie', 'strom']);
	// Eine leere Gruppe zeigt nur der Editor
	expect(say([v('a')], [g('leer')])).toBe('a');
	expect(say([v('a')], [g('leer')], true)).toBe('a leer');
});
it('verliert keine Seite, auch wenn die Angaben nicht stimmen', () => {
	expect(say([v('a', 'weg'), v('b', 'b')])).toBe('a b');
	expect(say([v('a', 'b'), v('b', 'a')])).toBe('a b');
	expect(say([v('a'), v('b', 'a'), v('c', 'b')])).toBe('a(b) c');
	expect(say([v('a', undefined, true), v('b', 'a')])).toBe('b');
	expect(say([v('a', undefined, true), v('b', 'a')], [], true)).toBe('a(b)');
});
it('verschiebt Einträge samt Unterpunkten', () => {
	const groups = [g('haus')];
	const views = [v('start'), v('licht', 'haus'), v('rollo', 'haus'), v('energie')];
	const ids = (list: View[]) => list.map((x) => x.id).join(' ');
	expect(ids(moveEntry(views, groups, 'energie', -1))).toBe('start energie licht rollo');
	expect(ids(moveEntry(views, groups, 'haus', -1))).toBe('licht rollo start energie');
	expect(ids(moveEntry(views, groups, 'rollo', -1))).toBe('start rollo licht energie');
	// Am Ende der Gruppe ist Schluss
	expect(ids(moveEntry(views, groups, 'rollo', 1))).toBe('start licht rollo energie');
	expect(ids(moveEntry(views, groups, 'start', -1))).toBe('start licht rollo energie');
	expect(moveEntry(views, groups, 'haus', 1)).toHaveLength(4);
});
it('jede fertige Form lässt sich übernehmen und erkennen', () => {
	for (const m of MENUS) {
		const l = look({ navForm: 'pills', navLabels: false, navMark: 'text', navSize: 120, navExtra: ['clock'] });
		applyMenu(l, m);
		expect(MENUS.filter((x) => isMenu(l, x)).map((x) => x.name), m.name).toEqual([m.name]);
		// Was nicht zur Form gehört, bleibt
		expect([l.navSize, l.navExtra]).toEqual([120, ['clock']]);
	}
});
it('kann links, rechts, oben und unten dasselbe', () => {
	const places = ['left', 'right', 'top', 'bottom'] as const;
	for (const m of MENUS) {
		const shapes = places.map((nav) => {
			const l = look({ nav, navSub: 'fold' });
			applyMenu(l, m);
			// Der gewählte Platz bleibt
			expect(l.nav).toBe(nav);
			expect(isMenu(l, m)).toBe(true);
			const { place, tall, ...rest } = menuShape(l);
			expect([place, tall]).toEqual([nav, nav === 'left' || nav === 'right']);
			return rest;
		});
		for (const s of shapes) expect(s, m.name).toEqual(shapes[0]);
	}
	// Keine Einstellung verschwindet an einem Platz
	for (const f of menuFields) for (const form of [undefined, 'edge', 'pills', 'open', 'button']) expect(new Set(places.map((nav) => f.when?.({ nav, navForm: form }) ?? true)).size, `${f.key} ${form}`).toBe(1);
});
it('klappt Unterpunkte je nach Form aus oder zeigt ein Fenster', () => {
	expect(menuShape(look({ navNames: 'beside' })).fold).toBe(true);
	expect(menuShape(look({ navNames: 'beside', navSub: 'fly' })).fold).toBe(false);
	expect(menuShape(look({ nav: 'top', navNames: 'beside' })).fold).toBe(false);
	expect(menuShape(look({ nav: 'top', navForm: 'open' }))).toMatchObject({ form: 'open', fold: true });
	expect(menuShape(look({ navSize: 900 })).size).toBe(1.5);
	expect(menuKey(look())).not.toBe(menuKey(look({ navForm: 'button' })));
});
it('Übertragen nimmt die Form mit, aber keine fremde Gruppe', () => {
	const [a, b] = [dashboard('a', 'A', [view('Licht', 'mdi:lamp')]), dashboard('b', 'B', [view('Licht', 'mdi:lamp')])];
	a.look.navForm = 'button';
	a.look.navOwn = [{ name: 'Licht', action: { type: 'view', view: a.views[0].id } as any }];
	shareSettings(a, b, ['look']);
	expect(b.look.navForm).toBe('button');
	expect((b.look.navOwn![0].action as any).view).toBe(b.views[0].id);
	a.views[0].under = 'haus';
	sharePage(a.views[0], a, b);
	expect(b.views[1].under).toBeUndefined();
	b.views[0].under = 'dort';
	sharePage(a.views[0], a, b, b.views[0].id);
	expect(b.views[0].under).toBe('dort');
});
it('legt Listen nie im selben Ausdruck an und füllt sie', () => {
	// `(x.list ??= []).push(y)` geht bei beobachteten Daten beim ersten Mal verloren
	const src = join(import.meta.dirname, '../src');
	const bad = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.(svelte|ts)$/.test(f) && /\([^()\n]*\?\?= *\[\]/.test(readFileSync(join(src, f), 'utf8')));
	expect(bad).toEqual([]);
});
