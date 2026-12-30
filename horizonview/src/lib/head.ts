import type { HassEntity } from 'home-assistant-js-websocket';
import Receiver from '$cards/timer/Receiver.svelte';
import type { Field } from '$cards/types';
import { ha, type EntityEntry } from './ha/ha.svelte';
import { domainOf, isGone, isOn } from './ha/format';
import { works } from './hints/find';
import { SOUNDS } from './shared/sound';

/** Was die Kopfzeile ohne Auswahl zeigt */
export const HEAD_SHOW = ['weather', 'climate', 'search', 'quick'];
export const headFields: Field[] = [
	{ key: 'show', label: 'In der Kopfzeile', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: HEAD_SHOW, options: [['weather', 'Temperatur draußen'], ['climate', 'Temperatur drinnen'], ['persons', 'Personen'], ['open', 'Offene Fenster und Türen'], ['lights', 'Eingeschaltete Lichter'], ['active', 'Eingeschaltete Geräte'], ['locks', 'Offene Schlösser'], ['power', 'Stromverbrauch'], ['soc', 'Akkustand'], ['alarm', 'Alarmanlage'], ['values', 'Eigene Werte'], ['clock', 'Uhrzeit'], ['search', 'Suche'], ['quick', 'Schnellsteuerung'], ['announce', 'Durchsage'], ['assist', 'Assistent']] },
	{ key: 'persons', label: 'Diese Personen', hint: 'Leer: alle', type: 'entities', domains: ['person'], when: (c) => (c.show ?? HEAD_SHOW).includes('persons') },
	{ key: 'power', label: 'Sensor für den Stromverbrauch', hint: 'Leer: aus deiner Energie-Karte', type: 'entity', domains: ['sensor'], class: 'power', when: (c) => (c.show ?? HEAD_SHOW).includes('power') },
	{ key: 'soc', label: 'Sensor für den Akkustand', hint: 'Leer: aus deiner Energie-Karte', type: 'entity', domains: ['sensor'], class: 'battery', when: (c) => (c.show ?? HEAD_SHOW).includes('soc') },
	{
		key: 'values', label: 'Eigene Werte', type: 'list', item: 'Wert', when: (c) => (c.show ?? HEAD_SHOW).includes('values'),
		fields: [
			{ key: 'entity', label: 'Gerät', type: 'entity' },
			{ key: 'name', label: 'Name', hint: 'Leer: nur Symbol und Wert', type: 'text' },
			{ key: 'icon', label: 'Symbol', type: 'icon' }
		]
	},
	{ key: 'hide', label: 'Diese Geräte nicht mitzählen', hint: 'Bei offenen Fenstern und eingeschalteten Geräten', type: 'entities', when: (c) => ['open', 'lights', 'active', 'locks'].some((x) => (c.show ?? HEAD_SHOW).includes(x)) },
	{ key: 'hello', label: 'Begrüßung und Datum', type: 'toggle', on: true },
	{ key: 'theme', label: 'Knopf für Hell und Dunkel', type: 'toggle', on: true },
	{ key: 'timer', label: 'Knopf für Timer', hint: 'Läuft einer, steht dort die Restzeit.', type: 'toggle', on: true },
	{
		key: 'presets', label: 'Schnellwahl der Timer', hint: 'Antippen startet sofort. Leer: von 1 bis 60 Minuten', type: 'list', item: 'Timer', when: (c) => c.timer !== false,
		fields: [
			{ key: 'name', label: 'Name', hint: 'Leer: nur die Zeit', type: 'text' },
			{ key: 'minutes', label: 'Minuten', type: 'number', min: 0, max: 1439, start: 0 },
			{ key: 'seconds', label: 'Sekunden', type: 'number', min: 0, max: 59, start: 0, step: 5 },
			{ key: 'icon', label: 'Symbol', type: 'icon' },
			{ key: 'color', label: 'Farbe', type: 'color' }
		],
		create: () => ({ minutes: 5 })
	},
	{ key: 'voice', label: 'Gesprochene Timer zeigen', hint: 'Die du einem Sprachgerät von Home Assistant ansagst. Klingeln tut das Gerät selbst.', type: 'toggle', on: true, when: (c) => c.timer !== false && ha.ids().some((id) => domainOf(id) === 'timer_list') },
	{ key: 'sound', label: 'Klingelton der Timer', hint: 'Eine Timer-Karte mit eigenem Ton geht vor.', type: 'select', options: SOUNDS, when: (c) => c.timer !== false },
	{ key: 'volume', label: 'Lautstärke der Timer', type: 'number', min: 5, max: 100, start: 70, step: 5, unit: '%', when: (c) => c.timer !== false && c.sound !== 'none' },
	{ key: 'ring', label: 'So lange klingeln', type: 'number', min: 5, max: 600, start: 60, step: 5, unit: 's', when: (c) => c.timer !== false && c.sound !== 'none' },
	{ key: 'notify', label: 'Nachricht ans Handy', hint: 'Wenn ein Timer aus der Kopfzeile abläuft. Kommt auch an, wenn kein Dashboard offen ist.', type: 'custom', component: Receiver, when: (c) => c.timer !== false }
];
export const quickFields: Field[] = [
	{ key: 'pull', label: 'Vom oberen Rand herunterziehen', hint: 'Öffnet die Schnellsteuerung auf Handy und Tablet.', type: 'toggle', on: true },
	{ key: 'own', label: 'Jeder darf sich seine eigene zusammenstellen', hint: 'Sonst gilt für alle dieselbe. Schlösser und Tore fragen immer nach.', type: 'toggle', on: true }
];

