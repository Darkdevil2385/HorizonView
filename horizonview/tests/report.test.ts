import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cardDef } from '../src/cards';
import type { Home } from '../src/cards/device';
import type { EntityEntry } from '../src/lib/ha/ha.svelte';
import { makeReport, replay, reportName, reportText, without, type ReportInput } from '../src/lib/report';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

type Row = Partial<EntityEntry> & { id: string; state?: string; a?: Record<string, unknown> };
function homeOf(rows: Row[], device: Record<string, unknown> = {}): Home {
	const map = new Map(rows.map((r) => [r.id, r]));
	return {
		ids: rows.map((r) => r.id),
		entry: (id) => map.has(id) ? { entity_id: id, device_id: 'd', platform: 'acme', ...map.get(id) } : undefined,
		state: (id) => map.has(id) ? ({ entity_id: id, state: map.get(id)!.state ?? '20', attributes: map.get(id)!.a ?? {}, last_changed: '', last_updated: '', context: {} }) as any : undefined,
		device: () => ({ id: 'd', name: 'Gerät', ...device })
	};
}
const SECRETS = { people: ['Anna Beispiel', 'anna_beispiel', 'Max'], places: ['Küche', 'Omas Haus', 'Garage'] };
const make = (home: Home, more: Partial<ReportInput> = {}) => makeReport({ home, device: 'd', ids: home.ids, card: 'appliance', secrets: SECRETS, app: '0.9.41', ...more });

describe('Nichts Privates in der Datei', () => {
	const home = homeOf(
		[
			{ id: 'sensor.annas_auto_akkustand', unique_id: 'WVWZZZ1KZAW123456_battery_level', translation_key: 'battery_level', original_name: 'Annas Auto Akkustand', state: '73.4', a: { friendly_name: 'Annas Auto Akkustand', unit_of_measurement: '%', device_class: 'battery' } },
			{ id: 'device_tracker.annas_auto', unique_id: 'WVWZZZ1KZAW123456_position', state: 'home', a: { latitude: 48.1371, longitude: 11.5754, friendly_name: 'Annas Auto', schmidt_strasse: 1 } },
			{ id: 'sensor.auto_adresse', unique_id: 'WVWZZZ1KZAW123456_address', state: 'Lindenweg 12, Musterstadt', original_name: 'Adresse' },
			{ id: 'sensor.auto_ip', unique_id: 'aa:bb:cc:dd:ee:ff-ip', state: '192.168.178.44', a: { ip: '192.168.178.44' } },
			{ id: 'sensor.auto_konto', unique_id: 'anna@example.org_account', state: 'anna@example.org' },
			{ id: 'select.auto_ziel', translation_key: 'active_map', state: 'lindenweg', a: { options: ['lindenweg', 'kinderzimmer'] } },
			{ id: 'select.auto_person', translation_key: 'fahrer', state: 'mustermann', a: { options: ['mustermann', 'anna'] } },
			{ id: 'sensor.auto_mustermann_ladezeit', platform: 'template', original_name: 'Mustermann Ladezeit', unique_id: 'mustermann_ladezeit', translation_key: 'mustermann', state: '2026-05-04T06:12:33+00:00' },
			{ id: 'lock.auto', state: 'unlocked' },
			{ id: 'binary_sensor.kueche_fenster', state: 'on', a: { device_class: 'window' } }
		],
		{ name: 'Annas Auto', name_by_user: 'Flitzer', manufacturer: 'Volkswagen', model: 'ID.3' }
	);
	const { report, names, unsure } = make(home, { card: 'vehicle', found: { battery: 'sensor.annas_auto_akkustand', name: 'Flitzer', image: '/local/anna.png', doors: ['binary_sensor.kueche_fenster', 'sensor.weg'] } });
	const text = reportText(report);
	it('Namen, Orte, Adressen, Nummern und Messwerte fehlen', () => {
		for (const secret of ['anna', 'beispiel', 'flitzer', 'lindenweg', 'musterstadt', 'mustermann', 'kinderzimmer', 'schmidt', 'example.org', '192.168', 'aa:bb', 'wvwzzz', '123456', '48.13', '11.57', '73.4', '06:12', '2026-05', 'kueche', 'latitude', 'unlocked', '"home"', 'local/']) expect(text.toLowerCase(), secret).not.toContain(secret);
	});
	it('das Nützliche bleibt', () => {
		expect(report).toMatchObject({ format: 'horizonview-device', card: 'vehicle', brand: 'Volkswagen', model: 'ID.3', found: { battery: 'sensor.g1_auto_akkustand', doors: ['binary_sensor.g10_fenster'] } });
		expect(report.entities[0]).toMatchObject({ key: 'battery_level', class: 'battery', unit: '%', state: 'number', platform: 'acme' });
		expect(report.entities[8].state).toBe('locked');
		expect(names.size).toBe(10);
	});
	it('Unbekanntes wird erst gefragt, bekannte Namen nie', () => {
		expect(unsure).toContain('mustermann');
		expect(unsure.join()).not.toMatch(/anna|kueche|flitzer/);
		const open = make(homeOf([{ id: 'sensor.x_flusenwert', original_name: 'Flusenwert' }]), { allow: new Set(['flusenwert']) });
		expect([open.unsure, open.report.entities[0].id]).toEqual([['flusenwert'], 'sensor.g1_flusenwert']);
		expect(reportText(make(home, { allow: new Set(['anna', 'kueche']) }).report).toLowerCase()).not.toMatch(/anna|kueche/);
	});
	it('ein Name, der auch ein Fachwort ist, zählt als Name, außer im festen Schlüssel', () => {
		const { report: r } = make(homeOf([{ id: 'sensor.max_temperature', translation_key: 'max_temperature' }, { id: 'sensor.b_max' }]));
		expect([r.entities[0].key, r.entities[1].id]).toEqual(['max_temperature', 'sensor.g2']);
	});
	it('Marke und Modell nur, wenn kein Name darin steckt', () => {
		const { report: r } = make(homeOf([{ id: 'sensor.a' }], { manufacturer: 'Anna Beispiel', model: '192.168.1.4' }));
		expect([r.brand, r.model]).toEqual([undefined, undefined]);
	});
	it('weggelassene Sensoren fehlen auch in den Verweisen', () => {
		const less = without(report, new Set(['sensor.g1_auto_akkustand', 'binary_sensor.g10_fenster']));
		expect([less.found, less.entities.length]).toEqual([{}, 8]);
	});
	it('Dateiname ohne Sonderzeichen', () => expect(reportName(report)).toBe('horizonview-vehicle-volkswagen.json'));
});

