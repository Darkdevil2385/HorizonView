import { ha } from '$lib/ha/ha.svelte';
import { devicesOf, nameOfDevice, type Home, type Pick } from '../device';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { findPrinters, ROLES } from './logic';

const all = () => findPrinters(ha.ids(), (id) => ha.registry.get(id)?.device_id, (id) => ha.registry.get(id)?.translation_key);
const among = (home: Home, ids: string[]) => findPrinters(ids, (id) => home.entry(id)?.device_id, (id) => home.entry(id)?.translation_key);
const pick: Pick = {
	keys: Object.keys(ROLES),
	from: (_, ids, home) => among(home, ids)[0] ?? {},
	find: (home) => [...devicesOf(home)].flatMap(([device, ids]) => among(home, ids).slice(0, 1).map((config) => ({ device, name: nameOfDevice(home.device(device)) || config.status, config })))
};
export default {
	type: 'printer',
	name: '3D-Drucker',
	icon: 'mdi:printer-3d',
	help: 'Fortschritt, Restzeit, Temperaturen und Kamera, dazu Pause und Abbrechen. Für Bambu Lab, Prusa, Creality, Elegoo, Anycubic, OctoPrint und Klipper, auch für Harzdrucker.',
	group: 'Haushalt',
	words: 'drucker 3d bambu octoprint klipper moonraker prusa creality elegoo anycubic harz resin print filament',
	component: Card,
	pick,
	create: () => all()[0] ?? { status: '' },
	suggest: (id) => all().find((c) => c.status === id),
	fields: [
		{ key: 'status', label: 'Status des Druckers', hint: 'Der Rest wird beim Anlegen selbst gefunden.', type: 'entity', domains: ['sensor'] },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'picture', label: 'Bild des Modells', type: 'entity', domains: ['image'] },
		{ key: 'camera', label: 'Kamera', type: 'entity', domains: ['camera'] },
		{ key: 'show', label: 'Bild zeigen', type: 'select', options: [['', 'Von selbst'], ['camera', 'Kamera'], ['picture', 'Modell'], ['off', 'Keins']] },
		{ key: 'progress', label: 'Fortschritt', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'left', label: 'Restzeit oder Ende', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'file', label: 'Name des Drucks', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'nozzle', label: 'Temperatur der Düse', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'bed', label: 'Temperatur des Druckbetts', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'chamber', label: 'Temperatur im Drucker', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'uv', label: 'Temperatur der UV-Lampe', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'vat', label: 'Temperatur im Harztank', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'layer', label: 'Aktuelle Schicht', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'layers', label: 'Schichten insgesamt', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'pause', label: 'Knopf Pause', type: 'entity', domains: [ROLES.pause[0], 'script'], advanced: true },
		{ key: 'resume', label: 'Knopf Weiter', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'stop', label: 'Knopf Abbrechen', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'light', label: 'Licht im Drucker', type: 'entity', domains: ['light', 'switch'], advanced: true },
		{ key: 'values', label: 'Weitere Werte', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
