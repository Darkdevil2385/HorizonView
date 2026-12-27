import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
// Die echte Gegenseite aus der Kiosk-App
// @ts-expect-error reines JavaScript ohne Typen
import { Link } from '../../horizonview-kiosk/src/link.js';
import { agree, commitOf, newPair, seal, sealed } from '../../horizonview-kiosk/src/protocol.js';
import { api } from '../server/api';
import { kioskDesk } from '../server/kiosk';
import { OutsideWeather } from '../server/outside';
import { SharedState } from '../server/shared';
import { Store } from '../server/store';
import type { Kiosks } from '../src/lib/kiosks';

let server: Server;
let base = '';
let admin = true;
const dir = mkdtempSync(join(tmpdir(), 'hv-kiosk-'));
const store = new Store(join(dir, 'data'));
const call = (method: string, path = '', body?: unknown, headers: Record<string, string> = { 'x-hv': '1' }) => fetch(`${base}/hv/kiosk${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
const list = async () => (await (await call('GET')).json()) as Kiosks;
const links: { stop(): void }[] = [];
/** Ein Wandgerät, das sich alles merkt */
function device(name = 'Flur') {
	const d = { saved: undefined as { id: string; key: string } | undefined, state: { on: true, volume: 40 } as Record<string, unknown>, ran: [] as [string, unknown][], link: undefined as any };
	d.link = new Link({ load: () => d.saved, save: (v: any) => (d.saved = v), base: () => `${base}/?dashboard=wall`, fetch, state: async () => d.state, about: { name, version: '0.3.0' }, run: (n: string, v: unknown) => d.ran.push([n, v]), changed: () => {}, log: () => {}, pace: 0.02 });
	links.push(d.link);
	return d;
}
async function joined(name?: string) {
	const d = device(name);
	void d.link.pair();
	await vi.waitFor(() => expect(d.link.status).toBe('code'));
	const id = (await list()).pending.at(-1)!.id;
	expect((await call('PUT', '/accept', { id, code: `${d.link.code.slice(0, 3)} ${d.link.code.slice(3)}` })).status).toBe(200);
	await vi.waitFor(() => expect(d.link.status).toBe('on'));
	return { ...d, d, id };
}
beforeAll(async () => {
	writeFileSync(join(dir, 'kiosk.json'), '{"version":"0.9.9"}');
	writeFileSync(join(dir, 'kiosk.tgz'), 'paket');
	kioskDesk(store, dir, 400);
	const options = { store, shared: new SharedState(store), outside: new OutsideWeather(), admin: { allowed: async () => admin, known: async () => true, who: async () => ({ id: 'x', admin }) }, version: '0', core: { url: '' }, hassInternal: '', shareDir: dir, mediaDir: dir, kioskDir: dir, mdiFile: '' };
	server = createServer(async (req, res) => void ((await api(options as any, req, res)) || res.writeHead(404).end()));
	await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
	base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterEach(async () => {
	admin = true;
	for (const l of links.splice(0)) l.stop();
	for (const k of await store.kiosks()) await call('DELETE', `/${k.id}`);
	for (const p of (await list()).pending) await call('DELETE', `/${p.id}`);
});
afterAll(() => {
	server.closeAllConnections();
	server.close();
	rmSync(dir, { recursive: true, force: true });
});

describe('Verfahren', () => {
	it('beide Seiten kommen auf denselben Schlüssel und Code, ein Dritter nicht', () => {
		const [a, b, c] = [newPair(), newPair(), newPair()];
		const one = agree(a.privateKey, b.pub, 'abcdef123456', a.pub, b.pub);
		expect(agree(b.privateKey, a.pub, 'abcdef123456', a.pub, b.pub)).toEqual(one);
		expect(one.code).toMatch(/^\d{6}$/);
		expect(agree(a.privateKey, c.pub, 'abcdef123456', a.pub, c.pub).key).not.toBe(one.key);
		const s = seal(one.key, 'ask', 'abcdef123456', 5, 'x');
		expect(sealed(one.key, 'ask', 'abcdef123456', 5, 'x', s)).toBe(true);
		for (const [way, count, body] of [['answer', 5, 'x'], ['ask', 6, 'x'], ['ask', 5, 'y']] as const) expect(sealed(one.key, way, 'abcdef123456', count, body, s)).toBe(false);
		expect(sealed(one.key, 'ask', 'abcdef123456', 5, 'x', undefined)).toBe(false);
	});
});

describe('Verbinden', () => {
	it('erst nach dem richtigen Code, der Schlüssel bleibt auf dem Server', async () => {
		const d = device();
		void d.link.pair();
		await vi.waitFor(() => expect(d.link.status).toBe('code'));
		const { pending, kiosks } = await list();
		expect(kiosks).toEqual([]);
		expect(pending).toMatchObject([{ name: 'Flur' }]);
		expect(JSON.stringify(pending)).not.toContain(d.link.code);
		const wrong = d.link.code === '000000' ? '000001' : '000000';
		expect((await call('PUT', '/accept', { id: pending[0].id, code: wrong })).status).toBe(403);
		expect(d.saved).toBeUndefined();
		expect((await call('PUT', '/accept', { id: pending[0].id, code: d.link.code })).status).toBe(200);
		await vi.waitFor(() => expect(d.link.status).toBe('on'));
		await vi.waitFor(async () => expect((await list()).kiosks).toMatchObject([{ name: 'Flur', version: '0.3.0', online: true, state: { volume: 40 } }]));
		expect(await (await call('GET')).text()).not.toContain(d.saved!.key);
	});
	it('klappt auch, wenn das Gerät genau bei der Eingabe nachfragt', async () => {
		for (let i = 0; i < 12; i++) {
			const [id, mine] = [`eeeeeeeeee${10 + i}`, newPair()];
			const post = (path: string, body: string, headers = {}) => fetch(`${base}/hv/kiosk/${path}`, { method: 'POST', body, headers: { 'x-kiosk': id, ...headers } });
			const { pub } = (await (await post('pair', JSON.stringify({ id, commit: commitOf(mine.pub) }))).json()) as any;
			await post('pair', JSON.stringify({ id, pub: mine.pub }));
			const { key, code } = agree(mine.privateKey, pub, id, mine.pub, pub);
			const body = '{"hello":true}';
			const now = Date.now();
			const accepted = call('PUT', '/accept', { id, code });
			const asked = Array.from({ length: 8 }, (_, n) => post('link', body, { 'x-kiosk-count': String(now + n), 'x-kiosk-seal': seal(key, 'ask', id, now + n, body) }).then((r) => r.status));
			expect((await accepted).status).toBe(200);
			for (const status of await Promise.all(asked)) expect([200, 202, 409]).toContain(status);
			await call('DELETE', `/${id}`);
		}
	});
	it('nach fünf falschen Codes ist Schluss', async () => {
		const d = device();
		void d.link.pair();
		await vi.waitFor(() => expect(d.link.status).toBe('code'));
		const { id } = (await list()).pending[0];
		const wrong = d.link.code === '000000' ? '000001' : '000000';
		for (let i = 0; i < 5; i++) expect((await call('PUT', '/accept', { id, code: wrong })).status).toBe(403);
		expect((await call('PUT', '/accept', { id, code: d.link.code })).status).toBe(404);
		await vi.waitFor(() => expect(d.link.status).toBe(''));
		expect(d.saved).toBeUndefined();
	});
	it('ein nachträglich getauschter Schlüssel fällt auf', async () => {
		const [mine, other] = [newPair(), newPair()];
		const id = 'aaaaaaaaaaaa';
		const post = (body: unknown) => call('POST', '/pair', body, { 'x-kiosk': id });
		expect((await post({ id, name: 'x', commit: commitOf(mine.pub) })).status).toBe(200);
		expect((await post({ id, pub: other.pub })).status).toBe(400);
		expect((await post({ id, pub: mine.pub })).status).toBe(200);
		expect((await post({ id, pub: mine.pub })).status).toBe(400);
	});
	it('nur Admins sehen und ändern etwas, ohne Kopfzeile geht nichts', async () => {
		const { id } = await joined();
		admin = false;
		for (const [method, path, body] of [['GET', ''], ['PUT', '/accept', {}], ['PUT', `/${id}`, { command: 'sleep' }], ['DELETE', `/${id}`]] as const) expect((await call(method, path, body)).status).toBe(403);
		admin = true;
		expect((await call('GET', '', undefined, {})).status).toBe(403);
		expect((await call('POST', '/pair', { id, commit: 'x'.repeat(43) }, {})).status).toBe(403);
	});
	it('es warten höchstens fünf Geräte', async () => {
		const codes = await Promise.all([...'bcdefg'].map((c) => call('POST', '/pair', { id: c.repeat(12), commit: 'x'.repeat(43) }, { 'x-kiosk': c.repeat(12) }).then((r) => r.status)));
		expect(codes.sort()).toEqual([200, 200, 200, 200, 200, 429]);
		for (const c of 'bcdefg') await call('DELETE', `/${c.repeat(12)}`);
	});
});

describe('Steuern', () => {
	it('Befehle kommen sofort und einmal an, der Stand kommt zurück', async () => {
		const { d, id } = await joined();
		expect((await call('PUT', `/${id}`, { command: 'volume', value: 20 })).status).toBe(200);
		await vi.waitFor(() => expect(d.ran).toEqual([['volume', 20]]));
		d.state = { on: false, volume: 20 };
		d.link.tell();
		await vi.waitFor(async () => expect((await list()).kiosks[0].state).toMatchObject({ on: false, volume: 20 }));
		await new Promise((r) => setTimeout(r, 900));
		expect(d.ran).toHaveLength(1);
		expect((await call('PUT', `/${id}`, { command: 'signOut' })).status).toBe(400);
		expect((await call('PUT', `/${id}`, { command: 'screen', value: 'x'.repeat(600) })).status).toBe(400);
		expect((await call('PUT', '/bbbbbbbbbbbb', { command: 'sleep' })).status).toBe(404);
	});
	it('alte Nachrichten lassen sich nicht wiederholen', async () => {
		const { d, id } = await joined();
		const body = '{"hello":true}';
		const count = Date.now() + 5000;
		const headers = { 'x-kiosk': id, 'x-kiosk-count': String(count), 'x-kiosk-seal': seal(d.saved!.key, 'ask', id, count, body) };
		const send = () => fetch(`${base}/hv/kiosk/link`, { method: 'POST', body, headers });
		expect((await send()).status).toBe(200);
		expect((await send()).status).toBe(409);
		// Das Gerät selbst zählt danach einfach weiter
		await call('PUT', `/${id}`, { command: 'wake' });
		await vi.waitFor(() => expect(d.ran).toEqual([['wake', undefined]]), 4000);
	});
	it('umbenennen, Update mit Siegel, entfernen', async () => {
		const { d, id } = await joined();
		await call('PUT', `/${id}`, { name: '  Küche\n' });
		expect((await list()).kiosks[0].name).toBe('Küche');
		expect((await list()).app).toBe('0.9.9');
		expect(String(await d.link.download())).toBe('paket');
		await call('DELETE', `/${id}`);
		await vi.waitFor(() => expect(d.link.status).toBe('gone'), 4000);
		expect((await list()).kiosks).toEqual([]);
	});
	it('neu verbunden behält das Gerät seinen Namen', async () => {
		const { d, id } = await joined();
		await call('PUT', `/${id}`, { name: 'Küche' });
		void d.link.pair();
		await vi.waitFor(() => expect(d.link.status).toBe('code'));
		await call('PUT', '/accept', { id, code: d.link.code });
		await vi.waitFor(() => expect(d.link.status).toBe('on'));
		expect((await list()).kiosks.map((k) => k.name)).toEqual(['Küche']);
	});
});

describe('Neues Gerät', () => {
	it('Einrichtungsbefehl nennt die eigene Adresse und nichts Fremdes', async () => {
		const text = await (await call('GET', '/setup', undefined, {})).text();
		expect(text).toContain(`get '${base}/hv/kiosk/app.tgz'`);
		expect(await (await call('GET', '/app.tgz', undefined, {})).text()).toBe('paket');
		const desk = kioskDesk(store, dir);
		for (const bad of ["x'; rm -rf ~ #", 'a b', '$(id)', undefined]) expect(() => desk.setup(bad, false)).toThrow();
		expect(String(desk.setup('ha.example', true).body)).toContain('https://ha.example/hv');
		// Der Server verlässt sich auf dieselben Schalter wie das Skript
		const script = readFileSync(join(import.meta.dirname, '../../horizonview-kiosk/installieren.sh'), 'utf8');
		for (const flag of ['--autostart)', '--adresse)', '--starten)', '--probe)']) expect(script).toContain(flag);
	});
});
