import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '../server/store';
import { byCategory, findPro, topList } from '../src/cards/adguard/pro';
import { active, isSolid, launchResult, turnsOff } from '../src/cards/buttons/logic';
import { eventData } from '../src/cards/calendar/events';
import { plans } from '../src/cards/covers/plans';
import { factsOf, findFacts, origin, wear } from '../src/cards/energy/facts';
import { climateNow } from '../src/cards/vehicle/profiles';
import { importLegacy } from '../src/lib/import/legacy';
import { lightButtons, renameApps } from '../src/lib/migrate';
import type { Card, Dashboard } from '../src/lib/types';

const OLD = { name: 'Jellyfin', app: 'com.github.damontecres.wholphin', image: '/local/streamlogos/Jellyfin.png', player: 'media_player.tv', script: 'script.start' };
const NEW = { name: 'Skyfin', app: 'io.github.darkdevil2385.skyfin.tv', image: '/local/streamlogos/Skyfin.svg', player: 'media_player.tv', script: 'script.start' };
const dash = (cards: Partial<Card>[]) => ({ id: 'web', name: 'Web', rev: 4, views: [{ id: 'v', name: 'V', icon: '', rows: [{ id: 'r', columns: [{ id: 'c', width: 1, cards }] }] }] }) as unknown as Dashboard;
const imported = (yaml: string) => importLegacy(`views:\n  - name: H\n    sections:\n      - name: ''\n        items:\n${yaml.replace(/^/gm, '          ')}`, 'x', 'X').dashboard.views[0].rows.flatMap((r) => r.columns).flatMap((c) => c.cards);

describe('Streaming-Knöpfe', () => {
	const player = (state: string, app_id?: string) => () => ({ state, attributes: { app_id } }) as any;
	it('leuchten nur, wenn die App auf einem eingeschalteten Gerät offen ist', () => {
		expect(active(NEW, player('on', NEW.app))).toBe(true);
		expect(active(NEW, player('off', NEW.app))).toBe(false);
		expect(active(NEW, player('unavailable', NEW.app))).toBe(false);
		expect(active(NEW, player('on'))).toBe(false);
		expect(active(NEW, player('on', 'org.jellyfin.androidtv'))).toBe(false);
		expect(active(NEW, () => undefined)).toBe(false);
	});
	it('erkennen dieselbe App unter der Kennung des Fernsehers', () => {
		expect(active({ app: 'de.telekom.magentatv.mobile', player: 'x' }, player('playing', 'de.telekom.magentatv.tv'))).toBe(true);
	});
	it('melden, wenn die App nicht aufgeht', () => {
		const at = (state: string, app_id?: string) => launchResult({ state, attributes: { app_id } }, NEW.app);
		expect([at('on', NEW.app), at('on', 'com.spocky.projengmenu'), at('off'), at('idle'), launchResult(undefined, NEW.app)]).toEqual(['', 'other', 'off', '', 'off']);
	});
	it('zum Ausschalten bleiben dunkel, außer man will es anders', () => {
		const get = (state: string) => () => ({ state, attributes: {} }) as any;
		const off = { entity: 'media_player.rx', action: { type: 'service', service: 'script.tv_aus' } };
		expect(active(off, get('on'))).toBe(false);
		expect(active({ ...off, lit: 'on' }, get('on'))).toBe(true);
		expect([active({ ...off, lit: 'off' }, get('off')), active({ ...off, lit: 'off' }, get('on')), active({ ...off, lit: 'off' }, () => undefined)]).toEqual([true, false, false]);
		expect(active({ entity: 'light.a', lit: 'never' }, get('on'))).toBe(false);
		expect(active({ entity: 'light.a' }, get('on'))).toBe(true);
		expect([turnsOff({ type: 'service', service: 'scene.turn_on', target: { entity_id: 'scene.mucke_aus' } }), turnsOff({ type: 'service', service: 'light.turn_off' }), turnsOff({ type: 'service', service: 'script.tv_ein' }), turnsOff({ type: 'service', service: 'script.haus' })]).toEqual([true, true, false, false]);
	});
	it('hängen TV und Kino an das passende Gerät', () => {
		const b = (service: string, more = {}) => ({ entity: 'media_player.rx_v685_main', action: { type: 'service', service }, ...more });
		const d = { cards: [b('script.tv_ein'), b('script.kino_an'), b('script.tv_aus'), b('script.tv_ein', { on: ['light.x'] })] };
		expect(lightButtons(d)).toBe(true);
		expect(d.cards.map((x: any) => x.on?.[0])).toEqual(['media_player.samsung_6_series_65', 'cover.shelly2pmg3_8cbfea9df158_cover_0', undefined, 'light.x']);
		expect(lightButtons(d)).toBe(false);
	});
	it('unterscheiden Logo und volles Bild', () => {
		expect(isSolid([1, 1, 1, 255, 1, 1, 1, 255])).toBe(true);
		expect(isSolid([1, 1, 1, 255, 1, 1, 1, 0])).toBe(false);
	});
});

