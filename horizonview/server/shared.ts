import { apply, isDone, RECEIVER, tidy, type Shared } from '../src/lib/shared/shared.ts';
import { HttpError, type Store } from './store.ts';

/** Schickt eine Nachricht über Home Assistant */
export type Tell = (service: string, text: string) => Promise<unknown>;

/** Gemeinsame Timer und Zettel. Der Stand liegt im Speicher, geschrieben wird nur bei Änderungen. */
export class SharedState {
	private store: Store;
	private tell?: Tell;
	private state?: Shared;
	private loading?: Promise<Shared>;
	private alarm?: ReturnType<typeof setTimeout>;

	/** `tell` fehlt, wenn der Server keine eigene Anmeldung bei Home Assistant hat */
	constructor(store: Store, tell?: Tell) {
		this.store = store;
		this.tell = tell;
	}

	private load(): Promise<Shared> {
		this.loading ??= this.store.shared().then((s) => (this.state = s));
		return this.loading;
	}
	/** Beim Start: laufende Timer sollen auch nach einem Neustart Bescheid geben */
	async start() {
		await this.load();
		this.plan();
	}
	async get() {
		const now = Date.now();
		return { ...tidy(this.state ?? (await this.load()), now), now };
	}
	async change(sent: unknown) {
		await this.load();
		const now = Date.now();
		const next = apply(this.state!, sent, now, `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`);
		if ('error' in next) throw new HttpError(400, next.error);
		this.state = next;
		this.plan();
		await this.store.saveShared(next);
		return { ...next, now };
	}

	private plan() {
		clearTimeout(this.alarm);
		if (!this.tell) return;
		const ends = this.state!.timers.filter((x) => x.notify && !x.sent && x.end !== undefined).map((x) => x.end!);
		if (ends.length) this.alarm = setTimeout(() => void this.ring(), Math.max(50, Math.min(...ends) - Date.now()));
	}
	private async ring() {
		const now = Date.now();
		// Lief er ab, während das Add-on aus war, kommt nach fünf Minuten keine verspätete Nachricht mehr
		const due = this.state!.timers.filter((x) => x.notify && !x.sent && isDone(x, now));
		const late = (end: number) => now - end > 5 * 60_000;
		this.state = { ...this.state!, timers: this.state!.timers.map((x) => (due.includes(x) ? { ...x, sent: true } : x)) };
		this.plan();
		await this.store.saveShared(this.state).catch((error) => console.error('HorizonView: Timer nicht gespeichert', error));
		for (const x of due) if (!late(x.end!) && RECEIVER.test(x.notify!)) await this.tell!(x.notify!, x.message || x.name || 'Timer').catch((error) => console.error('HorizonView: Nachricht zum Timer ging nicht raus:', (error as Error).message));
	}
}
