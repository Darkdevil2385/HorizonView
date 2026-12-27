/** Verbindung zu HorizonView: einmal mit Code verbinden, danach Zustand melden und Befehle annehmen */
import { randomBytes } from 'node:crypto';
import { agree, commitOf, isKioskId, newPair, seal, sealed } from './protocol.js';

const wait = (ms, signal) =>
	new Promise((done) => {
		const timer = setTimeout(done, ms);
		signal?.addEventListener('abort', () => (clearTimeout(timer), done()), { once: true });
	});
class Refused extends Error {
	constructor(status) {
		super(`Status ${status}`);
		this.status = status;
	}
}

export class Link {
	/** '': nicht verbunden, 'code': wartet auf die Eingabe, 'on', 'lost': gerade kein Kontakt, 'gone': dort entfernt, 'failed': geht hier nicht */
	status = '';
	code = '';
	#stop = new AbortController();
	#poll;
	#count = 0;
	#done = 0;
	#soon;
	/**
	 * @param {{ load(): { id?: string, key?: string }, save(link: object | undefined): void, base(): string, fetch: typeof fetch,
	 *   state(): Promise<object>, about: { name: string, version: string }, run(name: string, value: unknown): unknown, changed(): void, log(...parts: unknown[]): void, pace?: number }} host
	 */
	constructor(host) {
		this.host = host;
	}
	#set(status, code = '') {
		if (status === this.status && code === this.code) return;
		this.status = status;
		this.code = code;
		this.host.changed();
	}
	#url(path) {
		return new URL(`/hv/kiosk/${path}`, this.host.base()).href;
	}
	async #post(path, id, body, headers = {}, signal = AbortSignal.timeout(10_000)) {
		return this.host.fetch(this.#url(path), { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'x-kiosk': id, ...headers }, signal, cache: 'no-store' });
	}
	/** Mit Siegel hin, Siegel der Antwort prüfen */
	async #ask(path, { id, key }, value, signal) {
		const body = JSON.stringify(value);
		for (let tries = 0; ; tries++) {
			const count = (this.#count = Math.max(this.#count + 1, Date.now()));
			const res = await this.#post(path, id, body, { 'x-kiosk-count': String(count), 'x-kiosk-seal': seal(key, 'ask', id, count, body) }, signal);
			if (res.status === 409 && !tries) {
				// Unsere Uhr geht nach, z. B. nach einem Neustart ohne Netz
				const behind = Number((await res.json()).count);
				if (Number.isSafeInteger(behind)) this.#count = behind;
				continue;
			}
			if (res.status !== 200) throw new Refused(res.status);
			const data = Buffer.from(await res.arrayBuffer());
			if (!sealed(key, 'answer', id, count, data, res.headers.get('x-kiosk-seal'))) throw new Error('Antwort ohne gültiges Siegel');
			return data;
		}
	}

	start() {
		this.#stop.abort();
		this.#stop = new AbortController();
		const { id, key } = this.host.load() ?? {};
		if (isKioskId(id) && key) void this.#loop({ id, key }, this.#stop.signal);
		else this.#set('');
	}
	stop() {
		this.#stop.abort();
	}
	/** Etwas hat sich am Gerät geändert: gleich melden, mehrere Änderungen zusammen */
	tell() {
		clearTimeout(this.#soon);
		this.#soon = setTimeout(() => this.#poll?.abort(), 250);
	}

	async #loop(link, stop) {
		let fails = 0;
		while (!stop.aborted) {
			const poll = (this.#poll = new AbortController());
			const signal = AbortSignal.any([stop, poll.signal, AbortSignal.timeout(45_000)]);
			try {
				const state = await this.host.state();
				const { commands } = JSON.parse(String(await this.#ask('link', link, { state, version: this.host.about.version, done: this.#done }, signal)));
				fails = 0;
				this.#set('on');
				for (const c of commands ?? []) {
					if (!(c.id > this.#done)) continue;
					this.#done = c.id;
					try {
						await this.host.run(c.name, c.value);
					} catch (error) {
						this.host.log('Befehl', c.name, 'ging nicht:', error.message);
					}
				}
			} catch (error) {
				if (stop.aborted) return;
				if (poll.signal.aborted) continue;
				// Der geheime Schlüssel bleibt trotzdem: Eine Antwort ohne Siegel könnte von jedem kommen
				const gone = error instanceof Refused && error.status === 403;
				this.#set(gone ? 'gone' : 'lost');
				await wait((gone ? 60_000 : Math.min(30_000, 2000 * 2 ** Math.min(fails++, 4))) * (this.host.pace ?? 1), stop);
			}
		}
	}

	/** Verbinden starten: Schlüssel tauschen, Code zeigen, warten bis ihn ein Admin eingibt */
	async pair() {
		this.#stop.abort();
		const { signal } = (this.#stop = new AbortController());
		this.#set('wait');
		const old = this.host.load()?.id;
		const id = isKioskId(old) ? old : randomBytes(6).toString('hex');
		try {
			const mine = newPair();
			const first = await this.#post('pair', id, JSON.stringify({ id, commit: commitOf(mine.pub), ...this.host.about }));
			if (first.status !== 200) throw new Refused(first.status);
			const { pub } = await first.json();
			const { key, code } = agree(mine.privateKey, pub, id, mine.pub, pub);
			const second = await this.#post('pair', id, JSON.stringify({ id, pub: mine.pub }));
			if (second.status !== 200) throw new Refused(second.status);
			this.#set('code', code);
			for (const end = Date.now() + 10 * 60_000; Date.now() < end && !signal.aborted; ) {
				await wait(2000 * (this.host.pace ?? 1), signal);
				if (signal.aborted) return;
				try {
					await this.#ask('link', { id, key }, { hello: true }, AbortSignal.timeout(8000));
				} catch (error) {
					// 202: noch nicht eingegeben. 403: abgelaufen, abgelehnt oder zu oft falsch.
					if (error instanceof Refused && error.status === 403) break;
					continue;
				}
				if (signal.aborted) return;
				this.host.save({ id, key });
				this.host.log('Mit HorizonView verbunden');
				return this.start();
			}
			if (!signal.aborted) this.cancel();
		} catch (error) {
			if (signal.aborted) return;
			this.host.log('Verbinden ging nicht:', error.message);
			this.#set('failed');
		}
	}
	/** Abbrechen: Eine bestehende Verbindung gilt weiter */
	cancel() {
		this.start();
	}
	forget() {
		this.#stop.abort();
		this.host.save(undefined);
		this.#set('');
	}
	/** Paket mit einer neuen Fassung der App */
	download() {
		return this.#ask('app', this.host.load(), {}, AbortSignal.timeout(60_000));
	}
}
