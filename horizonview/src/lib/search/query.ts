import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone, isOn } from '$lib/ha/format';

/** Versteht kurze Fragen wie „offene Fenster“, „Licht Küche“ oder „was ist noch an“. Alles ohne Internet. */
export const plain = (s: string) => s.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

type Test = (e: HassEntity) => boolean;
const domain = (...list: string[]): Test => (e) => list.includes(domainOf(e.entity_id));
const cls = (kinds: string[], ...list: string[]): Test => (e) => kinds.includes(domainOf(e.entity_id)) && list.includes(String(e.attributes.device_class ?? ''));
const any = (...tests: Test[]): Test => (e) => tests.some((x) => x(e));

/** Geräteart nach Wortanfang, längere zuerst */
const KINDS: [RegExp, Test][] = [
	[/^(lichter|licht|lampen?|beleuchtung|lights?|lamps?)$/, domain('light')],
	[/^(fenstern?|windows?)$/, cls(['binary_sensor', 'cover'], 'window')],
	[/^(tueren|tuer|doors?)$/, any(cls(['binary_sensor'], 'door', 'opening'), domain('lock'))],
	[/^(tore?|garage|garagentor|garagentore|gates?)$/, any(cls(['cover'], 'garage', 'gate'), cls(['binary_sensor'], 'garage_door'))],
	[/^(rollos?|rolllaeden|rollladen|rolladen|jalousien?|markisen?|blinds?|shutters?|covers?)$/, (e) => domainOf(e.entity_id) === 'cover' && !['garage', 'gate'].includes(String(e.attributes.device_class ?? ''))],
	[/^(heizung(en)?|thermostate?|klima(anlagen?)?|heating|climate|thermostats?)$/, domain('climate')],
	[/^(schalter|steckdosen?|switch(es)?|sockets?|plugs?)$/, domain('switch', 'input_boolean')],
	[/^(musik|lautsprecher|boxen|fernseher|tv|music|speakers?|media)$/, domain('media_player')],
	[/^(kameras?|cameras?|cams?)$/, domain('camera')],
	[/^(schloss|schloesser|locks?)$/, domain('lock')],
	[/^(szenen?|scenes?)$/, domain('scene')],
	[/^(skripte?|scripts?)$/, domain('script')],
	[/^(personen|person|leute|wer|people)$/, domain('person')],
	[/^(batterien?|akkus?|batter(y|ies))$/, cls(['sensor', 'binary_sensor'], 'battery')],
	[/^(temperatur(en)?|temperatures?|warm|kalt)$/, cls(['sensor'], 'temperature')],
	[/^(feuchte|luftfeuchte|feuchtigkeit|humidity)$/, cls(['sensor'], 'humidity')],
	[/^(strom|leistung|verbrauch|power)$/, cls(['sensor'], 'power')],
	[/^(bewegung(en)?|bewegungsmelder|motion)$/, cls(['binary_sensor'], 'motion', 'occupancy', 'presence')],
	[/^(updates?|aktualisierung(en)?)$/, domain('update')],
	[/^(sauger|saugroboter|staubsauger|vacuums?)$/, domain('vacuum')],
	[/^(automation(en)?|automations?)$/, domain('automation')],
	[/^(ventilator(en)?|luefter|fans?)$/, domain('fan')]
];
const STATES: [RegExp, Test][] = [
	[/^(offene?[nrs]?|auf|geoeffnet|open(ed)?|unlocked)$/, (e) => e.state === 'open' || e.state === 'opening' || e.state === 'unlocked' || (domainOf(e.entity_id) === 'binary_sensor' && e.state === 'on' && /door|window|opening/.test(String(e.attributes.device_class ?? '')))],
	[/^(zu|geschlossene?[nrs]?|closed|locked|verriegelt)$/, (e) => e.state === 'closed' || e.state === 'locked' || (domainOf(e.entity_id) === 'binary_sensor' && e.state === 'off' && /door|window|opening/.test(String(e.attributes.device_class ?? '')))],
	[/^(an|ein|eingeschaltete?[nrs]?|laeuft|laufende?[nrs]?|aktive?[nrs]?|on|running|active)$/, (e) => !['person', 'device_tracker', 'automation', 'cover', 'lock'].includes(domainOf(e.entity_id)) && isOn(e)],
	[/^(aus|ausgeschaltete?[nrs]?|off)$/, (e) => e.state === 'off'],
	[/^(leere?[nrs]?|schwache?[nrs]?|low|empty|weak)$/, (e) => (domainOf(e.entity_id) === 'binary_sensor' ? e.state === 'on' : Number(e.state) < 20) && e.attributes.device_class === 'battery'],
	[/^(offline|unerreichbar|weg|kaputte?[nrs]?|unavailable|defekt)$/, (e) => e.state === 'unavailable'],
	[/^(zuhause|daheim|da|home)$/, (e) => e.state === 'home' && domainOf(e.entity_id) === 'person'],
	[/^(unterwegs|away)$/, (e) => e.state !== 'home' && domainOf(e.entity_id) === 'person']
];
/** Füllwörter, die nichts einschränken */
const SKIP = /^(alle|alles|im|in|der|die|das|den|dem|ist|sind|noch|gerade|zeig|zeige|mir|was|welche|the|all|are|is|which|what|show|me|still|und|and|of|at|geraete|devices)$/;