describe('Umstellung gespeicherter Dashboards', () => {
	let dir = '';
	afterEach(() => rm(dir, { recursive: true, force: true }));
	it('trägt Skyfin ein, hebt den alten Stand auf und läuft nur einmal', async () => {
		dir = await mkdtemp(join(tmpdir(), 'hv-'));
		const store = new Store(dir);
		const types = [1, 2, 3, 4].map((n) => ({ name: String(n) }));
		await store.saveDashboard('web', dash([{ id: 'a', type: 'buttons', config: { buttons: [OLD, { name: 'Netflix', app: 'com.netflix.ninja' }] } }, { id: 'b', type: 'waste', config: { types } }, { id: 'w', type: 'waste', config: { types, columns: 1 } }]));
		await store.migrateOnce('x');
		const cards = (await store.dashboards())[0].views[0].rows[0].columns[0].cards;
		expect(cards[0].config.buttons).toEqual([NEW, { name: 'Netflix', app: 'com.netflix.ninja' }]);
		expect(cards.slice(1).map((c) => c.config.columns)).toEqual([2, 1]);
		const [version] = await store.versions('web');
		expect((await store.version('web', String(version))).views[0].rows[0].columns[0].cards[0].config.buttons[0]).toEqual(OLD);
		const now = (await store.dashboards())[0];
		await store.saveDashboard('web', { ...now, ...dash([{ id: 'a', type: 'buttons', config: { buttons: [OLD] } }]), rev: now.rev });
		await store.migrateOnce('x');
		expect((await store.dashboards())[0].views[0].rows[0].columns[0].cards[0].config.buttons).toEqual([OLD]);
		expect(JSON.parse(await readFile(join(dir, 'migrations.json'), 'utf8'))).toEqual(['x']);
	});
	it('trägt die neue Kennung von Skyfin ein, auch in gestapelten Karten', async () => {
		dir = await mkdtemp(join(tmpdir(), 'hv-'));
		const store = new Store(dir);
		const before = { ...NEW, app: 'io.github.darkdevil2385.skyfin.neu' };
		const cards = (b: object) => [{ id: 'a', type: 'buttons', config: { buttons: [b, { app: 'com.netflix.ninja' }] } }, { id: 's', type: 'stack', config: { cards: [{ id: 'i', type: 'buttons', config: { buttons: [b] } }] } }];
		await store.saveDashboard('web', dash(cards(before)));
		await store.migrateOnce('y', renameApps);
		expect((await store.dashboards())[0].views[0].rows[0].columns[0].cards).toEqual(cards(NEW));
		expect(await store.versions('web')).toHaveLength(1);
	});
	it('die Übernahme macht es gleich richtig', () => {
		const [c] = imported(`- type: action_button\n  name: Jellyfin\n  app_id: ${OLD.app}\n  image: ${OLD.image}\n  entity_id: media_player.tv\n  script_entity: script.start`);
		expect(c.config.buttons?.[0] ?? c.config).toMatchObject(NEW);
		expect(imported('- type: horizon_muell\n  entities: [calendar.a]\n  columns: 3')[0].config.columns).toBe(3);
	});
});

