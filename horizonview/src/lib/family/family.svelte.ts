import { app, server } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { applyFamily, nothing, type Family, type FamilyChange } from './family';

const EVERY = 10_000;

/** Gemeinsamer Stand der Familie. Geholt wird nur, solange eine Karte ihn braucht. */
class FamilyStore {
	state = $state.raw<Family>(nothing());
	ready = $state(false);
	private users = 0;
	private timer = 0;
	/** Zählt eigene Änderungen, damit eine ältere Antwort sie nicht überschreibt */
	private turn = 0;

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
	private load = async () => {
		if (ha.demo) {
			if (!this.ready) this.state = (await import('$lib/ha/demo')).demoFamily(new Date());
			return void (this.ready = true);
		}
		const turn = this.turn;
		const f = await server.family(this.ready ? this.state.rev : undefined).catch(() => undefined);
		if (!f || turn !== this.turn) return;
		if (!('same' in f)) this.state = f;
		this.ready = true;
	};

	/** Zeigt die Änderung sofort und nimmt sie zurück, wenn der Server sie ablehnt */
	async change(change: FamilyChange): Promise<boolean> {
		const turn = ++this.turn;
		const before = this.state;
		const next = applyFamily(before, change, Date.now(), `d${Date.now()}`);
		try {
			if ('error' in next) throw new Error(t(next.error));
			this.state = next;
			if (!ha.demo) {
				const f = await server.changeFamily(change);
				if (turn === this.turn) this.state = f;
			}
			return true;
		} catch (error) {
			if (turn === this.turn) {
				this.state = before;
				// Vielleicht war nur der Stand hier veraltet
				if (!ha.demo) void this.load();
			}
			app.say((error as Error).message, true);
			return false;
		}
	}
}
export const family = new FamilyStore();
