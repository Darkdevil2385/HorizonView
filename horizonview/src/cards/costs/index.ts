import type { Config } from '$lib/types';
import { findAll, houseFields, labelOf } from '../energy/consumers.svelte';
import Setup from '../energy/Setup.svelte';
import { deviceFields } from '../split';
import type { CardDef } from '../types';
import { SPANS } from '../usage/logic';
import Card from './Card.svelte';
import More from './More.svelte';

const own = (c: Config) => Boolean(c.own);

export default {
	type: 'costs',
	name: 'Kosten je Gerät',
	icon: 'mdi:cash-multiple',
	help: 'Welches Gerät wie viel Strom braucht und was es kostet, das teuerste zuerst',
	group: 'Energie',
	words: 'stromfresser stromkosten verbrauch gerät steckdose rangliste teuer standby euro kwh watt tibber preis',
	component: Card,
	more: More,
	editor: Setup,
	create: () => {
		const { house, devices } = findAll();
		return { ...house, devices };
	},
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Kosten je Gerät' },
		{ key: 'devices', label: 'Geräte', type: 'list', item: 'Gerät', say: labelOf, fields: deviceFields },
		{ key: 'price', label: 'Fester Strompreis', hint: 'Leer: HorizonView nimmt den Preissensor von Tibber und rechnet jede Stunde mit ihrem Preis. Einen anderen wählst du unter „Weitere Einstellungen“.', type: 'number', min: 0, max: 200, step: 0.1, unit: 'ct' },
		{ key: 'own', label: 'Eigener Solarstrom', hint: 'Braucht Verbrauch und Netzbezug des Hauses, siehe „Weitere Einstellungen“.', type: 'select', options: [['', 'Zählt wie Netzstrom'], ['free', 'Kostet nichts'], ['feed', 'Kostet die entgangene Vergütung']] },
		{ key: 'feed', label: 'Vergütung für Einspeisung', type: 'number', min: 0, max: 100, step: 0.01, unit: 'ct', when: (c) => c.own === 'feed' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Rangliste mit Balken'], ['ring', 'Ring']] },
		{ key: 'show', label: 'Bei jedem Gerät zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: [['kwh', 'Verbrauch'], ['share', 'Anteil'], ['change', 'Mehr oder weniger als davor'], ['watts', 'Leistung gerade']], start: ['kwh', 'change'] },
		{ key: 'span', label: 'Zeitraum am Anfang', type: 'select', options: [['', 'Monat'], ['day', 'Tag'], ['week', 'Woche'], ['year', 'Jahr']] },
		{ key: 'spans', label: 'Zeiträume zum Umschalten', hint: 'Ohne Auswahl alle', type: 'chips', options: SPANS },
		{ key: 'max', label: 'Höchstens zeigen', hint: 'Der Rest steht im Fenster.', type: 'number', min: 1, max: 40, start: 6 },
		{ key: 'zero', label: 'Auch Geräte ohne Verbrauch', type: 'toggle', advanced: true },
		...houseFields('priceNow', 'homeToday', 'gridToday').map((f) => (f.key === 'priceNow' ? f : { ...f, when: own })),
		{ key: 'currency', label: 'Währung', type: 'text', placeholder: '€', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