type Entry = (id: string) => EntityEntry | undefined;
const usable = (all: HassEntity[], entry: Entry, hide: string[]) => all.filter((e) => !isGone(e) && !hide.includes(e.entity_id) && !entry(e.entity_id)?.hidden_by && !entry(e.entity_id)?.entity_category);

/** Offene Fenster, Türen und Tore */
export const openOnes = (all: HassEntity[], entry: Entry, hide: string[] = []): string[] =>
	usable(all, entry, hide)
		.filter((e) => {
			const kind = String(e.attributes.device_class ?? '');
			if (domainOf(e.entity_id) === 'binary_sensor') return e.state === 'on' && ['window', 'door', 'garage_door', 'opening'].includes(kind);
			return domainOf(e.entity_id) === 'cover' && ['garage', 'gate', 'door', 'window'].includes(kind) && e.state !== 'closed';
		})
		.map((e) => e.entity_id);

/** Was gerade Strom braucht. Gruppen zählen nicht, sonst wäre jede Lampe doppelt. Schalter nur, wenn es Steckdosen sind. */
export const activeOnes = (all: HassEntity[], entry: Entry, hide: string[] = []): string[] =>
	usable(all, entry, hide)
		.filter((e) => {
			const domain = domainOf(e.entity_id);
			if (Array.isArray(e.attributes.entity_id)) return false;
			if (domain === 'climate') return Boolean(works(e));
			if (domain === 'switch') return e.state === 'on' && e.attributes.device_class === 'outlet';
			if (domain === 'media_player') return ['playing', 'buffering', 'on', 'paused'].includes(e.state);
			return ['light', 'fan', 'humidifier', 'vacuum', 'lawn_mower'].includes(domain) && isOn(e);
		})
		.map((e) => e.entity_id);

/** Lampen, die gerade brennen. Gruppen zählen nicht, sonst wäre jede doppelt. */
export const lightsOn = (all: HassEntity[], entry: Entry, hide: string[] = []): string[] => activeOnes(all, entry, hide).filter((id) => domainOf(id) === 'light');
export const openLocks = (all: HassEntity[], entry: Entry, hide: string[] = []): string[] =>
	usable(all, entry, hide)
		.filter((e) => domainOf(e.entity_id) === 'lock' && e.state !== 'locked')
		.map((e) => e.entity_id);
