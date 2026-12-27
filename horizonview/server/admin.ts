import type { IncomingMessage } from 'node:http';
import { createHash } from 'node:crypto';
import WebSocket from 'ws';

const INGRESS_PEER = '172.30.32.2';

interface HaUser {
	id?: string;
	username?: string | null;
	is_owner?: boolean;
	is_admin?: boolean;
	group_ids?: string[];
}

const isAdminUser = (u: HaUser | undefined) =>
	Boolean(u && (u.is_owner || u.is_admin || u.group_ids?.includes('system-admin')));

/** Ein Befehl an die WebSocket-API von Home Assistant */
function command<T>(url: string, token: string, type: string): Promise<T> {
	return new Promise((resolve, reject) => {
		// Interne Adresse im Add-on-Netz, dort ist das Zertifikat auf die Domain ausgestellt
		const ws = new WebSocket(url, { rejectUnauthorized: false });
		const timer = setTimeout(() => done(new Error('Zeitüberschreitung')), 8000);
		let finished = false;
		const done = (error?: Error, value?: T) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			ws.close();
			if (error) reject(error);
			else resolve(value as T);
		};
		ws.on('error', (error: Error) => done(error));
		ws.on('close', () => done(new Error('Verbindung beendet')));
		ws.on('message', (raw: unknown) => {
			const msg = JSON.parse(String(raw));
			if (msg.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
			else if (msg.type === 'auth_ok') ws.send(JSON.stringify({ id: 1, type }));
			else if (msg.type === 'auth_invalid') done(new Error('abgelehnt'));
			else if (msg.id === 1) done(msg.success ? undefined : new Error(msg.error?.message), msg.result);
		});
	});
}

/** Steht im Token selbst. So kostet ein Tablet, das lange aus war, keinen der wenigen Versuche bei HA. */
function expired(token: string): boolean {
	try {
		const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
		return typeof exp === 'number' && exp * 1000 < Date.now() - 60_000;
	} catch {
		return false;
	}
}

/** Wer fragt: Kennung in Home Assistant und ob Admin */
export interface Who {
	id: string;
	admin: boolean;
}

/**
 * Darf diese Anfrage etwas ändern? Zwei Wege:
 * 1. Über die HA-Seitenleiste (Ingress): der Supervisor nennt den Benutzer im Header.
 * 2. Direkter Port: der Browser schickt seine HA-Anmeldung mit, HA selbst bestätigt sie.
 */
export class AdminCheck {
	private hassWs?: string;
	private supervisorToken?: string;
	private users?: { at: number; list: HaUser[] };
	private tokens = new Map<string, { at: number } & Who>();
	private rejected: number[] = [];

	constructor(options: { hassUrl?: string; supervisorToken?: string }) {
		if (options.hassUrl)
			this.hassWs = `${options.hassUrl.replace(/^http/, 'ws').replace(/\/$/, '')}/api/websocket`;
		this.supervisorToken = options.supervisorToken;
	}

	async allowed(req: IncomingMessage): Promise<boolean> {
		return Boolean((await this.who(req))?.admin);
	}

	async who(req: IncomingMessage): Promise<Who | undefined> {
		const peer = req.socket.remoteAddress?.replace(/^::ffff:/, '');
		const id = String(req.headers['x-remote-user-id'] ?? '');
		// Die Header zählen nur, wenn sie wirklich vom Supervisor kommen
		if (this.supervisorToken && peer === INGRESS_PEER && id) {
			try {
				if (!this.users || Date.now() - this.users.at > 60_000)
					this.users = {
						at: Date.now(),
						list: await command<HaUser[]>(
							'ws://supervisor/core/websocket',
							this.supervisorToken,
							'config/auth/list'
						)
					};
				return { id, admin: isAdminUser(this.users.list.find((u) => u.id === id)) };
			} catch (error) {
				console.error('HorizonView: Admin-Prüfung fehlgeschlagen:', (error as Error).message);
				return { id, admin: false };
			}
		}
		const token = String(req.headers['x-hv-token'] ?? '');
		return token ? this.byToken(token) : undefined;
	}

	/** Darf diese Anfrage lesen? Über Ingress hat Home Assistant die Anmeldung schon geprüft, sonst reicht jeder angemeldete Benutzer. */
	async known(req: IncomingMessage): Promise<boolean> {
		if (this.supervisorToken && req.socket.remoteAddress?.replace(/^::ffff:/, '') === INGRESS_PEER) return true;
		const token = String(req.headers['x-hv-token'] ?? '');
		return token ? Boolean(await this.byToken(token)) : false;
	}

	/** Benutzer zu einer Anmeldung, `undefined`: HA hat sie nicht bestätigt */
	private async byToken(token: string): Promise<Who | undefined> {
		if (!this.hassWs || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return undefined;
		const key = createHash('sha256').update(token).digest('hex');
		const cached = this.tokens.get(key);
		if (cached && Date.now() - cached.at < 5 * 60_000) return cached;
		if (expired(token)) return undefined;
		// Falsche Anmeldungen zählt HA gegen die Adresse des Add-ons. Nach dreien ist deshalb Pause.
		this.rejected = this.rejected.filter((t) => Date.now() - t < 10 * 60_000);
		if (this.rejected.length >= 3) return undefined;
		try {
			const user = await command<HaUser>(this.hassWs, token, 'auth/current_user');
			const who = { id: user.id ?? '', admin: isAdminUser(user) };
			if (this.tokens.size > 200) this.tokens.clear();
			this.tokens.set(key, { at: Date.now(), ...who });
			return who;
		} catch (error) {
			if ((error as Error).message === 'abgelehnt') this.rejected.push(Date.now());
			console.error('HorizonView: Anmeldung nicht bestätigt:', (error as Error).message);
			return undefined;
		}
	}
}
