import { expect, it } from 'vitest';
import { shareCard, sharePage, shareSettings } from '../src/lib/layout/share';
import { cardsOf } from '../src/lib/layout/free';
import { column, dashboard, row, view } from '../src/lib/layout/tree';
import type { Card, Dashboard } from '../src/lib/types';

const fx = { show: 'image' as const, one: { image: { image: 'hv/images/a.webp' } } };
function make(id: string): Dashboard {
	const d = dashboard(id, id, [view('Start', 'mdi:home'), view('Licht', 'mdi:lamp')]);
	const card = (name: string, type: string, config = {}, more: Partial<Card> = {}): Card => ({ id: name, type, config, ...more });
	// Kopierte Dashboards haben dieselben Kennungen
	d.views[0].rows = [row([column([card('tv', 'media', { sources: [{ entity: `media_player.${id}` }], idle: 'rotate' }, { pos: { x: 1, y: 2, w: 3, h: 4 } }), card('b', 'buttons', { buttons: [] })])])];
	return d;
}
const at = (d: Dashboard, id: string) => d.views.flatMap(cardsOf).find((c) => c.id === id)!;

it('gleicht eine Karte an und lässt ihren Platz stehen', () => {
	const [web, wall] = [make('web'), make('wall')];
	const from: Card = { ...at(web, 'tv'), config: { sources: [{ entity: 'media_player.neu' }], idle: 'eye', fx, action: { type: 'view', view: web.views[1].id } }, style: { alpha: 5 }, pos: { x: 9, y: 9, w: 9, h: 9 } };
	shareCard(from, web, wall, [{ card: 'tv' }], 'all');
	const to = at(wall, 'tv');
	expect(to.config).toEqual({ ...from.config, action: { type: 'view', view: wall.views[1].id } });
	expect([to.pos, to.style]).toEqual([{ x: 1, y: 2, w: 3, h: 4 }, { alpha: 5 }]);
	expect(to.config.fx).not.toBe(from.config.fx);
	expect(from.config.action.view).toBe(web.views[1].id);
});
it('überträgt nur die Lichtpunkte, auch in den Bildschirmschoner', () => {
	const [web, wall] = [make('web'), make('wall')];
	const from: Card = { id: 'p', type: 'particles', config: { height: 300, fx } };
	shareCard(from, web, wall, [{ card: 'tv' }, { saver: true }], 'fx');
	expect(at(wall, 'tv').config).toEqual({ sources: [{ entity: 'media_player.wall' }], idle: 'eye', fx });
	expect(wall.panel).toEqual({ light: true, fx });
});
it('überträgt nur das Aussehen, auch bei gleicher Kennung', () => {
	const [web, wall] = [make('web'), make('wall')];
	const from: Card = { ...at(web, 'tv'), style: { color: '#112233' } };
	from.config.view = 'big';
	shareCard(from, web, wall, [{ card: 'tv' }], 'look', ['view']);
	expect(at(wall, 'tv')).toMatchObject({ style: { color: '#112233' }, config: { sources: [{ entity: 'media_player.wall' }], view: 'big' } });
});
it('legt eine neue Karte an', () => {
	const [web, wall] = [make('web'), make('wall')];
	shareCard(at(web, 'b'), web, wall, [{ page: wall.views[1].id }], 'all');
	expect(cardsOf(wall.views[1]).map((c) => c.type)).toEqual(['buttons']);
});
it('ersetzt eine Seite oder hängt sie an', () => {
	const [web, wall] = [make('web'), make('wall')];
	const start = wall.views[0].id;
	web.views[0].free = true;
	sharePage(web.views[0], web, wall, start);
	expect(wall.views.length).toBe(2);
	expect(wall.views[0]).toMatchObject({ id: start, name: 'Start', free: true });
	expect(cardsOf(wall.views[0]).map((c) => c.type)).toEqual(['media', 'buttons']);
	expect(cardsOf(wall.views[0])[0].id).not.toBe('tv');
	sharePage(web.views[0], web, wall);
	expect(wall.views.length).toBe(3);
	const ids = wall.views.flatMap((v) => [v.id, ...cardsOf(v).map((c) => c.id)]);
	expect(new Set(ids).size).toBe(ids.length);
});
it('überträgt Einstellungen, aber nichts, was zum Gerät gehört', () => {
	const [web, wall] = [make('web'), make('wall')];
	Object.assign(web.look, { accent: '#123456', scale: 80, effects: 'full', card: { alpha: 40 }, wall: { kind: 'color' } });
	Object.assign(wall.look, { nav: 'top', scale: 110, effects: 'low', screen: { w: 1, h: 2, fit: 'auto' } });
	web.panel = { home: 60, homeView: web.views[1].id, saver: 90, light: true, fx };
	wall.panel = { dim: 30, saver: 10, photos: 'own' };
	shareSettings(web, wall, ['look', 'card']);
	expect(wall.look).toEqual({ mode: 'auto', effects: 'low', scale: 110, screen: { w: 1, h: 2, fit: 'auto' }, accent: '#123456', card: { alpha: 40 } });
	shareSettings(web, wall, ['saver']);
	expect(wall.panel).toEqual({ dim: 30, saver: 90, light: true, fx });
	shareSettings(web, wall, ['panel']);
	expect(wall.panel).toEqual({ home: 60, homeView: wall.views[1].id, saver: 90, light: true, fx });
	web.hints = { batteryBelow: 20 };
	shareSettings(web, wall, ['look']);
	expect(wall.hints).toBeUndefined();
	shareSettings(web, wall, ['hints']);
	expect(wall.hints).toEqual({ batteryBelow: 20 });
	shareSettings(make('leer'), wall, ['panel', 'saver']);
	expect(wall.panel).toBeUndefined();
});
