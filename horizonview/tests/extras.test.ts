import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { api } from '../server/api';
import { bestHit, bestLogo } from '../server/artwork';
import { keys, keySources } from '../server/keys';
import { proxyPath } from '../server/proxy';
import { OutsideWeather } from '../server/outside';
import { Charger } from '../server/charge';
import { SharedState } from '../server/shared';
import { Store } from '../server/store';
import { companions } from '../src/cards/cameras/logic';
import { glowOf, isVisible } from '../src/lib/frame';
import { matches } from '../src/lib/rules';

const states: Record<string, any> = { 'light.a': { entity_id: 'light.a', state: 'on', attributes: {} }, 'sensor.p': { entity_id: 'sensor.p', state: '0.25', attributes: {} } };
const get = (id?: string) => states[id ?? ''];

describe('Regeln und Leuchtrahmen', () => {
	it('prüft Zustand, Grenzen und Umkehrung', () => {
		expect(matches({ entity: 'light.a', is: 'off, ON' }, get)).toBe(true);
		expect(matches({ entity: 'light.a', is: 'on', not: true }, get)).toBe(false);
		expect(matches({ above: '0.2', below: 0.3 }, get, 'sensor.p')).toBe(true);
		expect(matches({ entity: 'sensor.weg', is: 'on', not: true }, get)).toBe(false);
	});
	it('zeigt Karten nur bei erfüllter Bedingung und passendem Gerät', () => {
		const c = (frame: any) => ({ id: 'x', type: 'text', config: {}, frame });
		expect(isVisible(c({ visible: [{ entity: 'light.a' }] }), get, false)).toBe(true);
		expect(isVisible(c({ visible: [{ entity: 'light.a' }, { entity: 'sensor.p', above: 1 }] }), get, false)).toBe(false);
		expect(isVisible(c({ screen: 'phone' }), get, false)).toBe(false);
		expect(isVisible(c(undefined), get, true)).toBe(true);
	});
	it('leuchtet mit der Farbe der zutreffenden Bedingung', () => {
		expect(glowOf({ glow: 'run', when: [{ entity: 'light.a', color: '#f00' }] }, get)).toEqual({ class: 'glow run', style: '--glow:#f00;--glow2:#f00' });
		expect(glowOf({ glow: 'run', when: [{ entity: 'light.a', is: 'off' }] }, get).class).toBe('');
	});
});

describe('Weitergabe an Home Assistant', () => {
	it.each([
		['/frontend_latest/app.1.js', '/frontend_latest/app.1.js'],
		['/hacsfiles/a/b.js?hacstag=1', '/hacsfiles/a/b.js?hacstag=1'],
		['/hv-ha/meins/karte.js', '/meins/karte.js'],
		['/hv-ha/api/states', undefined],
		['/hv-ha//api/states', undefined],
		['/hv-ha/x/../api/states', undefined],
		['/static/../auth/token', undefined],
		['/static/%2e%2e/api/states', undefined],
		['/static/..%2fapi/states', undefined],
		['/hv-ha/API/states', undefined],
		['/andere/seite', undefined]
	])('%s → %s', (from, to) => expect(proxyPath(from)).toBe(to));
});

it('findet Begleiter einer Protect-Kamera', () => {
	const entry = (entity_id: string, unique_id: string, platform = 'unifiprotect') => [entity_id, { entity_id, unique_id, platform, device_id: 'd' }] as const;
	const list = [entry('camera.a', 'AA_0'), entry('select.x', 'AA_recording_mode'), entry('binary_sensor.y', 'AA_smart_obj_person'), entry('binary_sensor.z', 'AA_motion')];
	expect(companions('camera.a', new Map(list))).toEqual({ recording: 'select.x', person: 'binary_sensor.y', motion: 'binary_sensor.z' });
	expect(companions('camera.a', new Map([entry('camera.a', '1', 'generic'), entry('binary_sensor.x', 'AA_smart_obj_person_x', 'generic')]))).toEqual({});
});

describe('Filmbilder', () => {
	it('nimmt den gleichnamigen Treffer, nicht den bekanntesten', () => {
		const hits = [{ id: 1, media_type: 'movie', title: 'Dunkirk', popularity: 900 }, { id: 2, media_type: 'tv', name: 'Dark', popularity: 50 }, { id: 3, media_type: 'person', name: 'Dark' }];
		expect(bestHit(hits, 'Dark')?.id).toBe(2);
		expect(bestHit(hits, 'Tagesschau')).toBeUndefined();
	});
	it('zieht das deutsche Logo vor und meidet SVG', () => {
		expect(bestLogo([{ file_path: '/en.png', iso_639_1: 'en' }, { file_path: '/de.svg', iso_639_1: 'de' }, { file_path: '/de.png', iso_639_1: 'de' }])).toBe('/de.png');
	});
});

