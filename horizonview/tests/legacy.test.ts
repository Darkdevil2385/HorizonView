import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importLegacy } from '../src/lib/import/legacy';
import type { Card, Dashboard } from '../src/lib/types';

const cards = (d: Dashboard): Card[] => d.views.flatMap((v) => v.rows).flatMap((r) => r.columns).flatMap((c) => c.cards);
const run = (items: string, extra = '') => importLegacy(`views:\n  - name: Home\n    sections:\n      - name: ''\n        items:\n${items.replace(/^/gm, '          ')}\n${extra}`, 'x', 'X');

describe('Übernahme aus dem alten Horizon', () => {
	it('lehnt fremde Dateien ab', () => {
		expect(() => importLegacy('foo: 1', 'x', 'X')).toThrow('keine Dashboard-Datei');
	});

	it('fasst Knöpfe hintereinander zu einem Raster zusammen', () => {
		const { dashboard } = run(`- type: action_button\n  name: Licht\n  entity: light.a\n- type: action_button\n  name: TV\n  tap_action:\n    action: call-service\n    service: script.tv_ein`);
		const [c, ...rest] = cards(dashboard);
		expect(rest).toHaveLength(0);
		expect(c.type).toBe('buttons');
		expect(c.config.buttons).toHaveLength(2);
		expect(c.config.buttons[1].action).toEqual({ type: 'service', service: 'script.tv_ein' });
	});

	it('findet umbenannte Seiten über ihre Bedeutung', () => {
		const { dashboard, notes } = run(`- type: action_button\n  name: Klima\n  tap_action:\n    action: navigate\n    navigation_path: /dashboard-home/ac`, '  - name: Klima\n    sections: []');
		expect(cards(dashboard)[0].config.buttons[0].action).toEqual({ type: 'view', view: dashboard.views[1].id });
		expect(notes).toEqual([]);
	});

	it('meldet Knöpfe ohne Ziel statt sie still zu verlieren', () => {
		expect(run(`- type: action_button\n  tap_action:\n    action: navigate\n    navigation_path: /x/keller`).notes[0]).toContain('/x/keller');
	});

	it('trennt Ziel und Daten einer Aktion', () => {
		const { dashboard } = run(`- type: action_button\n  tap_action:\n    action: call-service\n    service: script.turn_on\n    service_data:\n      entity_id: script.musik\n      variables:\n        genre: mix`);
		expect(cards(dashboard)[0].config.buttons[0].action).toEqual({ type: 'service', service: 'script.turn_on', target: { entity_id: 'script.musik' }, data: { variables: { genre: 'mix' } } });
	});

	it('hebt unbekannte Karten mit ihrer Einstellung auf', () => {
		const { dashboard, notes } = run(`- type: horizon_neu\n  title: Karte\n  zoom: 4`);
		expect(cards(dashboard)[0]).toMatchObject({ type: 'legacy', config: { kind: 'horizon_neu', original: { zoom: 4 } } });
		expect(notes[0]).toContain('Karte');
	});

	it('erkennt das Vorzeichen des Akkus', () => {
		const sign = (invert: boolean) => cards(run(`- type: horizon_energy\n  entities:\n    battery:\n      entity: sensor.akku\n      invert_state: ${invert}`).dashboard)[0].config.batterySign;
		expect([sign(true), sign(false)]).toEqual(['charge', 'discharge']);
	});
});

describe('Seltene Karten', () => {
	const one = (yaml: string) => cards(run(yaml).dashboard)[0];
	it('kennt To-do, Landkarte, Logbuch, Alarm und Anzeige', () => {
		expect(one('- type: horizon_todo\n  entity_id: todo.a')).toMatchObject({ type: 'todo', config: { entity: 'todo.a' } });
		expect(one('- type: horizon_map\n  entities: [person.a]\n  height: 14rem')).toMatchObject({ type: 'map', config: { entities: ['person.a'], height: 224 } });
		expect(one('- type: horizon_logbook\n  entities: [lock.a]')).toMatchObject({ type: 'logbook', config: { entities: ['lock.a'] } });
		expect(one('- type: horizon_alarm\n  entity_id: alarm_control_panel.a').type).toBe('alarm');
		expect(one('- type: horizon_gauge\n  entity_id: sensor.a').config).toEqual({ entity: 'sensor.a', min: 0, max: 100 });
	});
	it('behält eingebettete und eigene Karten', () => {
		expect(one('- type: horizon_lovelace\n  card:\n    type: gauge\n    entity: sensor.a').config.card).toEqual({ type: 'gauge', entity: 'sensor.a' });
		expect(one('- type: custom:meine\n  id: 3\n  farbe: rot')).toMatchObject({ type: 'custom', config: { kind: 'meine', farbe: 'rot' } });
	});
	it('macht aus Bedingungen Sichtbarkeit', () => {
		const c = one("- type: horizon_conditional\n  title: X\n  conditions:\n    - entity: light.a\n      state: 'on'\n  entities: [light.a]");
		expect(c.type).toBe('list');
		expect(c.frame).toEqual({ visible: [{ entity: 'light.a', is: 'on' }] });
	});
	it('übernimmt die Wandpanel-Automatik', () => {
		const { dashboard: d } = run('- type: horizon_todo', 'idle_dim_seconds: 180\npanel:\n  return_home_seconds: 60\n  return_home_view: Home\n  auto_theme: time\n  popups:\n    - entity: binary_sensor.k\n      camera: camera.t');
		expect(d.panel).toEqual({ home: 60, homeView: d.views[0].id, dim: 180, popups: [{ entity: 'binary_sensor.k', camera: 'camera.t' }] });
		expect(d.look).toMatchObject({ mode: 'time', darkFrom: '20:00', darkTo: '07:00' });
	});
});

