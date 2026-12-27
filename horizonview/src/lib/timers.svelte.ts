import { server } from './app.svelte';
import { ha } from './ha/ha.svelte';
import { isTimerId, readAutomation, type Timer } from './timers';

export interface LoadedTimer {
	id: string;
	/** `automation.…`, damit sich der Zeitplan pausieren lässt */
	automation: string;
	timer: Timer;
	/** wurde in Home Assistant von Hand verändert */
	edited: boolean;
}

/** Alle Zeitpläne im Haus. Sie stehen als Automationen in HA, hier liegt nur eine Kopie zum Anzeigen. */
class Timers {
	list = $state.raw<LoadedTimer[]>([]);
	loading = $state(true);
	private entities = $derived(ha.ids().filter((id) => id.startsWith('automation.') && isTimerId(ha.get(id)?.attributes.id)));
	private key = $derived(this.entities.map((id) => `${id}@${ha.get(id)?.last_updated}`).join());
	private loaded: string | undefined;
	private run = 0;

	/** In einem `$effect` aufrufen: liest neu, sobald sich an den Automationen etwas ändert */
	watch() {
		const key = this.key;
		if (key === this.loaded) return;
		this.loaded = key;
		void this.load(this.entities);
	}

	private async load(ids: string[]) {
		const run = ++this.run;
		const found = await Promise.all(
			ids.map(async (automation) => {
				const id = String(ha.get(automation)?.attributes.id);
				// Gerade gelöscht oder keine Rechte: fehlt dann einfach
				const read = await ha.send<{ config: unknown }>({ type: 'automation/config', entity_id: automation }).then((r) => readAutomation(r.config), () => undefined);
				return read && { id, automation, ...read };
			})
		);
		if (run !== this.run) return;
		this.list = found.filter((x): x is LoadedTimer => Boolean(x)).sort((a, b) => a.id.localeCompare(b.id));
		this.loading = false;
	}

	save(timer: Timer, name: string, id?: string) {
		return ha.demo ? ha.send({ type: 'demo/timer', timer, name, id }) : server.saveTimer(timer, name, id);
	}
	remove(id: string) {
		return ha.demo ? ha.send({ type: 'demo/timer', id }) : server.removeTimer(id);
	}
}
export const timers = new Timers();