describe('Energie-Fenster', () => {
	const entry = (entity_id: string, platform: string, device_id: string) => [entity_id, { entity_id, platform, device_id }] as const;
	const registry = new Map([entry('sensor.x_power', 'enpal', 'a'), entry('sensor.x_battery_temperature', 'enpal', 'b'), entry('button.x_wallbox_modus_eco_aktivieren', 'enpal', 'c'), entry('sensor.fremd_battery_temperature', 'zha', 'd'), entry('sensor.t_strompreis', 'template', 'e'), entry('sensor.t_power', 'template', 'f')]);
	it('findet Werte derselben Integration, nicht die fremder Geräte', () => {
		expect(findFacts({ solar: 'sensor.x_power', home: 'sensor.t_power' }, registry)).toEqual([{ group: 'battery', name: 'Temperatur', entity: 'sensor.x_battery_temperature' }, { group: 'wallbox', name: 'Eco', entity: 'button.x_wallbox_modus_eco_aktivieren' }]);
	});
	it('eigene Angaben ersetzen die Suche', () => {
		expect(factsOf({ solar: 'sensor.x_power', gridToday: 'sensor.g', facts: [{ group: 'cost', entity: 'sensor.p', name: 'Strompreis' }] }, registry).map((f) => f.entity)).toEqual(['sensor.g', 'sensor.p']);
	});
	it('teilt den Verbrauch nach Herkunft auf', () => {
		expect(origin({ home: 1000, grid: 200, battery: -300 })).toEqual({ solar: 500, battery: 300, grid: 200 });
		expect(origin({ home: 500, grid: -900, battery: 400 })).toEqual({ solar: 500, battery: 0, grid: 0 });
		expect(origin({ home: 0 })).toBeUndefined();
		expect(wear(1880, 9.6, 10)).toEqual({ cycles: 196, health: 96 });
	});
	it('übernimmt Werte und Wallbox-Knöpfe aus dem alten Fenster', () => {
		const [c] = imported('- type: horizon_modern_flow\n  entities:\n    solar:\n      entity: sensor.s\n  stats:\n    entity_price: sensor.p\n    entity_wallbox_btn_eco: button.e\n    battery_capacity_nominal: 10');
		expect(c.config.facts).toEqual([{ group: 'wallbox', entity: 'button.e', name: 'Eco' }, { group: 'cost', entity: 'sensor.p', name: 'Strompreis' }]);
		expect(c.config.capacity).toBe(10);
	});
});

describe('Weitere Fenster', () => {
	it('AdGuard: erkennt Sensoren an ihren Attributen', () => {
		const e = (entity_id: string, attributes: any) => ({ entity_id, attributes, state: '' }) as any;
		const pro = findPro([e('sensor.adguard_a', { blocked_ids: [] }), e('sensor.adguard_b', { rules: '' }), e('sensor.fremd', { services: [] }), undefined]);
		expect([pro.blocked?.entity_id, pro.rules?.entity_id, pro.services]).toEqual(['sensor.adguard_a', 'sensor.adguard_b', undefined]);
		expect(byCategory([{ id: 'z', name: 'Z' }, { id: 'b', name: 'B', category: 'S' }, { id: 'a', name: 'A', category: 'S' }], 'Rest').map(([n, l]) => [n, l.length])).toEqual([['S', 2], ['Rest', 1]]);
		expect(topList([{ a: 1 }, { b: 5 }])).toEqual([['b', 5], ['a', 1]]);
	});
	it('Rollos: behält Zeiten von Rollos, die nicht auf der Karte stehen', () => {
		expect(plans({ close_time: '21:00', cover_schedules: { 'cover.x': { enabled: false, open_time: '06:30:00' } } }, ['cover.y'])).toEqual({ 'cover.x': { enabled: false, open_time: '06:30', close_time: '21:00' }, 'cover.y': { enabled: true, open_time: '07:00', close_time: '21:00' } });
	});
	it('Termine: ganztägig endet am Folgetag, spät geht über Mitternacht', () => {
		const base = { calendar: 'c', day: new Date(2026, 11, 31), summary: ' Silvester ', from: '20:00', to: '02:00', location: '' };
		expect(eventData({ ...base, allDay: true })).toEqual({ summary: 'Silvester', start_date: '2026-12-31', end_date: '2027-01-01' });
		expect(eventData({ ...base, allDay: false })).toEqual({ summary: 'Silvester', start_date_time: '2026-12-31 20:00:00', end_date_time: '2027-01-01 02:00:00' });
	});
	it('Auto: ohne Zustand läuft die Klimaanlage nicht', () => expect([climateNow(), climateNow('off'), climateNow('heating')]).toEqual([false, false, true]));
});
