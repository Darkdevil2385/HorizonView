import type { CardDef } from '../types';
import { buttonFields, curveFields } from '../buttons/fields';
import { SHAPES } from '../buttons/shape';
import Card from './Card.svelte';

export default {
	type: 'device',
	name: 'Gerät',
	icon: 'mdi:toggle-switch-outline',
	help: 'Ein einzelnes Gerät: Licht, Schalter, Sensor, Schloss …',
	group: 'Steuern',
	words: 'pille bubble mushroom slider schieber kurve großer wert kachel entität licht schalter sensor schloss ventilator steckdose tile',
	component: Card,
	frame: false,
	compact: true,
	create: () => ({ entity: '' }),
	suggest: (id) => ({ entity: id }),
	fields: [
		...buttonFields.filter((f) => ['entity', 'name', 'icon', 'action', 'color', 'state', 'rules'].includes(f.key)),
		{ key: 'view', label: 'Form', hint: 'Beim Schieber wischst du über die ganze Kachel. Pillen haben für Klima, Rollo und Musik eigene Tasten.', type: 'select', options: SHAPES },
		...curveFields,
		{ key: 'slider', label: 'Regler für Helligkeit oder Rollo', type: 'toggle', on: true, when: (c) => !c.view }
	]
} satisfies CardDef as CardDef;
