import { untrack } from 'svelte';
import { app } from '$lib/app.svelte';
import { domainOf, duration, isGone } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import type { Change, Countdown } from './shared';
import { FADE, spokenCalls, spokenTimer, takeNews, type SpokenItem, type SpokenNews } from './spoken';

/** Schalter am Sprachgerät, der an ist, solange ein Timer klingelt */
const RINGER = /^switch\..*timer_(ringing|klingelt)$/;

/** Hört bei allen Sprachgeräten mit, solange ein Timer gezeigt werden kann */
class Spoken {
	private lists = $state.raw<Record<string, SpokenItem[]>>({});
	timers = $derived<Countdown[]>(Object.entries(this.lists).flatMap(([list, items]) => items.map((x) => spokenTimer(list, x, (s) => t('Timer {time}', { time: s < 60 ? `${Math.round(s)} s` : duration(s / 60) })))));

	private set(list: string, items: SpokenItem[] | undefined) {
		const next = { ...this.lists };
		if (items) next[list] = items;
		else delete next[list];
		this.lists = next;
	}
	private ringer(list: string): string | undefined {
		const device = ha.registry.get(list)?.device_id;
		return device ? ha.ids().find((id) => RINGER.test(id) && ha.registry.get(id)?.device_id === device) : undefined;
	}
	private rings = (list: string) => ha.get(this.ringer(list) ?? '')?.state === 'on';
	/** Abgelaufene verschwinden nach einer Weile, aber nicht, solange das Gerät noch klingelt */
	private fade(list: string, x: SpokenItem) {
		const left = Date.parse(x.ended_at ?? '') + FADE - Date.now();
		if (!(left > 0) && !this.rings(list)) return void this.set(list, this.lists[list]?.filter((i) => i.timer_id !== x.timer_id));
		setTimeout(() => this.lists[list]?.some((i) => i.timer_id === x.timer_id && i.status === 'finished') && this.fade(list, x), Math.max(5000, Math.min(left || 0, FADE)));
	}
	private take(list: string, news: SpokenNews) {
		const before = this.lists[list] ?? [];
		this.set(list, takeNews(before, news));
		for (const x of this.lists[list]) if (x.status === 'finished' && !before.some((b) => b.timer_id === x.timer_id && b.status === 'finished')) this.fade(list, x);
	}

	async change(change: Change): Promise<boolean> {
		const list = 'id' in change && change.id ? change.id.split('|')[0] : '';
		const items = this.lists[list] ?? [];
		const ringer = this.ringer(list);
		for (const [service, data] of spokenCalls(change, items)) if (!(await app.call(service, data, { entity_id: list }))) return false;
		// „Fertig“ am Dashboard bringt auch das Sprachgerät zur Ruhe
		if (ringer && ha.get(ringer)?.state === 'on') void app.call('switch.turn_off', {}, { entity_id: ringer });
		return true;
	}

	/** Einmal beim Aufbau der Seite aufrufen. `wanted`: etwas auf der Seite zeigt Timer */
	start(wanted: () => boolean) {
		// Ein Gerät, das kurz weg war, wird danach neu abgefragt
		const ids = $derived(wanted() ? ha.ids().filter((id) => domainOf(id) === 'timer_list' && !isGone(ha.get(id)!)).sort().join() : '');
		$effect(() => {
			const all = ids ? ids.split(',') : [];
			const stops = all.map((list) => ha.subscribe<SpokenNews>({ type: 'timer_list/item/subscribe', entity_id: list }, (news) => untrack(() => this.take(list, news))));
			return () => {
				for (const stop of stops) stop();
				untrack(() => (this.lists = {}));
			};
		});
		// Am Gerät zur Ruhe gebracht, dann ist er auch hier erledigt
		$effect(() =>
			ha.onChange((id, before, after) => {
				if (before?.state !== 'on' || after.state !== 'off' || !RINGER.test(id)) return;
				for (const list of Object.keys(this.lists)) if (this.ringer(list) === id) this.set(list, this.lists[list].filter((x) => x.status !== 'finished'));
			})
		);
	}
}
export const spoken = new Spoken();