describe('Schlüssel aus dem alten Horizon', () => {
	it('liest sie aus der alten configuration.yaml, eigene gehen vor, das Token bleibt draußen', async () => {
		const dir = mkdtempSync(join(tmpdir(), 'hv-keys-'));
		writeFileSync(join(dir, 'configuration.yaml'), 'token: geheim\naddons:\n  tmdb:\n    apikey: alt-tmdb\n    igdb_client_id: alt-id\n  maptiler:\n    apikey: alt-karte\n');
		const store = new Store(join(dir, 'daten'));
		await store.saveSecrets({ tmdb: 'eigener' });
		const found = await keys(store, dir);
		expect(found).toMatchObject({ tmdb: 'eigener', igdbId: 'alt-id', maptiler: 'alt-karte' });
		expect(JSON.stringify(found)).not.toContain('geheim');
		expect(await keySources(store, dir)).toEqual({ tmdb: 'own', igdbId: 'old', maptiler: 'old' });
		// Mitgelieferte gibt es nur, wenn sie als Datei neben dem Server liegen, und sie kommen zuletzt
		writeFileSync(join(dir, 'keys.json'), JSON.stringify({ tmdb: 'paket', fanart: 'paket-fan', igdbId: 'paket-id', fremd: 'x' }));
		expect(await keys(store, dir, dir)).toEqual({ tmdb: 'eigener', fanart: 'paket-fan', igdbId: 'alt-id', maptiler: 'alt-karte' });
		expect(await keySources(store, dir, dir)).toEqual({ tmdb: 'own', fanart: 'built-in', igdbId: 'old', maptiler: 'old' });
		writeFileSync(join(dir, 'keys.json'), 'kaputt');
		expect((await keySources(store, dir, dir)).fanart).toBeUndefined();
		rmSync(dir, { recursive: true, force: true });
	});
});

describe('Server: eigener Code und Schlüssel', () => {
	let server: Server;
	let base = '';
	const dir = mkdtempSync(join(tmpdir(), 'hv-extra-'));
	const call = (method: string, path: string, body?: unknown) => fetch(`${base}/hv/${path}`, { method, headers: { 'x-hv': '1' }, body: body === undefined ? undefined : JSON.stringify(body) });
	beforeAll(async () => {
		const store = new Store(dir);
		const options = { store, shared: new SharedState(store), outside: new OutsideWeather(), charger: new Charger(store), admin: { allowed: async () => true, known: async () => true, who: async () => ({ id: 'x', admin: true }) } as any, version: '0', core: { url: 'http://127.0.0.1:1', token: 'geheim' }, hassInternal: '', shareDir: dir, mediaDir: '', mdiFile: '' };
		server = createServer(async (req, res) => void ((await api(options, req, res)) || res.writeHead(404).end()));
		await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
		base = `http://127.0.0.1:${(server.address() as any).port}`;
	});
	afterAll(() => {
		server.close();
		rmSync(dir, { recursive: true, force: true });
	});
	afterEach(() => vi.restoreAllMocks());

	it('speichert Code und nennt seinen Stand', async () => {
		expect((await call('PUT', 'code/custom.css', { text: 'b{color:red}' })).status).toBe(200);
		const answer = await call('GET', 'code/custom.css');
		expect(answer.headers.get('content-type')).toContain('text/css');
		expect(await answer.text()).toBe('b{color:red}');
		expect((await (await call('GET', 'boot')).json()).code.css).toMatch(/^[0-9a-f]{12}$/);
		expect((await call('PUT', 'code/secrets.json', { text: 'x' })).status).toBe(404);
		expect((await call('GET', 'code/secrets.json')).status).toBe(404);
	});
	it('gibt den Schlüssel nie heraus', async () => {
		const key = 'abcdef0123456789abcdef';
		expect(await (await call('PUT', 'secrets', { tmdb: key })).text()).not.toContain(key);
		const boot = await (await call('GET', 'boot')).text();
		expect(boot).toContain('"tmdb":"own"');
		expect(boot).not.toContain(key);
		expect((await call('GET', 'secrets')).status).toBe(404);
		expect((await call('PUT', 'secrets', { tmdb: 'a b' })).status).toBe(400);
	});
	it('entfernt nur den genannten Schlüssel, und ohne ihn ist keiner da', async () => {
		await call('PUT', 'secrets', { maptiler: 'abcdef0123456789abcdef' });
		expect(await (await call('PUT', 'secrets', { tmdb: '' })).json()).toEqual({ maptiler: 'own' });
		expect((await call('GET', 'maptiler/../secrets.json')).status).toBe(404);
		expect((await call('GET', 'maptiler/geocoding/berlin.json')).status).toBe(400);
	});
	it('rührt fremde Automationen nicht an', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		expect((await call('DELETE', 'timers/rollo_auf')).status).toBe(400);
		expect((await call('PUT', 'timers', { timer: { entity_id: 'lock.tuer', mode: 'repeat', on: '10:00' } })).status).toBe(400);
	});
});
