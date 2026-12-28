import { checkCharge, commandOf, fresh, held, isChargeId, lookOf, needs, statusOf, step, type ChargeAnswer, type ChargePlan, type ChargeStatus, type Hold, type Saved } from '../src/lib/charge/charge.ts';
import { dayStart, tibberSlots, type PriceSlot } from '../src/cards/price/logic.ts';
import { HttpError, type Store } from './store.ts';

/** Anfrage an Home Assistant mit der Anmeldung des Servers */
export type Ask = (path: string, method: string, data?: unknown) => Promise<unknown>;
type State = { state: string; attributes?: Record<string, unknown> };
const EVERY = 30_000;
const MINUTE = 60_000;

/** Günstig laden. Läuft hier und nicht im Browser, damit auch nachts ohne offenes Dashboard geladen wird. */
export class Charger {
	private store: Store;
	private ask?: Ask;
	private list: Saved[] = [];
	private seen = new Map<string, ChargeStatus>();
	private loading?: Promise<void>;
	private queue: Promise<unknown> = Promise.resolve();
	private prices = new Map<string, { at: number; slots: PriceSlot[] }>();
	private written = 0;
	private zone = Boolean(process.env.TZ);

	/** `ask` fehlt, wenn der Server keine eigene Anmeldung bei Home Assistant hat */
	constructor(store: Store, ask?: Ask) {
		this.store = store;
		this.ask = ask;
	}
	/** Nacheinander, damit ein Klick keinen laufenden Schritt überholt */
	private alone<T>(job: () => Promise<T>): Promise<T> {
		const run = this.queue.then(job, job);
		this.queue = run.catch(() => {});
		return run;
	}
	private load() {
		this.loading ??= this.store.charges().then((list) => void (this.list = list));
		return this.loading;
	}
	async start() {
		if (!this.ask) return;
		await this.load();
		const go = () => void this.tick().catch((error) => console.error('HorizonView: Ladeplan:', (error as Error).message));
		go();
		setInterval(go, EVERY).unref();
	}

	/** Uhrzeiten gelten dort, wo das Haus steht */
	private async clock() {
		if (this.zone) return;
		const { time_zone } = (await this.ask!('config', 'GET')) as { time_zone?: string };
		if (time_zone) process.env.TZ = time_zone;
		this.zone = true;
	}
	private async tibber(home: string | undefined, now: number): Promise<PriceSlot[]> {
		const key = home ?? '';
		const old = this.prices.get(key);
		// Fehlt der morgige Tag noch, öfter fragen
		const full = old?.slots.some((s) => s.end > dayStart(now, 1) + MINUTE);
		if (old && now - old.at < (full ? 60 : 10) * MINUTE) return old.slots;
		try {
			const answer = (await this.ask!('services/tibber/get_prices?return_response', 'POST', { start: new Date(dayStart(now)).toISOString(), end: new Date(dayStart(now, 2)).toISOString() })) as { service_response?: unknown };
			const slots = tibberSlots(answer.service_response, home);
			this.prices.set(key, { at: now, slots: slots.length ? slots : (old?.slots ?? []) });
		} catch (error) {
			console.error('HorizonView: Keine Preise von Tibber:', (error as Error).message);
			this.prices.set(key, { at: now, slots: old?.slots ?? [] });
		}
		return this.prices.get(key)!.slots;
	}
	private async send(plan: ChargePlan, what: 'start' | 'stop') {
		const [service, data] = commandOf(plan.control, what);
		await this.ask!(`services/${service.replace('.', '/')}`, 'POST', data);
	}
	private async one(s: Saved, now: number): Promise<Saved> {
		const { plan } = s;
		const states = new Map<string, State | undefined>();
		await Promise.all(needs(plan).map(async (id) => states.set(id, (await this.ask!(`states/${id}`, 'GET').catch(() => undefined)) as State | undefined)));
		const look = lookOf(plan, (id) => states.get(id ?? ''), now, plan.kind !== 'time' && plan.source === 'tibber' ? await this.tibber(plan.home, now) : []);
		const out = step(s, look, now);
		let error: string | undefined;
		if (out.send)
			try {
				await this.send(plan, out.send);
				console.log(`HorizonView: Ladeplan ${plan.id}: Laden ${out.send === 'start' ? 'gestartet' : 'beendet'}`);
			} catch (x) {
				// Ein abgelehnter Befehl zählt nicht als Versuch
				error = (x as Error).message;
				Object.assign(out.saved, { tries: s.tries, did: s.did });
				console.error(`HorizonView: Ladeplan ${plan.id}:`, error);
			}
		// Bis zum nächsten gelungenen Versuch stehen lassen
		else if (out.saved.sent !== undefined && out.saved.sent === s.sent) error = this.seen.get(plan.id)?.error;
		this.seen.set(plan.id, statusOf(out, look, error));
		return out.saved;
	}
	private async step(force = false) {
		const now = Date.now();
		if (!this.list.some((s) => s.on)) return;
		await this.clock();
		const before = this.list;
		this.list = await Promise.all(before.map((s) => (s.on ? this.one(s, now) : s)));
		// Der Fortschritt allein muss nicht jede halbe Minute auf die Speicherkarte
		const plain = (list: Saved[]) => JSON.stringify(list.map(({ last, got, ...rest }) => rest));
		if (force || now - this.written >= 5 * MINUTE || plain(before) !== plain(this.list)) await this.write(now);
	}
	private async write(now: number) {
		this.written = now;
		await this.store.saveCharges(this.list);
	}
	tick = () => this.alone(async () => (await this.load(), this.step()));