describe('Aus der Datei wird wieder ein Gerät', () => {
	const DEVICES: [card: string, device: Record<string, unknown>, rows: Row[]][] = [
		['appliance', { name: 'Lave-linge', manufacturer: 'Miele' }, [{ id: 'sensor.lave_linge', platform: 'miele', translation_key: 'status', state: 'in_use', a: { options: ['in_use', 'off'], device_class: 'enum' } }, { id: 'sensor.lave_linge_restant', platform: 'miele', translation_key: 'remaining_time', a: { unit_of_measurement: 'min' } }, { id: 'switch.lave_linge_marche', platform: 'miele', translation_key: 'power', state: 'on' }]],
		['vehicle', { name: 'Flitzer', manufacturer: 'Renault', model: 'Zoe' }, [{ id: 'sensor.flitzer_a', platform: 'renault', translation_key: 'battery_level', a: { device_class: 'battery', unit_of_measurement: '%' } }, { id: 'sensor.flitzer_b', platform: 'renault', translation_key: 'battery_autonomy', a: { device_class: 'distance', unit_of_measurement: 'km' } }, { id: 'sensor.flitzer_c', platform: 'renault', translation_key: 'mileage', a: { device_class: 'distance', unit_of_measurement: 'km' } }]],
		['adguard', { name: 'Pi-hole' }, [{ id: 'switch.pi_hole', platform: 'pi_hole', state: 'on' }, { id: 'sensor.pi_hole_x', platform: 'pi_hole', translation_key: 'dns_queries_today' }, { id: 'sensor.pi_hole_y', platform: 'pi_hole', translation_key: 'ads_blocked_today' }]]
	];
	it.each(DEVICES)('%s: die Karte findet in der Datei dasselbe wie am Gerät', (card, device, rows) => {
		const home = homeOf(rows, device);
		const pick = cardDef(card)!.pick!;
		const { report, names } = make(home, { card, found: pick.from('d', home.ids, home) });
		const again = replay(reportText(report));
		const config = pick.from(again.device, again.ids, again.home);
		expect(Object.keys(report.found!).length).toBeGreaterThan(1);
		expect(config).toMatchObject(report.found!);
		expect([...names.values()]).toEqual(again.ids);
	});
	it('andere Dateien werden abgelehnt', () => expect(() => replay('{}')).toThrow());
});

/**
 * Erhaltene Gerätedateien liegen in `tests/reports`. Jede wird hier von selbst geprüft.
 * `expect` trägt man von Hand nach: Feld der Karte und die Zeile, die sie dort finden soll.
 */
const files = readdirSync(new URL('./reports', import.meta.url)).filter((f) => f.endsWith('.json'));
describe('Erhaltene Gerätedateien', () => {
	it.each(files)('%s', (file) => {
		const text = readFileSync(new URL(`./reports/${file}`, import.meta.url), 'utf8');
		const { report, device, ids, home } = replay(text);
		const pick = cardDef(report.card)?.pick;
		const wanted = (JSON.parse(text).expect ?? {}) as Record<string, unknown>;
		expect(new Set(ids).size).toBe(ids.length);
		if (pick) expect(pick.from(device, ids, home)).toMatchObject(wanted);
		else expect(wanted).toEqual({});
	});
});
