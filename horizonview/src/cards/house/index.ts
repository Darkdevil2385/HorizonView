import { nameOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import { find } from '../find';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import Editor from './Editor.svelte';
import { autoRooms } from './logic';

const drawn = (c: Config) => c.view !== 'picture';
const photo = (c: Config) => c.view === 'picture';
const covers = ['cover'];
/** Überschrift eines Eintrags: Name, Raum oder Gerät */
const say = (c: Config) => c.name || ha.areas.find((a) => a.area_id === c.area)?.name || (c.gate || c.entity ? nameOf(ha.get(c.gate || c.entity), c.gate || c.entity) : '');

export default {
	type: 'house',
	name: 'Hausansicht',
	icon: 'mdi:home-city-outline',
	help: 'Dein Haus lebt: Fenster leuchten, Rollos fahren, das Tor geht auf und draußen ist dein Wetter',
	group: 'Übersicht',
	words: 'haus grundriss fenster rollo garage wetter plan zimmer etage house floorplan',
	component: Card,
	editor: Editor,
	create: () => {
		const garage = ha.ids().find((id) => id.startsWith('cover.') && ['garage', 'gate'].includes(String(ha.get(id)?.attributes.device_class ?? '')));
		const door = find('lock', /haus|tür|tuer|door|front/)[0];
		return { rooms: autoRooms(ha.areas, ha.registry), ...(garage ? { garage } : {}), ...(door ? { door } : {}) };
	},
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Gezeichnetes Haus'], ['picture', 'Eigenes Bild']] },
		{ key: 'image', label: 'Bild deines Hauses', hint: 'Ein Foto oder Grundriss. Darauf legst du Fenster, Tore und Räume.', type: 'image', when: photo },
		{
			key: 'parts', label: 'Auf dem Bild', type: 'list', item: 'Teil', say, when: photo, create: () => ({ kind: 'window', x: 40, y: 40, w: 14, h: 12 }),
			fields: [
				{ key: 'kind', label: 'Was ist das', type: 'select', options: [['window', 'Fenster mit Licht und Rollo'], ['gate', 'Tor'], ['light', 'Lampe'], ['icon', 'Symbol eines Geräts'], ['room', 'Nur antippbar']] },
				{ key: 'area', label: 'Raum', type: 'area', when: (c) => ['window', 'room'].includes(c.kind) },
				{ key: 'entity', label: 'Gerät', type: 'entity', when: (c) => ['light', 'icon'].includes(c.kind) },
				{ key: 'gate', label: 'Tor', type: 'entity', domains: covers, when: (c) => c.kind === 'gate' },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'lights', label: 'Nur diese Lampen', type: 'entities', domains: ['light', 'switch'], when: (c) => c.kind === 'window', advanced: true },
				{ key: 'cover', label: 'Rollo', type: 'entity', domains: covers, when: (c) => c.kind === 'window', advanced: true },
				{ key: 'open', label: 'Fensterkontakt', type: 'entity', domains: ['binary_sensor'], when: (c) => c.kind === 'window', advanced: true }
			]
		},
		{ key: 'dark', label: 'Bild nachts abdunkeln', type: 'toggle', on: true, when: photo },
		{
			key: 'rooms', label: 'Räume', type: 'list', item: 'Raum', say, when: drawn, create: () => ({ floor: 'down' }),
			fields: [
				{ key: 'area', label: 'Raum', hint: 'Licht, Rollo und Fenster findet HorizonView darin selbst.', type: 'area' },
				{ key: 'floor', label: 'Stockwerk', type: 'select', options: [['down', 'Unten'], ['up', 'Oben'], ['roof', 'Dach']] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'lights', label: 'Nur diese Lampen', type: 'entities', domains: ['light', 'switch'], advanced: true },
				{ key: 'cover', label: 'Rollo', type: 'entity', domains: covers, advanced: true },
				{ key: 'open', label: 'Fensterkontakt', type: 'entity', domains: ['binary_sensor'], advanced: true },
				{ key: 'temperature', label: 'Temperatur', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true }
			]
		},
		{ key: 'garage', label: 'Garagentor', type: 'entity', domains: covers, when: drawn },
		{ key: 'door', label: 'Haustür', hint: 'Schloss oder Türkontakt', type: 'entity', domains: ['lock', 'binary_sensor'], when: drawn },
		{ key: 'car', label: 'Auto', hint: 'Standort oder Ladekabel. Das Auto steht da, wenn es zu Hause ist oder am Kabel hängt.', type: 'entity', domains: ['device_tracker', 'binary_sensor', 'person'], when: drawn },
		{ key: 'soc', label: 'Akkustand des Autos', type: 'entity', domains: ['sensor'], class: 'battery', when: (c) => drawn(c) && Boolean(c.car) },
		{ key: 'plug', label: 'Auto lädt', type: 'entity', domains: ['binary_sensor', 'sensor'], when: (c) => drawn(c) && Boolean(c.car), advanced: true },
		{ key: 'solar', label: 'Solaranlage auf dem Dach', hint: 'Sensor für die Leistung', type: 'entity', domains: ['sensor'], class: 'power', when: drawn },
		{ key: 'tap', label: 'Antippen eines Raums', type: 'select', options: [['', 'Geräte zeigen'], ['light', 'Licht schalten']] },
		{ key: 'names', label: 'Namen zeigen', type: 'toggle', on: true },
		{ key: 'temps', label: 'Temperaturen zeigen', type: 'toggle', on: true, when: drawn },
		{ key: 'weather', label: 'Wetter', hint: 'Leer: das Wetter des Dashboards', type: 'entity', domains: ['weather'], when: drawn, advanced: true },
		{ key: 'live', label: 'Wetter in Bewegung', type: 'toggle', on: true, when: drawn, advanced: true },
		{ key: 'wall', label: 'Farbe der Wände', type: 'color', when: drawn, advanced: true },
		{ key: 'roof', label: 'Farbe des Dachs', type: 'color', when: drawn, advanced: true }
	]
} satisfies CardDef as CardDef;
