import { app, server } from './app.svelte';
import { ha } from './ha/ha.svelte';
import { nameOf } from './ha/format';
import { isWeekId, readWeek, weekId, type WeekPlan } from './week';

export interface LoadedWeek {
	id: string;
	/** `automation.…` zum Pausieren */
	automation: string;
	plan: WeekPlan;
	edited: boolean;
}
/** Wochenpläne im Haus. Sie stehen als Automationen in Home Assistant, hier liegt nur eine Kopie zum Anzeigen. */
class Weeks {
	list = $state.raw<LoadedWeek[]>([]);
	loading = $state(true);
	private entities = $derived(ha.ids().filter((id) => id.startsWith('automation.') && isWeekId(ha.get(id)?.attributes.id)));
	private key = $derived(this.entities.map((id) => `${id}@${ha.get(id)?.last_updated}`).join());
	private loaded: string | undefined;
	private run = 0;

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
			const read = await ha.send<{ config: unknown }>({ type: 'automation/config', entity_id: automation }).then((r) => readWeek(r.config), () => undefined);
			return read && { id, automation, ...read };
		}));
		if (run !== this.run) return;
		this.list = found.filter((x) => x !== undefined);
		this.loading = false;
	}
	of = (entity: string) => this.list.find((x) => x.plan.entity_id === entity);
	active = (x: LoadedWeek | undefined) => Boolean(x && ha.get(x.automation)?.state === 'on');
	setActive = (x: LoadedWeek, on: boolean) => app.call(`automation.turn_${on ? 'on' : 'off'}`, {}, { entity_id: x.automation });
	save(plan: WeekPlan) {
		const name = nameOf(ha.get(plan.entity_id), plan.entity_id);
		return ha.demo ? ha.send({ type: 'demo/week', plan, name, id: weekId(plan.entity_id) }) : server.saveWeek(plan, name);
	}
	remove(id: string) {
		return ha.demo ? ha.send({ type: 'demo/week', id }) : server.removeWeek(id);
	}
}
export const weeks = new Weeks();
