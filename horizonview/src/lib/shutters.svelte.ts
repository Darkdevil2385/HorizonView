import { app, server } from './app.svelte';
import { ha } from './ha/ha.svelte';
import { nameOf } from './ha/format';
import { isShutterId, readShutter, shutterId, type Plan, type Sun } from './shutters';

export interface LoadedPlan {
	id: string;
	/** `automation.…` zum Pausieren */
	automation: string;
	plan: Plan;
	edited: boolean;
}
/** Rollo-Zeiten im Haus. Sie stehen als Automationen in Home Assistant, hier liegt nur eine Kopie zum Anzeigen. */
class Shutters {
	list = $state.raw<LoadedPlan[]>([]);
	loading = $state(true);
	private entities = $derived(ha.ids().filter((id) => id.startsWith('automation.') && isShutterId(ha.get(id)?.attributes.id)));
	private key = $derived(this.entities.map((id) => `${id}@${ha.get(id)?.last_updated}`).join());
	private loaded: string | undefined;
	private run = 0;
	sun = $derived.by((): Sun => {
		const a = ha.get('sun.sun')?.attributes;
		return { rising: a?.next_rising ? new Date(a.next_rising) : undefined, setting: a?.next_setting ? new Date(a.next_setting) : undefined };
	});

	/** In einem `$effect` aufrufen: liest neu, sobald sich an den Automationen etwas ändert */
	watch() {
		if (this.key === this.loaded) return;
		this.loaded = this.key;
		void this.load(this.entities);
	}
	private async load(ids: string[]) {
		const run = ++this.run;
		const found = await Promise.all(ids.map(async (automation) => {
			const id = String(ha.get(automation)?.attributes.id);
			const read = await ha.send<{ config: unknown }>({ type: 'automation/config', entity_id: automation }).then((r) => readShutter(r.config), () => undefined);
			return read && { id, automation, ...read };
		}));
		if (run !== this.run) return;
		this.list = found.filter((x) => x !== undefined);
		this.loading = false;
	}
	of = (entity: string) => this.list.find((x) => x.plan.entity_id === entity);
	active = (x: LoadedPlan | undefined) => Boolean(x && ha.get(x.automation)?.state === 'on');
	setActive = (list: LoadedPlan[], on: boolean) => app.call(`automation.turn_${on ? 'on' : 'off'}`, {}, { entity_id: list.map((x) => x.automation) });
	save(plan: Plan) {
		const name = nameOf(ha.get(plan.entity_id), plan.entity_id);
		return ha.demo ? ha.send({ type: 'demo/shutter', plan, name, id: shutterId(plan.entity_id) }) : server.saveShutter(plan, name);
	}
	remove(id: string) {
		return ha.demo ? ha.send({ type: 'demo/shutter', id }) : server.removeShutter(id);
	}
}
export const shutters = new Shutters();
