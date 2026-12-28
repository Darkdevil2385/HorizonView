import { app, server } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { commandOf, fresh, held, lookOf, statusOf, step, type ChargeAnswer, type ChargePlan, type ChargeStatus, type Hold, type Saved } from './charge';

const EVERY = 15_000;

/** Ladepläne im Haus. Der Server führt sie aus, hier liegt nur, was er meldet. */
class Charges {
	list = $state.raw<ChargeStatus[]>([]);
	/** Der Server kann nicht selbst schalten, weil er nicht als Add-on läuft */
	off = $state(false);
	private users = 0;
	private timer = 0;
	private turn = 0;
	/** Nur in der Vorschau: dort rechnet der Browser */
	private saved: Saved[] = [];

	/** In einem `$effect` benutzen */
	watch = () => {
		if (!this.users++) {
			void this.load();
			this.timer = window.setInterval(this.seen, EVERY);
			document.addEventListener('visibilitychange', this.seen);
		}
		return () => {
			if (--this.users) return;
			clearInterval(this.timer);
			document.removeEventListener('visibilitychange', this.seen);
		};
	};
	private seen = () => document.visibilityState === 'visible' && void this.load();
	private take(a: ChargeAnswer) {
		this.list = a.plans;
		this.off = Boolean(a.off);
	}
	private load = async () => {
		if (ha.demo) return this.demo();
		const turn = this.turn;
		const a = await server.charges().catch(() => undefined);
		if (a && turn === this.turn) this.take(a);
	};
	of = (id: string | undefined) => this.list.find((x) => x.plan.id === id);

	private async change(real: () => Promise<ChargeAnswer>, id: string, demo: (old: Saved | undefined) => Saved | undefined): Promise<boolean> {
		const turn = ++this.turn;
		try {
			if (ha.demo) {
				const next = demo(this.saved.find((s) => s.plan.id === id));
				this.saved = [...this.saved.filter((s) => s.plan.id !== id), ...(next ? [next] : [])];
				await this.demo();
				await this.demo();
			} else {
				const a = await real();
				if (turn === this.turn) this.take(a);
			}
			return true;
		} catch (error) {
			app.say(t((error as Error).message), true);
			return false;
		}
	}
	save = (plan: ChargePlan, on = true) => this.change(() => server.saveCharge(plan, on), plan.id, (old) => fresh(plan, on, old));
	async hold(id: string, what?: Hold): Promise<boolean> {
		const plan = this.of(id)?.plan;
		// Der Server schaltet selbst, der Tippschutz soll trotzdem fragen
		if (!ha.demo && plan && what && ha.guard && !(await ha.guard(...commandOf(plan.control, what === 'charge' ? 'start' : 'stop')))) return false;
		return this.change(() => server.holdCharge(id, what), id, (old) => old && held(old, what, Date.now()));
	}
	remove = (id: string) => this.change(() => server.removeCharge(id), id, () => undefined);

	private async demo() {
		const now = Date.now();
		const list: ChargeStatus[] = [];
		for (const [i, s] of this.saved.entries()) {
			const look = lookOf(s.plan, (id) => ha.get(id), now);
			const out = step(s, look, now);
			if (s.on) this.saved[i] = out.saved;
			if (s.on && out.send) await ha.call(...commandOf(s.plan.control, out.send));
			list.push(statusOf({ ...out, saved: { ...out.saved, on: s.on } }, look));
		}
		this.list = list;
	}
}
export const charges = new Charges();
