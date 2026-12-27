/** Wandgeräte: verbinden mit Code, Zustand empfangen, Befehle zustellen */
import type { IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { agree, commitOf, isKioskId, newPair, seal, sealed } from '../../horizonview-kiosk/src/protocol.js';
import { KIOSK_COMMANDS, type KioskCommand, type Kiosks, type KioskState } from '../src/lib/kiosks.ts';
import { HttpError, type SavedKiosk, type Store } from './store.ts';

const WAITING = 10 * 60_000;
/** So lange bleibt eine Anfrage des Geräts offen, bis es etwas Neues gibt */
export const HOLD = 25_000;
/** Ein „Aufwecken“ von gestern soll niemand mehr bekommen */
const FRESH = 60_000;
const MAX_TEXT = 8000;

interface Waiting {
	name: string;
	version: string;
	commit: string;
	pair: ReturnType<typeof newPair>;
	key?: string;
	code?: string;
	at: number;
	wrong: number;
}
interface Live {
	state: KioskState;
	seen: number;
	count: number;
	last: number;
	queue: { id: number; name: KioskCommand; value?: unknown; at: number }[];
	/** Weckt die offene Anfrage des Geräts */
	ring?: () => void;
}
const text = (value: unknown, max = 60) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
export interface Answer {
	status: number;
	body: string | Buffer;
	headers?: Record<string, string>;
}
const plain = (status: number, value: unknown): Answer => ({ status, body: JSON.stringify(value) });

class KioskDesk {
	private waiting = new Map<string, Waiting>();
	private live = new Map<string, Live>();
	private made?: Promise<{ version: string; file: Buffer } | undefined>;
	constructor(private store: Store, private folder: string, private hold: number) {}

	/** Die mitgelieferte App, einmal gelesen */
	private app() {
		this.made ??= Promise.all([readFile(`${this.folder}/kiosk.json`, 'utf8'), readFile(`${this.folder}/kiosk.tgz`)])
			.then(([about, file]) => ({ version: String(JSON.parse(about).version), file }))
			.catch(() => undefined);
		return this.made;
	}
	private of(id: string): Live {
		const live = this.live.get(id) ?? { state: {}, seen: 0, count: 0, last: 0, queue: [] };
		this.live.set(id, live);
		return live;
	}
	private open() {
		// Der zweite Schritt folgt sofort. Wer ihn schuldig bleibt, belegt keinen Platz.
		for (const [id, w] of this.waiting) if (Date.now() - w.at > (w.key ? WAITING : 15_000)) this.waiting.delete(id);
		return this.waiting;
	}

	// ---------- Gerät ----------
	/** Zwei Schritte: erst festlegen, dann den eigenen Schlüssel zeigen */
	pair(sent: Record<string, unknown>): Answer {
		const { id, commit, pub } = sent ?? {};
		if (!isKioskId(id)) throw new HttpError(400, 'Ungültige Angabe');
		const open = this.open();
		if (typeof commit === 'string') {
			if (commit.length !== 43) throw new HttpError(400, 'Ungültige Angabe');
			if (!open.has(id) && open.size >= 5) throw new HttpError(429, 'Zu viele Versuche. Bitte kurz warten.');
			const pair = newPair();
			open.set(id, { name: text(sent.name) || 'Wandgerät', version: text(sent.version, 20), commit, pair, at: Date.now(), wrong: 0 });
			return plain(200, { pub: pair.pub });
		}
		const w = open.get(id);
		if (!w || w.key || typeof pub !== 'string' || pub.length > 200 || commitOf(pub) !== w.commit) throw new HttpError(400, 'Ungültige Angabe');
		try {
			Object.assign(w, agree(w.pair.privateKey, pub, id, pub, w.pair.pub));
		} catch {
			throw new HttpError(400, 'Ungültige Angabe');
		}
		return plain(200, {});
	}

	/** Nur mit gültigem Siegel, und jede Nummer nur einmal */
	private async trusted(req: IncomingMessage, body: string) {
		const id = req.headers['x-kiosk'];
		const count = Number(req.headers['x-kiosk-count']);
		if (!isKioskId(id) || !Number.isSafeInteger(count) || count <= 0) throw new HttpError(400, 'Ungültige Angabe');
		const given = req.headers['x-kiosk-seal'];
		// Vor dem Lesen merken: Gibt gerade jemand den Code ein, wechselt das Gerät sonst mittendrin die Liste
		const w = this.open().get(id);
		const saved = (await this.store.kiosks()).find((k) => k.id === id);
		if (!saved || !sealed(saved.key, 'ask', id, count, body, given)) {
			// Wartet noch auf den Code
			if (w?.key && sealed(w.key, 'ask', id, count, body, given)) return { wait: true as const };
			throw new HttpError(403, 'Nicht verbunden');
		}
		const live = this.of(id);
		if (count <= live.count) return { behind: live.count };
		live.count = count;
		return { saved, live, id, count };
	}
	private signed(saved: SavedKiosk, count: number, body: string | Buffer, type = 'application/json'): Answer {
		return { status: 200, body, headers: { 'Content-Type': type, 'x-kiosk-seal': seal(saved.key, 'answer', saved.id, count, body) } };
	}

	/** Das Gerät meldet seinen Stand und wartet auf Befehle */
	async link(req: IncomingMessage, body: string, gone: Promise<void>): Promise<Answer> {
		if (body.length > MAX_TEXT) throw new HttpError(413, 'Zu groß');
		const who = await this.trusted(req, body);
		if ('wait' in who) return plain(202, {});
		if ('behind' in who) return plain(409, { count: who.behind });
		const { saved, live, count } = who;
		const sent = JSON.parse(body) as { state?: KioskState; version?: string; done?: number; hello?: boolean };
		// Frisch verbunden: Das Gerät will nur das Siegel sehen
		if (sent.hello) return this.signed(saved, count, '{}');
		live.state = sent.state && typeof sent.state === 'object' ? sent.state : {};
		live.seen = Date.now();
		const done = Number(sent.done) || 0;
		live.queue = live.queue.filter((c) => c.id > done);
		// Nach einem Neustart des Servers fängt die Zählung sonst unter dem an, was das Gerät schon kennt
		live.last = Math.max(live.last, done);
		const version = text(sent.version, 20);
		if (version && version !== saved.version) await this.store.changeKiosk(saved.id, { version });
		live.ring?.();
		const fresh = () => (live.queue = live.queue.filter((c) => Date.now() - c.at < FRESH));
		if (!fresh().length && count === live.count) {
			let timer: NodeJS.Timeout | undefined;
			await Promise.race([gone, new Promise<void>((ring) => ((live.ring = ring), (timer = setTimeout(ring, this.hold))))]);
			clearTimeout(timer);
		}
		live.seen = Date.now();
		return this.signed(saved, count, JSON.stringify({ commands: fresh().map(({ id, name, value }) => ({ id, name, value })) }));
	}
	/** Die App für ein Update, mit Siegel */
	async update(req: IncomingMessage, body: string): Promise<Answer> {
		const who = await this.trusted(req, body);
		if ('behind' in who) return plain(409, { count: who.behind });
		const app = await this.app();
		if ('wait' in who || !app) throw new HttpError(404, 'Nicht gefunden');
		return this.signed(who.saved, who.count, app.file, 'application/gzip');
	}
	async file(): Promise<Answer> {
		const app = await this.app();
		if (!app) throw new HttpError(404, 'Nicht gefunden');
		return { status: 200, body: app.file, headers: { 'Content-Type': 'application/gzip' } };
	}
	/** Ein Befehl im Terminal des neuen Geräts richtet alles ein */
	setup(host: string | undefined, secure: boolean): Answer {
		if (!host || !/^[\w.-]+(:\d{1,5})?$|^\[[\da-f:]+\](:\d{1,5})?$/i.test(host)) throw new HttpError(400, 'Ungültige Angabe');
		const base = `${secure ? 'https' : 'http'}://${host}`;
		const script = `#!/usr/bin/env bash
# Richtet die HorizonView-Kiosk-App für den angemeldeten Benutzer ein, ohne sudo.
set -euo pipefail
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
get() { if command -v curl >/dev/null; then curl -fsSL "$1"; else wget -qO- "$1"; fi; }
get '${base}/hv/kiosk/app.tgz' | tar -xz -C "$d"
bash "$d/installieren.sh" --autostart --adresse '${base}/' --starten </dev/null
`;
		return { status: 200, body: script, headers: { 'Content-Type': 'text/plain; charset=utf-8' } };
	}

	// ---------- Admin ----------
	async list(port?: number): Promise<Kiosks> {
		const saved = await this.store.kiosks();
		return {
			kiosks: saved.map(({ id, name, version }) => {
				const live = this.live.get(id);
				return { id, name, version, seen: live?.seen ?? 0, online: Date.now() - (live?.seen ?? 0) < this.hold + 15_000, state: live?.state ?? {} };
			}),
			pending: [...this.open()].filter(([, w]) => w.key).map(([id, w]) => ({ id, name: w.name, at: w.at })),
			app: (await this.app())?.version,
			port
		};
	}
	async accept(sent: Record<string, unknown>) {
		const code = String(sent?.code ?? '').replace(/\D/g, '');
		const id = String(sent?.id ?? '');
		const w = this.open().get(id);
		if (!w?.key) throw new HttpError(404, 'Das Gerät wartet nicht mehr. Starte das Verbinden dort noch einmal.');
		if (code !== w.code) {
			if (++w.wrong >= 5) this.waiting.delete(id);
			throw new HttpError(403, w.wrong >= 5 ? 'Zu oft falsch. Starte das Verbinden am Gerät noch einmal.' : 'Der Code stimmt nicht');
		}
		this.live.delete(id);
		await this.store.addKiosk({ id, name: w.name, key: w.key, version: w.version });
		this.waiting.delete(id);
	}
	async command(id: string, name: unknown, value: unknown) {
		if (!KIOSK_COMMANDS.includes(name as KioskCommand) || JSON.stringify(value ?? null).length > 500) throw new HttpError(400, 'Ungültige Angabe');
		if (!(await this.store.kiosks()).some((k) => k.id === id)) throw new HttpError(404, 'Nicht gefunden');
		const live = this.of(id);
		// Beim Ziehen eines Reglers zählt nur der letzte Stand
		live.queue = [...live.queue.filter((c) => c.name !== name), { id: (live.last = Math.max(live.last + 1, Date.now())), name: name as KioskCommand, value, at: Date.now() }];
		live.ring?.();
	}
	rename(id: string, name: unknown) {
		return this.store.changeKiosk(id, { name: text(name) || 'Wandgerät' });
	}
	async remove(id: string) {
		if (this.waiting.delete(id)) return;
		await this.store.removeKiosk(id);
		this.live.get(id)?.ring?.();
		this.live.delete(id);
	}
}
export type { KioskDesk };
const desks = new WeakMap<Store, KioskDesk>();
export function kioskDesk(store: Store, folder: string, hold = HOLD): KioskDesk {
	const desk = desks.get(store) ?? new KioskDesk(store, folder, hold);
	desks.set(store, desk);
	return desk;
}

/** Eigener Port des Add-ons, damit die Anleitung die richtige Adresse zeigt */
let asked: { at: number; port?: number } | undefined;
export async function ownPort(token = process.env.SUPERVISOR_TOKEN): Promise<number | undefined> {
	if (!token) return;
	if (asked && Date.now() - asked.at < 60_000) return asked.port;
	const info = await fetch('http://supervisor/addons/self/info', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) })
		.then((r) => r.json() as Promise<{ data?: { network?: Record<string, number | null> } }>)
		.catch(() => undefined);
	asked = { at: Date.now(), port: Object.values(info?.data?.network ?? {}).find((p) => typeof p === 'number') ?? undefined };
	return asked.port;
}
