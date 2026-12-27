import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { findNetwork, pick } from './logic';

export default {
	type: 'network',
	name: 'Server und Netzwerk',
	icon: 'mdi:server-network',
	help: 'Auslastung, Internet-Tempo und welche Geräte erreichbar sind',
	group: 'Haushalt',
	words: 'server netzwerk nas proxmox unifi fritzbox synology qnap asus glances portainer router cpu ram festplatte ping speedtest wlan internet docker',
	component: Card,
	pick,
	create: () => findNetwork(ha.all()),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Server und Netzwerk' },
		{
			key: 'load', label: 'Auslastung', hint: 'Sensoren in Prozent, z. B. Prozessor, Speicher und Festplatte', type: 'list', item: 'Balken',
			fields: [
				{ key: 'entity', label: 'Sensor', type: 'entity', domains: ['sensor'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'warn', label: 'Gelb ab', type: 'number', min: 1, max: 100, start: 75, unit: '%' },
				{ key: 'bad', label: 'Rot ab', type: 'number', min: 1, max: 100, start: 90, unit: '%' }
			]
		},
		{ key: 'values', label: 'Werte', hint: 'z. B. Download, Upload, Ping, Temperatur oder Laufzeit', type: 'entities', domains: ['sensor', 'binary_sensor', 'update'] },
		{ key: 'reach', label: 'Erreichbare Geräte', type: 'entities', domains: ['binary_sensor', 'device_tracker', 'switch', 'sensor'] },
		{ key: 'only', label: 'Nur zeigen, was fehlt', hint: 'Ist alles erreichbar, steht dort eine Zeile.', type: 'toggle', when: (c) => Boolean(c.reach?.length) },
		{
			key: 'buttons', label: 'Knöpfe', hint: 'z. B. Neustart. Es wird immer nachgefragt. Schalter leuchten, wenn sie an sind.', type: 'list', item: 'Knopf', advanced: true,
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity', domains: ['button', 'script', 'switch', 'input_button'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' }
			]
		}
	]
} satisfies CardDef as CardDef;
