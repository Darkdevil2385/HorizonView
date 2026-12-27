import { app } from '../app.svelte';
import { nameOf } from '../ha/format';
import { ha } from '../ha/ha.svelte';
import { browserOf, clean, foreign, harmless, rawOf, type Raw } from './clean';

/**
 * Fehler im Programm sammeln und in einem kleinen Fenster zeigen.
 * Von selbst wird nichts verschickt: Erst ein Tipp öffnet das Formular bei GitHub.
 */
export interface Trouble extends Raw {
	key: string;
	at: number;
	count: number;
	/** z. B. `Karte lights` */
	where: string;
	/** Datei, aus der er kommt, wenn sie nicht zu HorizonView gehört */
	from?: string;
}
const OFF = 'hv-trouble';
const QUIET = 'hv-trouble-quiet';
const read = (): string[] => {
	try {
		const list = JSON.parse(localStorage.getItem(QUIET) ?? '[]');
		return Array.isArray(list) ? list.map(String) : [];
	} catch {
		return [];
	}
};

class Troubles {
	list = $state.raw<Trouble[]>([]);
	open = $state.raw<Trouble>();
	/** Gilt nur für dieses Gerät */
	on = $state(localStorage.getItem(OFF) !== 'off');
	private shown = new Set<string>();

	setOn(on: boolean) {
		this.on = on;
		if (on) (localStorage.removeItem(OFF), localStorage.removeItem(QUIET));
		else localStorage.setItem(OFF, 'off');
	}
	/** Diesen Fehler nicht mehr von selbst zeigen */
	hush(x: Trouble) {
		localStorage.setItem(QUIET, JSON.stringify([...read().filter((k) => k !== x.key), x.key].slice(-60)));
		this.open = undefined;
	}
	/** Merken und, wenn er neu ist und aus HorizonView kommt, das Fenster öffnen */
	note(e: unknown, where = '', from?: string): Trouble | undefined {
		try {
			if (harmless(e)) return;
			const raw = rawOf(e);
			const source = from ?? foreign(raw.stack, location.origin);
			const key = `${where}|${raw.message}`.slice(0, 200);
			const old = this.list.find((x) => x.key === key);
			const x: Trouble = { ...raw, key, at: Date.now(), count: (old?.count ?? 0) + 1, where: where || this.place(), from: source };
			this.list = [x, ...this.list.filter((y) => y !== old)].slice(0, 20);
			if (this.open?.key === key) this.open = x;
			else if (!this.open && this.on && !source && !this.shown.has(key) && !read().includes(key) && (ha.isAdmin || ha.demo || !ha.loaded)) {
				this.shown.add(key);
				this.open = x;
			}
			return x;
		} catch {
			// Das Melden selbst darf nie der Fehler sein
		}
	}
	/** Aus einer roten Meldung heraus: Sie steht ohne Ort im Programm da */
	from(message: string) {
		this.open = this.list.find((x) => x.message.endsWith(message)) ?? { message, stack: '', key: message, at: Date.now(), count: 1, where: this.place() };
	}
	private place = () => (app.editing ? 'Bearbeiten' : '') + (app.panel ? `${app.editing ? ', ' : ''}Fenster ${app.panel.kind}${'page' in app.panel && app.panel.page ? ` ${app.panel.page}` : ''}` : '');

	/** Text für die Meldung, ohne Namen und Adressen */
	text(x: Trouble): { title: string; technik: string; geraet: string } {
		const people = ha.all().filter((e) => /^(person|zone)\./.test(e.entity_id)).map((e) => nameOf(e, e.entity_id));
		const own = [...people, ...people.flatMap((n) => n.split(/\s+/)), ha.userName, ...ha.userName.split(/\s+/), app.dash?.greeting ?? '', app.dash?.name ?? '', ...ha.areas.map((a) => a.name)];
		const devices = [...ha.all().map((e) => nameOf(e, e.entity_id)), ...[...ha.devices.values()].flatMap((d) => [d.name ?? '', d.name_by_user ?? ''])].filter((n) => n.length > 3);
		const message = clean(x.message, [...own, ...devices]);
		const stack = clean(x.stack, own).split('\n').map((l) => l.trim()).filter((l) => l && !message.includes(l) && !l.endsWith(message)).slice(0, 12);
		const system = [`HorizonView ${app.boot?.version ?? '?'}`, ha.connection?.haVersion && `Home Assistant ${ha.connection.haVersion}`, app.language].filter(Boolean).join(', ');
		return { title: message, geraet: browserOf(navigator.userAgent), technik: [message, x.where && `Wo: ${x.where}`, x.from && `Aus: ${clean(x.from)}`, x.count > 1 && `${x.count}×`, system, stack.length && `\n${stack.join('\n')}`].filter(Boolean).join('\n') };
	}
	start() {
		addEventListener('error', (e) => void this.note(e.error ?? (e.message && e.filename ? { message: e.message, stack: `at ${e.filename}:${e.lineno}:${e.colno}` } : undefined)));
		addEventListener('unhandledrejection', (e) => void this.note(e.reason));
	}
}
export const trouble = new Troubles();
