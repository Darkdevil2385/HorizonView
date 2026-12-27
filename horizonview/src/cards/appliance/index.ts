import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { first, siblings } from '../find';
import Card from './Card.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { here } from '../device';
import { pick } from './find';
import { KIND, NAMES, RUNS_FROM, wattsOf } from './logic';

/** Ohne Geräteliste: Aus einem Sensor die übrigen finden, alle beginnen mit demselben Namen */
export function detect(id: string): Config {
	const word = KIND.exec(id)?.[0] ?? id.split('.')[1].split('_')[0];
	const local = id.split('.')[1];
	const all = siblings(local.slice(0, local.indexOf(word) + word.length));
	const pick = (test: RegExp) => all.find((x) => test.test(x)) ?? '';
	const [, name, icon] = NAMES.find(([test]) => test.test(id))!;
	return {
		name,
		icon,
		state: pick(/^sensor\..*(betriebszustand|operation_state|status|state)$/) || id,
		end: pick(/^sensor\..*(endzeit|end_time|finish|remaining|restzeit|ende$)/),
		program: pick(/^select\..*(ausgewahltes_programm|selected_program|programm?$)/),
		power: pick(/^switch\..*(einschalter|power|waschmaschine$)/),
		pause: pick(/^button\..*paus/),
		stop: pick(/^button\..*stop/),
		options: all.filter((x) => /^select\..*(temperatur|schleuder|spin)/.test(x))
	};
}

export default {
	type: 'appliance',
	name: 'Haushaltsgerät',
	icon: 'mdi:washing-machine',
	help: 'Waschmaschine, Trockner oder Geschirrspüler mit Restzeit. Auch mit einer Steckdose, die den Strom misst.',
	group: 'Haushalt',
	words: 'waschmaschine trockner spülmaschine backofen home connect bosch siemens miele lg samsung restzeit steckdose',
	component: Card,
	pick,
	create: () => {
		const best = pick.find(here())[0];
		const id = best ? undefined : first('sensor', KIND);
		return best?.config ?? (id ? detect(id) : {});
	},
	suggest: (id) => {
		const device = ha.registry.get(id)?.device_id;
		return pick.find(here()).find((f) => f.device === device)?.config ?? (KIND.test(id) ? detect(id) : undefined);
	},
	fields: [
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'state', label: 'Status', hint: 'Ohne smartes Gerät geht auch eine Steckdose mit Strommessung: Wähle ihren Sensor für die Leistung.', type: 'entity', domains: ['sensor', 'binary_sensor'] },
		{ key: 'runFrom', label: 'Gilt als laufend ab', hint: 'Zieht das Gerät weniger, zeigt die Karte „Bereit“.', type: 'number', min: 1, max: 500, start: RUNS_FROM, unit: 'W', when: (c) => wattsOf(ha.get(c.state)) !== undefined },
		{ key: 'end', label: 'Endzeit oder Restzeit', type: 'entity', domains: ['sensor', 'number'] },
		{ key: 'program', label: 'Programm', type: 'entity', domains: ['select', 'sensor'] },
		{ key: 'power', label: 'Ein/Aus-Schalter', type: 'entity', domains: ['switch'] },
		{ key: 'image', label: 'Bild', type: 'image', placeholder: '/local/waschmaschine.webp' },
		{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true },
		{ key: 'options', label: 'Weitere Einstellungen', hint: 'z. B. Temperatur und Drehzahl', type: 'entities', domains: ['select'], advanced: true },
		{ key: 'hints', label: 'Hinweise', hint: 'Erscheinen nur, wenn sie zutreffen, z. B. „Waschmittel niedrig“. Schalter wie die Kindersicherung stehen immer da.', type: 'entities', advanced: true },
		{ key: 'pause', label: 'Pause-Knopf', type: 'entity', domains: ['button'], advanced: true },
		{ key: 'stop', label: 'Stopp-Knopf', type: 'entity', domains: ['button'], advanced: true },
		{ key: 'endAlt', label: 'Zweiter Sensor für die Restzeit', type: 'entity', domains: ['sensor', 'number'], advanced: true }
	]
} satisfies CardDef as CardDef;
