import { untrack } from 'svelte';
import { app, server } from '$lib/app.svelte';
import { domainOf, nameOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { allCards } from '$lib/layout/tree';
import type { Config } from '$lib/types';
import { apply, isDone, type Change, type Countdown, type Note } from './shared';
import { play } from './sound';

const MUTE_KEY = 'horizonview-timer-mute';
const EVERY = 5000;
/** In einem dunklen oder verdeckten Fenster reicht es seltener. Sonst wüsste das Wandgerät nichts vom Timer aus der Küche. */
const EVERY_HIDDEN = 30_000;

export interface Ring {
	id: string;
	name: string;
	icon?: string;
	end: number;
	/** aus HorizonView, sonst ein Timer aus Home Assistant */
	own: boolean;
}

/** Gemeinsame Timer und Zettel. Geholt wird nur, solange eine Karte sie braucht. */
class SharedStore {
	timers = $state.raw<Countdown[]>([]);
	notes = $state.raw<Note[]>([]);
	/** Schon einmal geladen */
	ready = $state(false);
	/** Uhr des Servers, läuft im Sekundentakt, solange ein Timer läuft */
	now = $state(Date.now());
	/** Kein Ton auf diesem Gerät */
	muted = $state(localStorage.getItem(MUTE_KEY) === 'on');
	/** Abgelaufene Timer aus Home Assistant, hier gemerkt bis zum Wegtippen */
	private fromHa = $state.raw<Ring[]>([]);
	private skew = 0;
	private users = 0;
	private timer = 0;
	/** Zählt eigene Änderungen, damit eine ältere Antwort sie nicht überschreibt */
	private turn = 0;
	private asked = 0;
	/** Auf diesem Gerät wurde ein Timer gestellt */
	private started = $state(false);

	/** Ton und Lautstärke dieses Dashboards */
	tone = $state('bell');
	loud = $state(70);
	/** Nur ein Dashboard mit Timer-Karte oder Timer-Knopf klingelt */
	private rings = $state(false);
	ringing = $derived<Ring[]>(!this.rings ? [] : [...this.timers.filter((x) => isDone(x, this.now)).map((x) => ({ id: x.id, name: x.name, icon: x.icon, end: x.end!, own: true })), ...this.fromHa]);
	/** Etwas zählt gerade herunter oder klingelt */
	private busy = $derived(this.timers.some((x) => x.end !== undefined) || this.fromHa.length > 0);

	/** In einem `$effect` benutzen */
	watch = () => {
		if (!this.users++) {
			void this.load();
			this.timer = window.setInterval(() => (document.visibilityState === 'visible' || Date.now() - this.asked >= EVERY_HIDDEN) && void this.load(), EVERY);
			document.addEventListener('visibilitychange', this.seen);
		}
		return () => {
			if (--this.users) return;
			clearInterval(this.timer);
			document.removeEventListener('visibilitychange', this.seen);
		};
	};
	private seen = () => document.visibilityState === 'visible' && void this.load();

	private take(s: { timers: Countdown[]; notes: Note[]; now: number }) {
		this.skew = s.now - Date.now();
		// Nur bei echten Änderungen, sonst zeichneten die Karten alle fünf Sekunden neu
		if (JSON.stringify(s.timers) !== JSON.stringify(this.timers)) this.timers = s.timers;
		if (JSON.stringify(s.notes) !== JSON.stringify(this.notes)) this.notes = s.notes;
		this.now = s.now;
		this.ready = true;
	}
	private load = async () => {
		if (ha.demo) return void (this.ready || (await this.demo()));
		this.asked = Date.now();
		const turn = this.turn;
		const s = await server.shared().catch(() => undefined);
		if (s && turn === this.turn) this.take(s);
	};
	private async demo() {
		const { demoShared } = await import('$lib/ha/demo');
		this.take({ ...demoShared(Date.now()), now: Date.now() });
	}

	async change(change: Change): Promise<boolean> {
		const turn = ++this.turn;
		if (change.do === 'start') this.started = true;
		try {
			if (ha.demo) {
				const now = Date.now();
				const next = apply({ timers: this.timers, notes: this.notes }, change, now, `d${now}`);
				if ('error' in next) throw new Error(next.error);
				this.take({ ...next, now });
			} else {
				const s = await server.changeShared(change);
				// Kam inzwischen eine neuere Änderung dazu, gilt deren Antwort
				if (turn === this.turn) this.take(s);
			}
			return true;
		} catch (error) {
			app.say(t((error as Error).message), true);
			return false;
		}
	}
	setMuted(on: boolean) {
		this.muted = on;
		localStorage.setItem(MUTE_KEY, on ? 'on' : 'off');
	}
	dismiss(r: Ring) {
		if (r.own) void this.change({ do: 'stop', id: r.id });
		else this.fromHa = this.fromHa.filter((x) => x !== r);
	}
	again(r: Ring, ms: number) {
		if (r.own) return void this.change({ do: 'more', id: r.id, ms });
		this.dismiss(r);
		void app.call('timer.start', { duration: Math.round(ms / 1000) }, { entity_id: r.id });
	}

	/** Einmal beim Aufbau der Seite aufrufen */
	start() {
		const cards = $derived((app.dash?.views.flatMap(allCards) ?? []).filter((c) => c.type === 'timer').map((c) => c.config));
		// Auch ohne Knopf, wenn der Timer im Menü steht oder hier einer gestartet wurde
		const button = $derived(Boolean(app.dash) && (app.dash?.header?.timer !== false || app.dash?.look.navExtra?.includes('timer') || this.started));
		$effect(() => void (this.rings = cards.length > 0 || button));
		// „Gerade wichtig“ zeigt laufende Timer auch ohne eigene Karte
		const wanted = $derived(ha.loaded && (cards.length > 0 || button || (app.dash?.views.flatMap(allCards) ?? []).some((c) => c.type === 'now')));
		$effect(() => (wanted ? this.watch() : undefined));
		$effect(() => {
			if (!this.busy) return;
			const every = setInterval(() => (this.now = Date.now() + this.skew), 500);
			return () => clearInterval(every);
		});
		// Timer aus Home Assistant: abgelaufen, nicht abgebrochen, wenn das geplante Ende erreicht ist
		const entities = $derived(new Set(cards.flatMap((c) => (c.entities ?? []) as string[])));
		$effect(() =>
			ha.onChange((id, before, after) => {
				if (domainOf(id) !== 'timer' || !entities.has(id) || before?.state !== 'active') return;
				if (after.state === 'active') return void (this.fromHa = this.fromHa.filter((r) => r.id !== id));
				const end = Date.parse(before.attributes.finishes_at);
				if (after.state === 'idle' && end - Date.now() < 1500) this.fromHa = [...this.fromHa.filter((r) => r.id !== id), { id, name: nameOf(after, id), icon: after.attributes.icon, end: Date.now(), own: false }];
			})
		);
		/** Ton und Lautstärke kommen von der ersten Timer-Karte mit eigener Wahl, sonst vom Timer-Knopf */
		const own = (key: string) => [...cards, app.dash?.header ?? {}].map((c: Config) => c[key]).find((v) => v !== undefined);
		$effect(() => void ((this.tone = String(own('sound') ?? 'bell')), (this.loud = Number(own('volume') ?? 70))));
		const count = $derived(this.ringing.length);
		$effect(() => {
			if (!count || this.muted || app.editing) return;
			const [kind, volume, long] = [this.tone, this.loud, Number(own('ring') ?? 60)];
			const since = untrack(() => Math.max(...this.ringing.map((r) => r.end)));
			const every = setInterval(ring, 2600);
			const stop = () => clearInterval(every);
			function ring() {
				if (Date.now() + shared.skew - since > long * 1000) stop();
				else play(kind, volume);
			}
			ring();
			return stop;
		});
	}
}
export const shared = new SharedStore();
