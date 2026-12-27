import type { Config } from '$lib/types';
import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';
import { here } from '../device';
import FromHa from './FromHa.svelte';
import { colorKey, SOURCES } from './logic';
import { fromPrefs } from './prefs';
import { PARTS, SPANS } from './money';

/** Ansichten mit Gerätebildern zeigen zusätzliche Werte */
const money = (c: Config) => ((c.blocks ?? []) as string[]).includes('money');
const devices = (c: Config) => ['tiles', 'panels', 'classic'].includes(c.view as string);

const FOUND = 'Wird meist von selbst gefunden.';

export default {
	type: 'energy',
	name: 'Energiefluss',
	icon: 'mdi:lightning-bolt-outline',
	help: 'Solar, Akku, Netz und Verbrauch auf einen Blick',
	group: 'Energie',
	words: 'wechselrichter sma fronius huawei solaredge growatt enpal kosten ersparnis autarkie strom solar photovoltaik pv batterie netz einspeisung wallbox',
	component: Card,
	more: More,
	editor: FromHa,
	create: () => fromPrefs(ha.energy, here()) ?? ({
		solar: first('sensor', /(solar|pv).*(power|leistung)/) ?? '',
		gridIn: first('sensor', /(grid|netz).*(power|leistung|bezug)/) ?? '',
		home: first('sensor', /(house|haus|home).*(power|leistung|verbrauch|consumption)/) ?? ''
	}),
	fields: [
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Modern'], ['circles', 'Kreise'], ['tiles', 'Geräte'], ['panels', 'Geräte auf Kacheln'], ['classic', 'Geräte klassisch'], ['house', 'Haus']] },
		{ key: 'badges', label: 'Neben der Überschrift', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: ['share'], options: [['share', 'Eigener Strom gerade'], ['autarky', 'Autarkie heute'], ['cost', 'Kosten heute'], ['saving', 'Heute gespart'], ['price', 'Strompreis'], ['soc', 'Akkustand']] },
		{ key: 'blocks', label: 'Darunter zeigen', type: 'chips', start: ['extras', 'today'], options: [['extras', 'Einzelne Geräte'], ['today', 'Werte unter „Heute“'], ['money', 'Kosten und Ersparnis']] },
		{ key: 'moneySpan', label: 'Kosten und Ersparnis für', type: 'select', options: SPANS.map(([key, name]) => [key === 'today' ? '' : key, name]), when: money },
		{ key: 'moneyParts', label: 'Davon zeigen', type: 'chips', start: ['cost', 'saving', 'earning', 'autarky'], options: PARTS.map(([key, name]) => [key, name]), when: money },
		{ key: 'solar', label: 'Solarleistung', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'solarMore', label: 'Weitere Solaranlagen', hint: 'Zählen zur Solarleistung dazu.', type: 'entities', domains: ['sensor'], class: 'power', advanced: true },
		{ key: 'gridIn', label: 'Netzbezug', hint: 'Oder ein Sensor, der bei Einspeisung ins Minus geht.', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'gridOut', label: 'Einspeisung', hint: 'Nur, wenn du dafür einen eigenen Sensor hast.', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'home', label: 'Verbrauch', hint: 'Leer: wird aus den anderen berechnet.', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'battery', label: 'Akkuleistung', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'batterySign', label: 'Ein positiver Wert heißt', type: 'select', options: [['charge', 'Akku lädt'], ['discharge', 'Akku entlädt']], when: (c) => Boolean(c.battery) },
		{ key: 'soc', label: 'Akkustand', type: 'entity', domains: ['sensor'], class: 'battery' },
		{ key: 'wallbox', label: 'Wallbox', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'heatpump', label: 'Wärmepumpe', type: 'entity', domains: ['sensor'], class: 'power' },
		{
			key: 'extras',
			label: 'Einzelne Geräte',
			type: 'list',
			item: 'Gerät',
			fields: [
				{ key: 'entity', label: 'Sensor', type: 'entity', domains: ['sensor'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' }
			]
		},
		{ key: 'solarToday', label: 'Erzeugung heute', type: 'entity', domains: ['sensor'], class: 'energy', hint: FOUND },
		{ key: 'homeToday', label: 'Verbrauch heute', type: 'entity', domains: ['sensor'], class: 'energy', hint: FOUND },
		{ key: 'gridToday', label: 'Netzbezug heute', type: 'entity', domains: ['sensor'], class: 'energy', hint: FOUND },
		{ key: 'price', label: 'Fester Strompreis', hint: 'Leer: HorizonView nimmt deinen Preissensor, z. B. von Tibber.', type: 'number', min: 0, max: 200, step: 0.1, unit: 'ct' },
		{ key: 'feed', label: 'Vergütung für Einspeisung', type: 'number', min: 0, max: 100, step: 0.01, unit: 'ct' },
		{ key: 'outToday', label: 'Einspeisung heute', hint: FOUND, type: 'entity', domains: ['sensor'], class: 'energy', advanced: true },
		{ key: 'chargedToday', label: 'Akku geladen heute', hint: FOUND, type: 'entity', domains: ['sensor'], class: 'energy', advanced: true },
		{ key: 'usedToday', label: 'Akku entladen heute', hint: FOUND, type: 'entity', domains: ['sensor'], class: 'energy', advanced: true },
		{ key: 'costToday', label: 'Kosten heute', hint: FOUND, type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'priceNow', label: 'Preissensor', hint: FOUND, type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'wallboxStatus', label: 'Status der Wallbox', type: 'entity', domains: ['sensor', 'binary_sensor'], when: (c) => devices(c) && Boolean(c.wallbox) },
		{ key: 'inverter', label: 'Wechselrichter', hint: 'Öffnet sich beim Antippen des Geräts in der Mitte.', type: 'entity', domains: ['sensor'], when: devices },
		{ key: 'today', label: 'Werte unter „Heute“', type: 'entities', domains: ['sensor'] },
		{
			key: 'facts',
			label: 'Werte im Fenster',
			hint: 'Leer: HorizonView sucht sie bei deinen Geräten. Auch Schalter und Knöpfe der Wallbox gehen hier.',
			type: 'list',
			item: 'Wert',
			advanced: true,
			fields: [
				{ key: 'group', label: 'Gehört zu', type: 'select', options: [['', 'Bitte wählen'], ['solar', 'Solar'], ['grid', 'Netz'], ['battery', 'Akku'], ['home', 'Haus'], ['wallbox', 'Wallbox'], ['cost', 'Kosten']] },
				{ key: 'entity', label: 'Sensor oder Schalter', type: 'entity' },
				{ key: 'name', label: 'Name', type: 'text' }
			]
		},
		{ key: 'capacity', label: 'Größe des Akkus, als er neu war', type: 'number', min: 1, max: 60, unit: 'kWh', advanced: true, when: (c) => Boolean(c.battery) },
		...SOURCES.map(([key, name]) => ({ key: colorKey(key), label: `Farbe ${name}`, type: 'color' as const, advanced: true })),
		{ key: 'motion', label: 'Bewegte Leitungen', type: 'toggle', on: true, advanced: true },
		{ key: 'limit', label: 'Kleine Leistungen ignorieren bis', type: 'number', min: 0, max: 500, step: 5, start: 15, unit: 'W', advanced: true },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Energie', advanced: true }
	]
} satisfies CardDef as CardDef;
