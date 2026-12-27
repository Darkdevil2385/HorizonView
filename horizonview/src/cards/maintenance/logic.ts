import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf, isGone, nameOf } from '$lib/ha/format';
import { shortName, weakBatteries } from '$lib/hints/find';
import type { Config } from '$lib/types';

export type Kind = 'battery' | 'wear' | 'update' | 'gone';
export const KINDS: [Kind, string][] = [['battery', 'Batterien'], ['wear', 'Filter und Bürsten'], ['update', 'Updates'], ['gone', 'Nicht erreichbar']];
export const KINDS_START: Kind[] = ['battery', 'wear', 'update'];
export interface Job {
	id: string;
	kind: Kind;
	name: string;
	/** Rest in Prozent */
	left?: number;
	/** Version, die da ist */
	version?: string;
	due: boolean;
}
/** Verschleißteile, die ihren Rest in Prozent melden. Ohne Angabe zählt „noch übrig“. */
const WEAR = /(filter|brush|buerste|bürste|mop_pad|mopp|silver_ion|detergent|messer|blade|sensor_dirty|kalk|descal|cartridge|patrone|toner|tinte|ink)/;
export function findJobs(home: { all: HassEntity[]; entry: (id: string) => EntityEntry | undefined }, c: Config = {}): Job[] {
	const show = (c.show ?? KINDS_START) as Kind[];
	const hide = new Set((c.hide ?? []) as string[]);
	const all = home.all.filter((e) => !hide.has(e.entity_id) && !home.entry(e.entity_id)?.hidden_by);
	const name = (e: HassEntity) => nameOf(e, e.entity_id);
	const find: Record<Kind, () => Job[]> = {
		battery: () => {
			const below = Number(c.battery) || 20;
			return weakBatteries({ all: home.all, entry: home.entry }, c.all ? 101 : below, all).map((e) => {
				const left = Number.isFinite(Number.parseFloat(e.state)) ? Number(e.state) : undefined;
				return { id: e.entity_id, kind: 'battery', name: shortName(name(e)), left, due: left === undefined || left < below };
			});
		},
		wear: () => {
			const below = Number(c.wear) || 15;
			return all
				.filter((e) => domainOf(e.entity_id) === 'sensor' && e.attributes.unit_of_measurement === '%' && WEAR.test(e.entity_id) && !/humid|feucht|level_of|progress/.test(e.entity_id) && e.attributes.device_class !== 'battery' && Number.isFinite(Number(e.state)))
				.map((e): Job => ({ id: e.entity_id, kind: 'wear', name: name(e), left: Number(e.state), due: Number(e.state) < below }))
				.filter((j) => c.all || j.due)
				.sort((a, b) => a.left! - b.left!);
		},
		update: () => all.filter((e) => domainOf(e.entity_id) === 'update' && e.state === 'on').map((e) => ({ id: e.entity_id, kind: 'update', name: String(e.attributes.title || name(e)), version: String(e.attributes.latest_version ?? ''), due: true })),
		// Ein Gerät mit zehn Werten ist nur einmal weg
		gone: () => {
			const seen = new Set<string>();
			return all.filter((e) => {
				const device = home.entry(e.entity_id)?.device_id;
				if (e.state !== 'unavailable' || !device || seen.has(device) || !isGone(e)) return false;
				// Nur wenn das ganze Gerät schweigt
				if (home.all.some((x) => home.entry(x.entity_id)?.device_id === device && x.state !== 'unavailable')) return false;
				seen.add(device);
				return true;
			}).map((e) => ({ id: e.entity_id, kind: 'gone', name: name(e), due: true }));
		}
	};
	return show.flatMap((kind) => find[kind]?.() ?? []);
}
