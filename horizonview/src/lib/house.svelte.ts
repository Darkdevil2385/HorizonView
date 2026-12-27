import type { HassEntity } from 'home-assistant-js-websocket';
import { untrack } from 'svelte';
import { app } from './app.svelte';
import { domainOf } from './ha/format';
import { ha } from './ha/ha.svelte';
import type { Moment } from './when';

/**
 * Momentaufnahme aller Geräte für alles, was das ganze Haus betrachtet.
 * Sie entsteht höchstens alle 1,5 Sekunden neu und nur, wenn sich ein Zustand ändert. Messwerte allein lösen nichts aus, sie kommen mit der nächsten Minute.
 */
class House {
	all = $state.raw<HassEntity[]>([]);
	persons = $derived(this.all.filter((e) => domainOf(e.entity_id) === 'person'));
	/** Für Bedingungen wie „morgens“ oder „niemand da“ */
	moment = $derived<Moment>({ now: app.now, persons: this.persons.map((e) => e.state), sun: ha.get('sun.sun')?.state, user: ha.userId });

	/** Einmal beim Aufbau der Seite aufrufen */
	start() {
		let timer = 0;
		const look = () => {
			timer = 0;
			this.all = ha.all();
		};
		$effect(() => {
			void [app.now, ha.loaded, ha.registry];
			untrack(look);
		});
		$effect(() => {
			const stop = ha.onChange((_, before, after) => {
				if (timer || before?.state === after.state || (before && Number.isFinite(Number.parseFloat(after.state)))) return;
				timer = window.setTimeout(look, 1500);
			});
			return () => (stop(), clearTimeout(timer), (timer = 0));
		});
	}
}
export const house = new House();
