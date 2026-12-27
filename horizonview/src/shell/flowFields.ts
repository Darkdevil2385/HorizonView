import type { Field } from '$cards/types';
import { DO, sayStart, sayStep, type Start, type Step } from '$lib/flows';
import { nameOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import { ruleText } from '$lib/states';

const name = (id: string) => nameOf(ha.get(id), id);

/** Eingaben für einen Ablauf. `receivers`: wem Home Assistant Nachrichten schicken kann. */
export const flowFields = (receivers: [string, string][] = []): Field[] => [
	{ key: 'name', label: 'Name', type: 'text', placeholder: 'Gute Nacht' },
	{
		key: 'starts', label: 'Wann?', hint: 'Bei mehreren reicht eines. Ohne Angabe startest du den Ablauf von Hand.', type: 'list', item: 'Auslöser', say: (s) => sayStart(s as Start, name, (r) => ruleText(r, ha.get(r.entity), r.entity)), create: () => ({ type: 'time', at: '22:00' }),
		fields: [
			{ key: 'type', label: 'Auslöser', type: 'select', options: [['time', 'Uhrzeit'], ['sunset', 'Sonnenuntergang'], ['sunrise', 'Sonnenaufgang'], ['state', 'Ein Gerät ändert sich'], ['away', 'Alle sind gegangen'], ['home', 'Der Erste kommt nach Hause']] },
			{ key: 'at', label: 'Um', type: 'time', when: (c) => (c.type ?? 'time') === 'time' },
			{ key: 'shift', label: 'Versatz', hint: 'Mit Minus: davor', type: 'number', min: -240, max: 240, step: 5, start: 0, unit: 'min', when: (c) => c.type === 'sunset' || c.type === 'sunrise' },
			{ key: 'entity', label: 'Gerät', type: 'entity', when: (c) => c.type === 'state' },
			{ key: 'is', label: 'Wenn es so wird', type: 'condition', on: true, trigger: true, when: (c) => c.type === 'state' },
			{ key: 'for', label: 'Und so bleibt für', type: 'number', min: 0, max: 1440, start: 0, unit: 'min', when: (c) => c.type === 'state' }
		]
	},
	{
		key: 'steps', label: 'Dann?', hint: 'Läuft von oben nach unten.', type: 'list', item: 'Schritt', say: (s) => sayStep(s as Step, name), create: () => ({ type: 'device', to: 'on' }),
		fields: [
			{ key: 'type', label: 'Was passiert', type: 'select', options: [['device', 'Geräte steuern'], ['scene', 'Szene oder Skript starten'], ['temperature', 'Temperatur einstellen'], ['notify', 'Nachricht schicken'], ['wait', 'Warten']] },
			{ key: 'to', label: 'Aktion', type: 'select', options: Object.entries(DO).map(([id, x]) => [id, x.name]), when: (c) => (c.type ?? 'device') === 'device' },
			// Je Aktion eine eigene Auswahl, damit nur passende Geräte erscheinen
			...Object.entries(DO).map(([id, x]): Field => ({ key: 'entities', label: 'Geräte', type: 'entities', domains: x.domains, when: (c) => (c.type ?? 'device') === 'device' && (c.to ?? 'on') === id })),
			{ key: 'level', label: 'Helligkeit der Lampen', hint: 'Leer: wie zuletzt', type: 'number', min: 1, max: 100, step: 5, unit: '%', when: (c) => (c.type ?? 'device') === 'device' && (c.to ?? 'on') === 'on' },
			{ key: 'entity', label: 'Szene oder Skript', type: 'entity', domains: ['scene', 'script'], when: (c) => c.type === 'scene' },
			{ key: 'entities', label: 'Klimageräte', type: 'entities', domains: ['climate'], when: (c) => c.type === 'temperature' },
			{ key: 'temperature', label: 'Temperatur', type: 'number', min: 4, max: 35, step: 0.5, start: 20, unit: '°C', when: (c) => c.type === 'temperature' },
			{ key: 'service', label: 'An wen', type: 'select', options: [['', 'Meldung in Home Assistant'], ...receivers], when: (c) => c.type === 'notify' },
			{ key: 'title', label: 'Titel', type: 'text', when: (c) => c.type === 'notify' },
			{ key: 'text', label: 'Text', type: 'text', long: true, when: (c) => c.type === 'notify' },
			{ key: 'minutes', label: 'So lange', type: 'number', min: 0.5, max: 1440, step: 0.5, start: 1, unit: 'min', when: (c) => c.type === 'wait' }
		]
	},
	{ key: 'days', label: 'Nur an diesen Tagen', type: 'chips', options: [['workday', 'Unter der Woche'], ['weekend', 'Am Wochenende'], ['mon', 'Mo'], ['tue', 'Di'], ['wed', 'Mi'], ['thu', 'Do'], ['fri', 'Fr'], ['sat', 'Sa'], ['sun', 'So']], advanced: true },
	{ key: 'from', label: 'Nur ab', type: 'time', advanced: true },
	{ key: 'to', label: 'Nur bis', type: 'time', advanced: true },
	{ key: 'who', label: 'Anwesenheit', type: 'select', options: [['', 'Egal'], ['home', 'Jemand ist da'], ['away', 'Niemand ist da']], advanced: true },
	{ key: 'sun', label: 'Sonne', type: 'select', options: [['', 'Egal'], ['day', 'Bei Tageslicht'], ['night', 'Im Dunkeln']], advanced: true },
	{
		key: 'only', label: 'Nur wenn', hint: 'Alle Bedingungen müssen stimmen.', type: 'list', item: 'Bedingung', advanced: true,
		fields: [
			{ key: 'entity', label: 'Gerät', type: 'entity' },
			{ key: 'is', label: 'Bedingung', type: 'condition', on: true }
		]
	}
];
