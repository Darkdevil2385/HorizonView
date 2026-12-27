import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { find, first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

const wifi = (c: Config) => c.what !== 'text';
const GUEST = /gast|guest/;

export default {
	type: 'guest',
	name: 'Gäste-WLAN',
	icon: 'mdi:wifi-star',
	help: 'QR-Code fürs WLAN: Besucher scannen ihn und sind verbunden. Geht auch für Links.',
	group: 'Haushalt',
	words: 'wlan wifi gast gäste qr code qrcode passwort internet besuch link',
	component: Card,
	more: More,
	compact: true,
	create: () => ({ switch: find('switch', GUEST).find((id) => /wlan|wifi|wi_fi/.test(id)), image: first('image', /(gast|guest).*(wlan|wifi|wi_fi|qr)|(wlan|wifi|wi_fi|qr).*(gast|guest)/) }),
	fields: [
		{ key: 'what', label: 'Inhalt', type: 'select', options: [['', 'WLAN'], ['text', 'Link oder Text']] },
		{ key: 'text', label: 'Link oder Text', type: 'text', placeholder: 'https://…', long: true, when: (c) => !wifi(c) },
		{ key: 'ssid', label: 'Name des WLANs', hint: 'Genau so geschrieben, wie er am Handy steht.', type: 'text', when: wifi },
		{ key: 'password', label: 'Passwort', hint: 'Nimm nur das Gäste-WLAN. Das Passwort steht im Dashboard, jeder angemeldete Benutzer kann es dort lesen.', type: 'text', when: wifi },
		{ key: 'security', label: 'Verschlüsselung', type: 'select', options: [['', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'Ohne Passwort']], when: wifi, advanced: true },
		{ key: 'hidden', label: 'WLAN ist unsichtbar', type: 'toggle', when: wifi, advanced: true },
		{ key: 'image', label: 'QR-Code vom Router', hint: 'Manche Router, z. B. die FRITZ!Box, liefern den Code als Bild. Dann brauchst du kein Passwort einzutragen.', type: 'entity', domains: ['image'], when: wifi },
		{ key: 'switch', label: 'Schalter für das Gäste-WLAN', type: 'entity', domains: ['switch', 'input_boolean'], when: wifi },
		{ key: 'clients', label: 'Verbundene Geräte', type: 'entity', domains: ['sensor'], when: wifi, advanced: true },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Code mit Name'], ['code', 'Nur der Code'], ['button', 'Knopf, Code beim Antippen']] },
		{ key: 'show', label: 'Passwort zeigen', type: 'select', options: [['', 'Beim Antippen'], ['always', 'Immer'], ['never', 'Nie']], when: wifi },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'note', label: 'Text darunter', type: 'text', placeholder: 'Willkommen!' },
		{ key: 'dots', label: 'Muster', type: 'select', options: [['', 'Eckig'], ['round', 'Rund']], advanced: true }
	]
} satisfies CardDef as CardDef;