export interface Query {
	/** Wörter, die im Namen, Raum oder in der Kennung stehen müssen */
	words: string[];
	kind?: Test;
	state?: Test;
	/** Wort der Geräteart: Wer so heißt, steht vorn */
	near?: string;
}
/** `names`: Räume und Geräte im Haus. Ein Wort, das dort vorkommt, bleibt ein Suchwort. */
export function parse(text: string, taken: (word: string) => boolean = () => false): Query {
	const q: Query = { words: [] };
	for (const word of plain(text).replace(/[?!.,]/g, ' ').split(/\s+/).filter(Boolean)) {
		const kind = KINDS.find(([test]) => test.test(word))?.[1];
		const state = STATES.find(([test]) => test.test(word))?.[1];
		if (kind && !q.kind) [q.kind, q.near] = [kind, word];
		else if (state && !q.state && !taken(word)) q.state = state;
		else if (!SKIP.test(word)) q.words.push(word);
	}
	return q;
}
export interface Found {
	entity: HassEntity;
	name: string;
	area: string;
	rank: number;
}
export function search(q: Query, list: { entity: HassEntity; name: string; area: string; hidden?: boolean; minor?: boolean }[], limit = 40): Found[] {
	if (!q.words.length && !q.kind && !q.state) return [];
	const out: Found[] = [];
	for (const { entity, name, area, hidden, minor } of list) {
		if (hidden && !q.words.length) continue;
		if (q.kind && !q.kind(entity)) continue;
		if (q.state && !q.state(entity)) continue;
		// Ein Zustand ohne Geräteart meint Geräte, keine Messwerte und keine Einstellungen
		if (q.state && !q.kind && (minor || ['sensor', 'zone', 'sun', 'automation', 'update', 'script', 'scene'].includes(domainOf(entity.entity_id)) || (domainOf(entity.entity_id) === 'binary_sensor' && !/door|window|opening/.test(String(entity.attributes.device_class ?? ''))))) continue;
		const own = plain(name);
		const text = `${own} ${plain(area)} ${entity.entity_id}`;
		if (!q.words.every((w) => text.includes(w))) continue;
		const rank = (q.near && !own.includes(q.near) ? 1 : 0) + (own.startsWith(q.words[0] ?? '\0') ? 0 : 2) + (minor ? 6 : 0) + (isGone(entity) && !['scene', 'button', 'input_button', 'script'].includes(domainOf(entity.entity_id)) ? 5 : 0) + (domainOf(entity.entity_id) === 'sensor' || domainOf(entity.entity_id) === 'binary_sensor' ? 1 : 0);
		out.push({ entity, name, area, rank });
	}
	return out.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'de')).slice(0, limit);
}

/** Alles auf einmal: nur bei mehreren gleichartigen und nur, was ungefährlich ist */
export function groupAction(found: { entity: HassEntity }[]): { what: 'off' | 'on' | 'close' | 'open'; ids: string[] } | undefined {
	const list = found.map((f) => f.entity).filter((e) => !isGone(e));
	if (list.length < 2) return;
	const all = (...domains: string[]) => list.every((e) => domains.includes(domainOf(e.entity_id)));
	const ids = (test: Test) => list.filter(test).map((e) => e.entity_id);
	if (all('light', 'switch', 'fan', 'input_boolean')) {
		const lit = ids(isOn);
		return lit.length ? { what: 'off', ids: lit } : all('light') ? { what: 'on', ids: ids(() => true) } : undefined;
	}
	if (all('media_player')) {
		const loud = ids(isOn);
		return loud.length ? { what: 'off', ids: loud } : undefined;
	}
	// Tore öffnen und schließen sich nicht im Vorbeigehen
	if (all('cover') && !list.some((e) => ['garage', 'gate', 'door'].includes(String(e.attributes.device_class ?? '')))) {
		const up = ids((e) => e.state !== 'closed');
		return up.length ? { what: 'close', ids: up } : { what: 'open', ids: ids(() => true) };
	}
}