describe('Weitere echte Dashboards', () => {
	for (const name of ['tablet', 'wall', 'demo', 'starter']) {
		const path = new URL(`../../horizon/data/dashboard-${name}.yaml`, import.meta.url);
		it.runIf(existsSync(path))(`${name}: ohne Platzhalter`, () => {
			const { dashboard } = importLegacy(readFileSync(path, 'utf8'), name, name);
			expect(cards(dashboard).length).toBeGreaterThan(0);
			expect(cards(dashboard).filter((c) => c.type === 'legacy').map((c) => c.config.kind)).toEqual([]);
		});
	}
});

const file = new URL('../../horizon/data/dashboard-web.yaml', import.meta.url);
describe.runIf(existsSync(file))('Echtes Dashboard', () => {
	const text = readFileSync(file, 'utf8');
	const { dashboard, notes } = importLegacy(text, 'web', 'Web');

	it('behält die Anordnung der Startseite', () => {
		expect(dashboard.views).toHaveLength(10);
		const rows = dashboard.views[0].rows.map((r) => r.columns.map((c) => [c.width, c.cards.map((x) => x.type)]));
		expect(rows).toEqual([
			[[1.3, ['weather']], [0.8, ['presence']], [1.3, ['calendar']]],
			[[1.35, ['media']], [1, ['buttons', 'buttons']]],
			[[2.4, ['buttons']], [1, ['adguard']], [1, ['waste']]]
		]);
	});
	it('übernimmt jede Karte ohne Platzhalter', () => {
		expect(cards(dashboard).filter((c) => c.type === 'legacy')).toEqual([]);
	});
	it('verliert keine Entität, die etwas schaltet', () => {
		const now = JSON.stringify(dashboard);
		const wanted = [...new Set(text.match(/\b(light|switch|cover|climate|lock|vacuum|script|scene|media_player|camera|button|select)\.[a-z0-9_]+/g))].filter((e) => !/^(script|scene)\.turn_on$/.test(e));
		const missing = wanted.filter((e) => !now.includes(`"${e}"`));
		// Gerätedetails, die HorizonView nicht zeigt
		expect(missing.sort()).toEqual(['select.waschmaschine_aktives_programm']);
	});
	it('übernimmt alles ohne Hinweis', () => {
		expect(notes).toEqual([]);
	});
	it('kennt Wallbox, Geräte-Ansicht und Leuchteffekte', () => {
		const all = cards(dashboard);
		expect(all.find((c) => c.type === 'energy')!.config).toMatchObject({ view: 'tiles', solarToday: 'sensor.enpal_webgerat_inverter_energy_production_total_day', inverter: 'sensor.enpal_webgerat_inverter_power_total', wallbox: 'sensor.enpal_webgerat_wallbox_power_connector_1_charging' });
		expect(all.find((c) => c.type === 'waste')!.config.effect).toBe('run');
		expect(all.filter((c) => c.type === 'vehicle').map((c) => c.config.map)).toEqual([true, true]);
	});
});

it('benennt Tageswerte, die nicht schon im Energie-Bild stehen', () => {
	const old = (type: string) => run(`- type: ${type}\n  stats:\n    entity_solar_production: sensor.pv\n    entity_grid_export_today: sensor.export\n    entity_battery_charge_today: sensor.laden`);
	const names = (type: string) => old(type).dashboard.views[0].rows.flatMap((r) => r.columns).flatMap((c) => c.cards).find((c) => c.type === 'energy')!.config.extras.map((x: { name: string }) => x.name);
	expect(names('horizon_modern_flow')).toEqual(['Einspeisung heute', 'Akku geladen heute']);
});
