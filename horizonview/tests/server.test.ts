import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api } from '../server/api';
import { OutsideWeather } from '../server/outside';
import { Charger } from '../server/charge';
import { SharedState } from '../server/shared';
import { Store } from '../server/store';
import { dashboard, view } from '../src/lib/layout/tree';

let server: Server;
let base = '';
let admin = true;
let known = true;
let user = 'chefin';
const dir = mkdtempSync(join(tmpdir(), 'hv-test-'));
const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = { 'x-hv': '1' }) =>
	fetch(`${base}/hv/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });

beforeAll(async () => {
	writeFileSync(join(dir, 'dashboard-web.yaml'), 'views: []');
	writeFileSync(join(dir, 'geheim.json'), '{}');
	mkdirSync(join(dir, 'sprachen'), { recursive: true });
	writeFileSync(join(dir, 'sprachen/nl.json'), JSON.stringify({ code: 'nl', name: 'Nederlands', texts: { Heute: 'Vandaag', Morgen: 'Morgen' } }));
	writeFileSync(join(dir, 'sprachen/kaputt.json'), '{');
	const store = new Store(join(dir, 'data'));
	const options = { store, shared: new SharedState(store), outside: new OutsideWeather(), charger: new Charger(store), admin: { allowed: async () => admin, known: async () => known, who: async () => ({ id: user, admin }) } as any, version: '0', core: { url: '' }, hassInternal: '', shareDir: dir, mediaDir: join(dir, 'built'), languagesDir: join(dir, 'sprachen'), mdiFile: join(import.meta.dirname, '../node_modules/@iconify-json/mdi/icons.json') };
	server = createServer(async (req, res) => void ((await api(options, req, res)) || res.writeHead(404).end()));
	await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
	base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterAll(() => {
	server.close();
	rmSync(dir, { recursive: true, force: true });
});

describe('Server', () => {
	it('zeigt Hintergrundbilder aus allen Ordnern und nimmt eigene an', async () => {
		for (const [folder, names] of [['built', ['background.webp', 'aktion.webp']], ['media', ['background.png', 'kino.jpg', 'notiz.txt']]] as const) {
			mkdirSync(join(dir, folder), { recursive: true });
			for (const n of names) writeFileSync(join(dir, folder, n), folder);
		}
		const names = async () => ((await (await call('GET', 'media')).json()) as { name: string }[]).map((f) => f.name);
		expect(await names()).toEqual(['aktion.webp', 'background.webp', 'kino.jpg']);
		expect(await (await call('GET', 'media/kino.jpg')).text()).toBe('media');
		const put = (name: string, data: Uint8Array<ArrayBuffer>, headers: Record<string, string> = { 'x-hv': '1' }) => fetch(`${base}/hv/media/${name}`, { method: 'PUT', headers, body: data });
		const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
		expect((await put('Urlaub%202026.jpg', png)).status).toBe(200);
		expect(await names()).toContain('Urlaub 2026.png');
		expect((await put('x.png', new Uint8Array([1, 2, 3, 4]))).status).toBe(400);
		expect((await put('x.png', png, {})).status).toBe(403);
		for (const bad of ['..%2Fgeheim.json', 'geheim.json', '..%2Fdashboard-web.yaml', '..%5C..%5Cx.png']) expect((await call('GET', `media/${bad}`)).status).toBe(404);
		admin = false;
		expect((await call('DELETE', 'media/Urlaub%202026.png')).status).toBe(403);
		admin = true;
		await call('DELETE', 'media/Urlaub%202026.png');
		await call('DELETE', 'media/kino.jpg');
		expect(await names()).toEqual(['aktion.webp', 'background.webp', 'kino.jpg']);
	});
	it('Bilder für Karten: eigener Ordner, Adresse nicht zu erraten', async () => {
		const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
		const put = async () => (await (await fetch(`${base}/hv/images/Auto.jpg`, { method: 'PUT', headers: { 'x-hv': '1' }, body: png })).json()).name as string;
		const [a, b] = [await put(), await put()];
		expect(a).toMatch(/^Auto-[0-9a-f]{12}\.png$/);
		expect(a).not.toBe(b);
		const list = async (what: string) => ((await (await call('GET', what)).json()) as { name: string }[]).map((f) => f.name);
		expect((await list('images')).sort()).toEqual([a, b].sort());
		// Im Bildwechsel des Mediaplayers haben sie nichts verloren
		expect(await list('media')).not.toContain(a);
		expect((await call('GET', `media/${a}`)).status).toBe(404);
		expect((await call('GET', `images/${a}`)).headers.get('content-type')).toBe('image/png');
		for (const bad of ['..%2F..%2Fgeheim.json', 'package.json', 'logo.png']) expect((await call('GET', `images/${bad}`)).status).toBe(404);
		admin = false;
		expect((await call('DELETE', `images/${a}`)).status).toBe(403);
		admin = true;
		known = false;
		expect((await call('GET', 'images')).status).toBe(401);
		known = true;
		for (const n of [a, b]) await call('DELETE', `images/${n}`);
		expect(await list('images')).toEqual([]);
	});
	const dash = dashboard('web', 'Web', [view('Start', 'mdi:home')]);

	it('speichert, zählt den Stand hoch und verhindert Überschreiben', async () => {
		const first = await (await call('PUT', 'dashboard/web', dash)).json();
		expect(first.rev).toBe(1);
		expect((await call('PUT', 'dashboard/web', first)).status).toBe(200);
		// zweites Gerät mit altem Stand
		expect((await call('PUT', 'dashboard/web', first)).status).toBe(409);
	});
	it('hebt frühere Stände auf', async () => {
		expect(await (await call('GET', 'dashboard/web/rev')).json()).toEqual({ rev: 2 });
		expect(await (await call('GET', 'dashboard/gibt-es-nicht/rev')).json()).toEqual({ rev: 0 });
		const versions = await (await call('GET', 'dashboard/web/versions')).json();
		expect(versions.length).toBeGreaterThan(0);
		expect((await (await call('GET', `dashboard/web/versions/${versions[0]}`)).json()).name).toBe('Web');
	});
	it('lässt nur Admins schreiben', async () => {
		admin = false;
		expect((await call('PUT', 'dashboard/web', dash)).status).toBe(403);
		expect((await call('DELETE', 'dashboard/web')).status).toBe(403);
		expect((await call('GET', 'import/dashboard-web.yaml')).status).toBe(403);
		admin = true;
	});
	it('gibt ohne Anmeldung nichts Persönliches heraus', async () => {
		await call('PUT', 'code/custom.js', { text: 'geheim()' });
		const open = await (await call('GET', 'boot')).json();
		expect([open.locked, open.dashboards.length]).toEqual([undefined, 1]);
		known = false;
		const closed = await (await call('GET', 'boot')).json();
		expect([closed.locked, closed.dashboards, closed.imports, closed.code]).toEqual([true, [], [], {}]);
		for (const path of ['dashboard/web/versions', 'dashboard/web/rev', 'media', 'artwork?title=x', 'maptiler/maps/streets-v2/style.json', 'code/custom.js', 'code/custom.js?v=falsch', 'code/custom.css']) expect([path, (await call('GET', path)).status]).toEqual([path, 401]);
		// So lädt die Seite eigenen Code nach der Anmeldung
		expect(await (await call('GET', `code/custom.js?v=${open.code.js}`)).text()).toBe('geheim()');
		expect((await call('GET', 'health')).status).toBe(200);
		known = true;
	});
	it('gibt jedem Benutzer sein Dashboard', async () => {
		await call('PUT', 'dashboard/wall', dashboard('wall', 'Wall', [view('Start', 'mdi:home')]));
		await call('PUT', 'settings', { users: { tablet: { dashboard: 'wall' }, gast: { dashboard: 'wall', free: true }, alt: { dashboard: 'weg' }, chefin: { dashboard: 'wall' } } });
		const see = async (id: string, isAdmin = false) => {
			[user, admin] = [id, isAdmin];
			const b = await (await call('GET', 'boot')).json();
			return [b.dashboards.map((d: { id: string }) => d.id).sort().join(), b.mine, Boolean(b.settings.users)];
		};
		expect(await see('tablet')).toEqual(['wall', 'wall', false]);
		expect(await see('gast')).toEqual(['wall,web', 'wall', false]);
		// Dashboard gelöscht oder nichts zugeordnet: selbst wählen
		expect(await see('alt')).toEqual(['wall,web', 'weg', false]);
		expect(await see('fremd')).toEqual(['wall,web', undefined, false]);
		expect(await see('constructor')).toEqual(['wall,web', undefined, false]);
		expect((await call('GET', 'dashboard/web/versions')).status).toBe(403);
		expect(await see('chefin', true)).toEqual(['wall,web', 'wall', true]);
		await call('PUT', 'settings', { users: {} });
		await call('DELETE', 'dashboard/wall');
	});
	it('merkt sich die Bildschirme der Geräte', async () => {
		const id = 'abcdefghijk1';
		const size = { user: 'Tablet', dashboard: 'Wall', w: 1920, h: 1080, mehr: 'x' };
		admin = false;
		expect((await call('PUT', `screens/${id}`, size)).status).toBe(200);
		expect((await call('PUT', `screens/${id}`, size, {})).status).toBe(403);
		expect((await call('PUT', `screens/${id}`, { ...size, w: 'viel' })).status).toBe(400);
		expect((await call('PUT', 'screens/..%2Fx', size)).status).toBe(400);
		expect((await call('GET', 'screens')).status).toBe(403);
		known = false;
		expect((await call('PUT', `screens/${id}`, size)).status).toBe(401);
		known = admin = true;
		await call('PUT', `screens/${id}`, { ...size, w: 1280, h: 800 });
		const list = await (await call('GET', 'screens')).json();
		expect(list).toEqual([{ id, user: 'Tablet', dashboard: 'Wall', w: 1280, h: 800, at: expect.any(Number) }]);
	});
	it('merkt sich Erledigtes für alle Geräte', async () => {
		admin = false;
		expect(await (await call('PUT', 'done', { id: 'door:binary_sensor.a', stamp: 'x1' })).json()).toEqual([{ id: 'door:binary_sensor.a', stamp: 'x1', at: expect.any(Number) }]);
		await call('PUT', 'done', { id: 'pause:climate.b', stamp: 'heat' });
		await call('PUT', 'done', { id: 'door:binary_sensor.a', stamp: 'x2' });
		const list = await (await call('GET', 'done')).json();
		expect(list.map((d: any) => [d.id, d.stamp])).toEqual([['door:binary_sensor.a', 'x2'], ['pause:climate.b', 'heat']]);
		expect((await (await call('PUT', 'done', { id: 'pause:climate.b', stamp: '' })).json()).length).toBe(1);
		for (const bad of [{ id: '../x', stamp: 'a' }, { id: 'door:a' }, { id: 'door:a', stamp: 'x'.repeat(81) }]) expect((await call('PUT', 'done', bad)).status).toBe(400);
		expect((await call('PUT', 'done', { id: 'door:a', stamp: 'x' }, {})).status).toBe(403);
		known = false;
		expect((await call('GET', 'done')).status).toBe(401);
		expect((await call('PUT', 'done', { id: 'door:a', stamp: 'x' })).status).toBe(401);
		known = admin = true;
	});
	it('verlangt den eigenen Header gegen fremde Webseiten', async () => {
		expect((await call('PUT', 'settings', {}, {})).status).toBe(403);
	});
	it('gibt nur YAML-Dateien aus dem Übernahme-Ordner heraus', async () => {
		expect((await call('GET', 'import/dashboard-web.yaml')).status).toBe(200);
		for (const name of ['geheim.json', '..%2Fx.yaml', '%2e%2e%5Cx.yaml']) expect((await call('GET', `import/${name}`)).status).toBeGreaterThanOrEqual(400);
	});
	it('weist unbrauchbare Dashboards ab', async () => {
		expect((await call('PUT', 'dashboard/web', { id: 'web' })).status).toBe(400);
		expect((await call('PUT', 'dashboard/..%2Fx', dash)).status).toBe(400);
		expect((await call('GET', 'media/%E0%A4%A')).status).toBe(400);
	});
	it('liefert Symbole und findet sie nach Namen', async () => {
		expect(Object.keys((await (await call('GET', 'icons/mdi.json?icons=home,gibtsnicht')).json()).icons)).toEqual(['home']);
		expect((await (await call('GET', 'find-icon/lamp')).json())[0]).toBe('lamp');
	});
	it('merkt sich eigene Übersetzungen neben den mitgelieferten', async () => {
		const list = async () => (await (await call('GET', 'boot')).json()).languages;
		const get = async (code: string) => (await call('GET', `language/${code}`)).json();
		expect(await list()).toEqual([{ code: 'nl', name: 'Nederlands', own: 0, built: true }]);
		expect((await call('PUT', 'language/nl', { name: 'Nederlands', texts: { Heute: 'Vandaag!' } })).status).toBe(200);
		expect((await call('PUT', 'language/fr', { name: 'Français', texts: { Heute: 'Aujourd’hui', Morgen: 'Demain' } })).status).toBe(200);
		expect(await get('nl')).toMatchObject({ texts: { Heute: 'Vandaag' }, own: { Heute: 'Vandaag!' } });
		// Leer nimmt nur diesen einen Text zurück
		await call('PUT', 'language/fr', { name: 'Français', texts: { Morgen: '' } });
		expect((await get('fr')).own).toEqual({ Heute: 'Aujourd’hui' });
		expect((await list()).map((l: { code: string; own: number }) => [l.code, l.own])).toEqual([['nl', 1], ['fr', 1]]);
		for (const bad of ['de', 'en', '..%2Fsettings', 'FR']) expect((await call('PUT', `language/${bad}`, { texts: { a: 'b' } })).status, bad).toBe(400);
		expect((await call('GET', 'language/it')).status).toBe(404);
		expect((await call('GET', 'language/..%2Fsettings')).status).toBe(404);
		admin = false;
		expect((await call('PUT', 'language/fr', { texts: { a: 'b' } })).status).toBe(403);
		expect((await call('DELETE', 'language/fr')).status).toBe(403);
		known = false;
		expect((await (await call('GET', 'boot')).json()).languages).toHaveLength(2);
		known = admin = true;
		await call('DELETE', 'language/fr');
		await call('DELETE', 'language/nl');
		expect((await get('nl')).own).toEqual({});
		expect(await list()).toHaveLength(1);
	});
});
