/** Tippschutz und PIN. Ausgeschaltet geht jeder Aufruf sofort durch. */
import { app, server, type Panel } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { nameOf } from '$lib/ha/format';
import { t } from '$lib/i18n';
import type { Guard, View } from '$lib/types';
import { GUARD_KEEP, judge, reads, type House } from './rules';
import { said } from './sure';

export interface Question {
	level: 'ask' | 'pin';
	texts: string[];
	answer: (yes: boolean) => void;
	done: Promise<boolean>;
}
const LOCKED = 'horizonview-locked';
/** Dasselbe Gerät nach einem Ja so lange nicht noch einmal fragen */
const AGAIN = 15_000;

const house: House = {
	get: (id) => ha.get(id),
	members: (areas, devices) => (areas.length || devices.length ? [...ha.registry.values()].filter((e) => areas.includes(e.area_id ?? '') || devices.includes(e.device_id ?? '')).map((e) => e.entity_id) : [])
};

class Guarding {
	config = $derived<Guard>(app.settings.guard ?? {});
	/** Eingeschaltet und für dieses Dashboard gedacht */
	here = $derived(Boolean(this.config.on) && (!this.config.dashboards?.length || this.config.dashboards.includes(app.dash?.id ?? '')));
	/** Gilt für den, der gerade davor steht */
	works = $derived(this.here && !(this.config.noAdmins && ha.isAdmin));
	hasPin = $derived(Boolean(app.boot?.pin));
	asking = $state.raw<Question>();
	/** Bis dahin gilt die zuletzt eingegebene PIN */
	private until = 0;
	private calm = { until: 0, level: 'ask' as Question['level'] };
	private agreed = new Map<string, number>();
	/** Freigegebene Seite, bis man sie verlässt */
	private opened = $state('');
	private shut = $state(localStorage.getItem(LOCKED) === '1');
	/** Bildschirm gesperrt */
	locked = $derived(this.shut && this.works && !app.editing && !app.setup && Boolean(this.config.lock || this.config.lockButton));
	/** Zählt hoch, wenn jemand den gesperrten Bildschirm antippt */
	bumps = $state(0);

	check = async (service: string, data?: Record<string, unknown>, target?: Record<string, unknown>): Promise<boolean> => {
		if (!this.works || reads(service)) return true;
		if (this.locked) return (this.bumps++, false);
		const hit = judge(this.config, service, data, target, house, this.hasPin);
		if (!hit) return true;
		const now = Date.now();
		if (hit.level === 'pin' ? now < this.until : now - said.at < 1500) return true;
		// Mehrere Aufrufe aus einem Tipp
		if (now < this.calm.until && (hit.level === 'ask' || this.calm.level === 'pin')) return true;
		if (hit.level === 'ask' && hit.ids.length && hit.ids.every((id) => (this.agreed.get(id) ?? 0) > now)) return true;
		const names = hit.ids.map((id) => nameOf(ha.get(id), id));
		const name = names.length > 3 ? t('{n} Geräte', { n: names.length }) : names.join(', ') || service;
		const yes = await this.ask(hit.level, t(hit.text, { name }));
		if (yes) for (const id of hit.ids) this.agreed.set(id, Date.now() + AGAIN);
		return yes;
	};

	/** Kommt noch etwas dazu, während gefragt wird, stammt es aus demselben Tipp */
	ask(level: Question['level'], text: string): Promise<boolean> {
		const open = this.asking;
		if (open) {
			this.asking = { ...open, level: level === 'pin' ? 'pin' : open.level, texts: [...new Set([...open.texts, text])] };
			return open.done;
		}
		let answer!: (yes: boolean) => void;
		const done = new Promise<boolean>((resolve) => (answer = resolve));
		this.asking = { level, texts: [text], done, answer };
		return done;
	}
	answer(yes: boolean) {
		const q = this.asking;
		if (!q) return;
		if (yes) this.calm = { until: Date.now() + 2000, level: q.level };
		this.asking = undefined;
		q.answer(yes);
	}
	/** Leer: stimmt. Sonst der Grund, warum nicht. */
	async tryPin(pin: string): Promise<string> {
		try {
			if (ha.demo) {
				if (pin !== app.demoPin) return t('Falsche PIN');
			} else await server.checkPin(pin);
		} catch (error) {
			return (error as Error).message;
		}
		this.until = Date.now() + (this.config.keep ?? GUARD_KEEP) * 1000;
		this.answer(true);
		return '';
	}

	/** Bearbeiten beginnen, wenn nötig erst nach der PIN */
	async edit(panel?: Panel) {
		if (this.locked) return;
		if (!app.editing && this.here && this.config.edit && this.hasPin && Date.now() >= this.until && !(await this.ask('pin', t('Dashboard bearbeiten')))) return;
		app.editing = true;
		app.panel = panel;
	}

	/** Diese Seite zeigt sich erst nach der PIN */
	closed(view: View | undefined): boolean {
		return Boolean(view?.pin && this.works && this.hasPin && !app.editing && this.opened !== view.id);
	}
	async open(view: View) {
		if (await this.ask('pin', view.name)) this.opened = view.id;
	}
	/** Seite gewechselt */
	arrived(id: string) {
		this.opened = app.editing || Date.now() < this.until ? id : '';
	}

	/** Niemand mehr davor: Die nächste Person fängt von vorn an */
	forget() {
		this.until = this.calm.until = 0;
		this.agreed.clear();
		this.opened = '';
		this.answer(false);
	}
	lock() {
		this.forget();
		app.panel = undefined;
		this.shut = true;
		localStorage.setItem(LOCKED, '1');
	}
	async unlock() {
		if (this.config.lockPin && this.hasPin && !(await this.ask('pin', t('Bildschirm entsperren')))) return;
		this.shut = false;
		localStorage.removeItem(LOCKED);
	}
}
export const guard = new Guarding();
ha.guard = guard.check;
