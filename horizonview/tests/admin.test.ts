import { createServer, type IncomingMessage, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocketServer } from 'ws';
import { AdminCheck } from '../server/admin';

let server: Server;
let url = '';
let logins = 0;
const users: Record<string, object> = { 'a.chefin.x': { id: '1', is_admin: true }, 'a.gast.x': { id: '2', is_admin: false } };

beforeAll(async () => {
	server = createServer();
	new WebSocketServer({ server, path: '/api/websocket' }).on('connection', (ws) => {
		let user: object | undefined;
		ws.send('{"type":"auth_required"}');
		ws.on('message', (raw) => {
			const m = JSON.parse(String(raw));
			if (m.type !== 'auth') return ws.send(JSON.stringify({ id: m.id, type: 'result', success: true, result: user }));
			logins++;
			user = users[m.access_token];
			ws.send(user ? '{"type":"auth_ok"}' : '{"type":"auth_invalid"}');
		});
	});
	await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
	url = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterAll(() => void server.close());

const from = (remoteAddress: string, headers: Record<string, string>) => ({ headers, socket: { remoteAddress } }) as unknown as IncomingMessage;

describe('Wer darf ändern?', () => {
	it('fragt Home Assistant nach dem Benutzer', async () => {
		const check = new AdminCheck({ hassUrl: url });
		expect(await check.allowed(from('10.0.0.5', { 'x-hv-token': 'a.chefin.x' }))).toBe(true);
		expect(await check.allowed(from('10.0.0.5', { 'x-hv-token': 'a.gast.x' }))).toBe(false);
		expect(await check.allowed(from('10.0.0.5', {}))).toBe(false);
	});
	it('nennt die Kennung des Benutzers', async () => {
		expect(await new AdminCheck({ hassUrl: url }).who(from('10.0.0.5', { 'x-hv-token': 'a.gast.x' }))).toEqual(expect.objectContaining({ id: '2', admin: false }));
	});
	it('glaubt dem Ingress-Header nur vom Supervisor', async () => {
		const check = new AdminCheck({ hassUrl: url });
		expect(await check.allowed(from('10.0.0.5', { 'x-remote-user-id': '1' }))).toBe(false);
	});
	it('hört nach drei falschen Versuchen auf, HA zu fragen', async () => {
		const check = new AdminCheck({ hassUrl: url });
		logins = 0;
		for (let i = 0; i < 6; i++) expect(await check.allowed(from('10.0.0.5', { 'x-hv-token': `a.falsch${i}.x` }))).toBe(false);
		expect(logins).toBe(3);
	});
	it('fragt bei abgelaufener Anmeldung gar nicht erst nach', async () => {
		const check = new AdminCheck({ hassUrl: url });
		logins = 0;
		const old = Buffer.from(JSON.stringify({ exp: 1_700_000_000 })).toString('base64url');
		for (let i = 0; i < 5; i++) expect(await check.known(from('10.0.0.5', { 'x-hv-token': `a.${old}.x${i}` }))).toBe(false);
		expect(logins).toBe(0);
		expect(await check.known(from('10.0.0.5', { 'x-hv-token': 'a.gast.x' }))).toBe(true);
	});
	it('lesen darf jeder Angemeldete, sonst niemand', async () => {
		const check = new AdminCheck({ hassUrl: url, supervisorToken: 's' });
		expect(await check.known(from('10.0.0.5', { 'x-hv-token': 'a.gast.x' }))).toBe(true);
		expect(await check.known(from('10.0.0.5', { 'x-hv-token': 'a.fremd.x' }))).toBe(false);
		expect(await check.known(from('10.0.0.5', { 'x-remote-user-id': '1' }))).toBe(false);
		expect(await check.known(from('::ffff:172.30.32.2', {}))).toBe(true);
	});
	it('lässt ohne Verbindung zu HA niemanden schreiben', async () => {
		expect(await new AdminCheck({}).allowed(from('10.0.0.5', { 'x-hv-token': 'a.chefin.x' }))).toBe(false);
	});
});
