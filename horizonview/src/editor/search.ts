import type { HassEntity } from 'home-assistant-js-websocket';
import { ha } from '$lib/ha/ha.svelte';
import { domainOf, nameOf } from '$lib/ha/format';

const DOMAIN_WORDS: Record<string, string> = {
	light: 'licht lampe', switch: 'schalter steckdose', cover: 'rollo jalousie tor', climate: 'heizung klima thermostat', media_player: 'fernseher lautsprecher musik',
	lock: 'schloss tür', camera: 'kamera', person: 'person', calendar: 'kalender', weather: 'wetter', vacuum: 'sauger', scene: 'szene', script: 'skript', fan: 'ventilator lüfter',
	sensor: 'sensor wert', binary_sensor: 'melder kontakt', automation: 'automation', button: 'taste', input_boolean: 'helfer schalter'
};
const plain = (s: string) => s.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!);

export interface Hit {
	id: string;
	name: string;
	area: string;
	entity: HassEntity;
}

/** Sucht in Name, Kennung, Raum und deutscher Bezeichnung der Geräteart. Alle Wörter müssen vorkommen. */
export function searchEntities(query: string, domains?: string[], deviceClass?: string, limit = 50): Hit[] {
	const words = plain(query).split(/\s+/).filter(Boolean);
	const areas = new Map(ha.areas.map((a) => [a.area_id, a.name]));
	const hits: (Hit & { rank: number })[] = [];
	for (const entity of ha.all()) {
		const id = entity.entity_id;
		const domain = domainOf(id);
		if (domains?.length && !domains.includes(domain)) continue;
		const entry = ha.registry.get(id);
		if (entry?.hidden_by && !words.length) continue;
		const name = nameOf(entity, id);
		const area = areas.get(ha.area(id) ?? '') ?? '';
		const text = plain(`${name} ${id} ${area} ${DOMAIN_WORDS[domain] ?? ''}`);
		if (!words.every((w) => text.includes(w))) continue;
		const rank =
			(deviceClass && entity.attributes.device_class === deviceClass ? 0 : deviceClass ? 4 : 0) +
			(words.length && plain(name).startsWith(words[0]) ? 0 : 1) +
			(entry?.entity_category || entity.state === 'unavailable' ? 2 : 0);
		hits.push({ id, name, area, entity, rank });
	}
	return hits.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'de')).slice(0, limit);
}
