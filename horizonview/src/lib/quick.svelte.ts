import { app } from './app.svelte';
import { domainOf, isGone } from './ha/format';
import { ha } from './ha/ha.svelte';
import { house } from './house.svelte';
import { t } from './i18n';
import type { Quick, QuickItem } from './types';

/** Eigene Auswahl liegt bei Home Assistant am Benutzer: gleich auf jedem seiner Geräte, ohne Admin-Rechte */
const KEY = 'horizonview_quick';

class QuickControl {
	config = $derived<Quick>(app.dash?.quick ?? {});
	/** `undefined`: noch nicht gelesen, `null`: nichts Eigenes */
	mine = $state.raw<QuickItem[] | null>();
	allowed = $derived(this.config.own !== false);
	items = $derived<QuickItem[]>((this.allowed && this.mine) || (this.config.items?.length ? this.config.items : this.suggested()));

	async load() {
		if (this.mine !== undefined) return;
		const saved = await ha.send<{ value?: QuickItem[] | null }>({ type: 'frontend/get_user_data', key: KEY }).catch(() => undefined);
		this.mine = Array.isArray(saved?.value) && saved.value.length ? saved.value.filter((x) => typeof x?.entity === 'string') : null;
	}
	/** Leer: wieder die gemeinsame Auswahl */
	async saveMine(items: QuickItem[]) {
		const before = this.mine;
		this.mine = items.length ? items : null;
		try {
			await ha.send({ type: 'frontend/set_user_data', key: KEY, value: this.mine });
			app.say(t('Gespeichert'));
		} catch (error) {
			this.mine = before;
			app.say((error as Error).message || t('Das hat nicht geklappt'), true);
		}
	}
	/** Für alle, die dieses Dashboard benutzen */
	async saveAll(items: QuickItem[]) {
		app.change((d) => {
			const quick = (d.quick ??= {});
			if (items.length) quick.items = items;
			else delete quick.items;
			if (!Object.keys(quick).length) delete d.quick;
		});
		if (!app.editing) await app.save();
	}
	/** Ein sinnvoller Anfang, solange niemand etwas ausgesucht hat */
	private suggested(): QuickItem[] {
		const usable = house.all.filter((e) => {
			const entry = ha.registry.get(e.entity_id);
			return !isGone(e) && !entry?.hidden_by && !entry?.entity_category;
		});
		const some = (domain: string, count: number, test: (id: string) => boolean = () => true) => usable.filter((e) => domainOf(e.entity_id) === domain && test(e.entity_id)).slice(0, count).map((e) => ({ entity: e.entity_id }));
		// Lampen mit Raum zuerst, die anderen sind oft einzelne Leuchten einer Gruppe
		const placed = some('light', 6, (id) => Boolean(ha.area(id)));
		const scenes = ha.ids().filter((id) => id.startsWith('scene.')).slice(0, 2).map((entity) => ({ entity }));
		return [...(placed.length ? placed : some('light', 6)), ...some('cover', 2), ...some('climate', 1), ...some('media_player', 1), ...some('lock', 1), ...some('alarm_control_panel', 1), ...scenes];
	}
}
export const quick = new QuickControl();
