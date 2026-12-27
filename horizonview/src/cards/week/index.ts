import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'week',
	name: 'Wochenplan',
	icon: 'mdi:calendar-week',
	help: 'Heizung, Licht und Steckdosen nach Uhrzeit, für jeden Tag mit dem Finger gezeichnet',
	group: 'Steuern',
	words: 'zeitplan heizplan heizung nachtabsenkung thermostat zeitschaltuhr woche programm scheduler uhrzeit automatisch',
	component: Card,
	more: More,
	create: () => ({ entities: find('climate').slice(0, 1) }),
	suggest: (id, domain) => (domain === 'climate' ? { entities: [id] } : undefined),
	fields: [
		{ key: 'entities', label: 'Geräte', hint: 'Heizung, Licht, Steckdose, Schalter oder Ventilator. Den Plan zeichnest du, wenn du auf der fertigen Karte darauf tippst.', type: 'entities', domains: ['climate', 'light', 'switch', 'input_boolean', 'fan', 'humidifier'] },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Wochenplan' },
		{ key: 'view', label: 'Ansicht', hint: 'Automatisch zeigt bei einem Gerät die Woche, bei mehreren nur heute.', type: 'select', options: [['', 'Automatisch'], ['week', 'Ganze Woche'], ['today', 'Nur heute']] },
		{ key: 'switch', label: 'Schalter zum Pausieren', type: 'toggle', on: true },
		{ key: 'color', label: 'Farbe', hint: 'Leer: nach Temperatur oder Helligkeit', type: 'color' },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