	async get(): Promise<ChargeAnswer> {
		if (!this.ask) return { plans: [], off: true };
		await this.load();
		return { plans: this.list.map((s) => (s.on && this.seen.get(s.plan.id)) || { plan: s.plan, on: s.on, phase: 'ready', why: 'none', parts: [], got: 0 }) };
	}
	private change(id: string, fn: (old: Saved | undefined) => Saved | undefined): Promise<ChargeAnswer> {
		if (!this.ask) throw new HttpError(400, 'Der Ladeplan läuft nur als Add-on in Home Assistant');
		return this.alone(async () => {
			await this.load();
			const old = this.list.find((s) => s.plan.id === id);
			const next = fn(old);
			// Ohne Plan soll die Wallbox wieder laden wie vorher
			if (old?.on && old.did === 'stop' && !next?.on && (old.plan.control.kind !== 'press' || !['free', 'gone'].includes(this.seen.get(id)?.why ?? ''))) {
				await this.send(old.plan, 'start').catch((error) => console.error(`HorizonView: Ladeplan ${id}:`, (error as Error).message));
				if (next) next.did = undefined;
			}
			this.seen.delete(id);
			this.list = next ? (old ? this.list.map((s) => (s === old ? next : s)) : [...this.list, next]) : this.list.filter((s) => s !== old);
			await this.write(Date.now());
			await this.step(true).catch((error) => console.error('HorizonView: Ladeplan:', (error as Error).message));
			return this.get();
		});
	}
	save(sent: unknown, on: boolean) {
		const checked = checkCharge(sent);
		if ('error' in checked) throw new HttpError(400, checked.error);
		if (this.list.length >= 10 && !this.list.some((s) => s.plan.id === checked.plan.id)) throw new HttpError(400, 'Zu viele Geräte');
		return this.change(checked.plan.id, (old) => fresh(checked.plan, on, old));
	}
	hold(id: string, sent: unknown) {
		const what: Hold | undefined = sent === 'charge' || sent === 'stop' ? sent : undefined;
		return this.change(id, (old) => {
			if (!old?.on) throw new HttpError(404, 'Hier läuft kein Ladeplan');
			return held(old, what, Date.now());
		});
	}
	remove(id: string) {
		if (!isChargeId(id)) throw new HttpError(400, 'Unbekannter Ladeplan');
		return this.change(id, () => undefined);
	}
}
