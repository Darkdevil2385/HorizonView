import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as easy from '../src/editor/easy';
import { TOPICS } from '../src/editor/help';
import { reachable } from '../src/editor/reachable';
import { configOf, findSettings, guardFields, helloFields, ITEMS, lookFields, menuFields, ON_PAGE, pageOf, panelFields, panelOf, saverFields, screenFields } from '../src/editor/settings';
import type { Field } from '../src/cards/types';
import { app } from '../src/lib/app.svelte';
import { EASY_HINTS, hintFields } from '../src/lib/hints/fields';
import { headFields } from '../src/lib/head';
import { dashboard } from '../src/lib/layout/tree';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
const d = () => dashboard('a', 'A', []);
const places = (query: string, dash = d()) => findSettings(query, dash).map((h) => `${h.page.id}:${h.at}`);

it('findet Einstellungen nach Name, Hinweis, Auswahl und Umgangssprache', () => {
	expect(places('schrift')[0]).toBe('look:look.font');
	// Tippfehlerfrei auch ohne Umlaut
	expect(places('groesse')).toContain('screen:look.scale');
	expect(places('serifen')).toContain('look:look.font');
	expect(places('klingel')).toContain('wall:panel.popups');
	expect(places('backup')).toContain('more:file');
	expect(places('automation')).toContain('quick:flows');
	expect(places('gibtesnicht')).toEqual([]);
	expect(places('  ')).toEqual([]);
});
it('zeigt zuerst, was sich gleich einstellen lässt', () => {
	const hits = findSettings('dunkel', d());
	const later = hits.findIndex((h) => h.first);
	expect(hits.findIndex((h) => h.at === 'look.mode')).toBeLessThan(later);
	expect(hits.find((h) => h.at === 'look.darkFrom')?.first).toBe('Hell oder dunkel');
});
it('führt bei versteckten Feldern zu dem, von dem sie abhängen', () => {
	expect(reachable(lookFields, { mode: 'auto' }, 'darkTo')?.key).toBe('mode');
	expect(reachable(lookFields, { mode: 'time' }, 'darkTo')?.key).toBe('darkTo');
	expect(reachable(saverFields, {}, 'photoFit')?.key).toBe('saver');
	expect(reachable(lookFields, {}, 'weg')).toBeUndefined();
	// Jedes Feld führt auch bei einem leeren Dashboard irgendwohin
	for (const [page, group, fields] of ON_PAGE) for (const f of fields) expect(reachable(fields, configOf(d(), group), f.key), `${page} ${f.key}`).toBeTruthy();
});
it('findet Tippschutz und PIN, auch solange beides aus ist', () => {
	for (const word of ['tippschutz', 'pin', 'sperren', 'kindersicherung', 'garage nachfragen']) expect(places(word).some((x) => x.startsWith('guard:')), word).toBe(true);
	expect(findSettings('PIN verlangen', d())[0].first).toBe('Tippschutz einschalten');
});
it('findet das Menü und seine Unterpunkte', () => {
	expect(places('unterpunkte')).toContain('head:groups');
	expect(places('aufklappmenü')).toContain('head:groups');
	expect(places('burger').some((x) => x.startsWith('head:'))).toBe(true);
	expect(places('form des menüs')[0]).toBe('head:look.navPick');
});
it('öffnet die richtige Stelle und merkt sich den Rückweg', () => {
	const from = { kind: 'settings', query: 'schrift' } as const;
	expect(panelOf(findSettings('schrift', d())[0], from)).toEqual({ kind: 'settings', page: 'look', find: 'look.font', from });
	const flows = findSettings('Szenen und Abläufe', d()).find((h) => h.at === 'flows')!;
	expect(panelOf(flows, from)).toEqual({ kind: 'flows', from });
});
it('nennt nur, was es hier gibt', () => {
	app.list = [d()];
	expect(places('Wer sieht welches Dashboard')).not.toContain('dashboards:users');
	app.list = [d(), dashboard('b', 'B', [])];
	expect(places('Wer sieht welches Dashboard')).toContain('dashboards:users');
	app.list = [];
});
it('„Einfach“ und die Hilfe zeigen nur auf vorhandene Stellen', () => {
	const pairs: [string[], Field[]][] = [[easy.EASY_LOOK, lookFields], [easy.EASY_SCREEN, screenFields], [easy.EASY_HEAD, headFields], [easy.EASY_HELLO, helloFields], [easy.EASY_MENU, menuFields], [easy.EASY_GUARD, guardFields], [easy.EASY_PANEL, panelFields], [easy.EASY_SAVER, saverFields], [EASY_HINTS, hintFields]];
	for (const [keys, fields] of pairs) expect(keys.filter((k) => !fields.some((f) => f.key === k))).toEqual([]);
	const known = [...ITEMS.map((x) => `${x.page}:${x.at}`), ...ON_PAGE.flatMap(([page, group, fields]) => fields.map((f) => `${page}:${group}.${f.key}`))];
	for (const x of TOPICS.filter((y) => y.page)) {
		expect(x.page === 'missing' || pageOf(x.page!).id === x.page, x.id).toBe(true);
		if (x.find) expect(known, x.id).toContain(`${x.page}:${x.find}`);
	}
});
it('Antippen beim Bearbeiten führt zu Stellen, die es gibt', () => {
	const known = [...ITEMS.map((x) => `${x.page}:${x.at}`), ...ON_PAGE.flatMap(([page, group, fields]) => [`${page}:${group}`, ...fields.map((f) => `${page}:${group}.${f.key}`)])];
	const code = ['shell/Header.svelte', 'shell/Chips.svelte', 'shell/Navigation.svelte', 'shell/Board.svelte', 'editor/Views.svelte', 'lib/app.svelte.ts'].map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
	const targets = [...[...code.matchAll(/tune\('(\w+)', '([\w.]+)'\)/g)].map((m) => `${m[1]}:${m[2]}`), ...[...code.matchAll(/act\('([\w.]+)'/g)].map((m) => `head:${m[1]}`)];
	expect(targets.length).toBeGreaterThan(10);
	expect(targets.filter((x) => !known.includes(x))).toEqual([]);
});
it('freie Fläche: erst schließen, was offen ist, dann der Hintergrund', () => {
	app.editing = false;
	app.panel = undefined;
	app.tuneWall();
	expect(app.panel).toBeUndefined();
	app.editing = true;
	app.panel = { kind: 'card', id: 'x' };
	app.tuneWall();
	expect(app.panel).toBeUndefined();
	app.tuneWall();
	expect(app.panel).toEqual({ kind: 'settings', page: 'look', find: 'wall' });
	app.editing = false;
	app.panel = undefined;
});
