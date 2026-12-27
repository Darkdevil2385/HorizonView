import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import DefaultSource from './DefaultSource.svelte';
import IdleImages from './IdleImages.svelte';
import More from './More.svelte';
import { PARTS, SHOW } from './parts';
import { BRANDS, GROUPS, KEY_LOOK } from './remotes';
import { t } from '$lib/i18n';

const KEY_OPTIONS: [string, string][] = [['', 'Zusätzliche Taste'], ...Object.entries(KEY_LOOK).map(([key, [, label]]): [string, string] => [key, label])];

export default {
	type: 'media',
	name: 'Medien',
	icon: 'mdi:play-box-outline',
	help: 'Fernseher und Musik steuern. Zeigt von selbst, was gerade läuft.',
	group: 'Medien',
	words: 'fernseher tv musik lautsprecher spotify player film receiver apple tv samsung lg sony philips panasonic roku kodi sonos fernbedienung',
	component: Card,
	more: More,
	frame: false,
	create: () => ({ sources: find('media_player').slice(0, 3).map((entity) => ({ entity })) }),
	suggest: (id, domain) => (domain === 'media_player' ? { sources: [{ entity: id }] } : undefined),
	fields: [
		{
			key: 'sources',
			label: 'Geräte',
			hint: 'Die Karte zeigt von selbst das Gerät, auf dem etwas läuft.',
			type: 'list',
			item: 'Gerät',
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity', domains: ['media_player'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'kind', label: 'Art', type: 'select', options: [['', 'Automatisch'], ['android_tv', 'Android TV'], ['skyq', 'Sky Q'], ['spotify', 'Spotify'], ['jellyfin', 'Jellyfin'], ['playstation', 'PlayStation']], advanced: true },
				{ key: 'status', label: 'Läuft oder Pause steht bei', hint: 'Meist leer lassen. Android TV Remote meldet nur die offene App. Ist der Stick auch über ADB eingebunden, findet die Karte ihn selbst.', type: 'entity', domains: ['media_player'], advanced: true },
				{ key: 'audio', label: 'Ton läuft über', hint: 'z. B. dein Receiver. Leer: über das Gerät selbst.', type: 'entity', domains: ['media_player'], advanced: true },
				{ key: 'remote', label: 'Fernbedienung über', hint: 'Meist leer lassen, die Karte findet sie selbst. Nötig z. B. bei Harmony oder Broadlink.', type: 'entity', domains: ['remote'], advanced: true },
				{ key: 'brand', label: 'Marke der Fernbedienung', type: 'select', options: [['', 'Automatisch'], ...Object.entries(BRANDS).map(([id, b]): [string, string] => [id, b.name])], advanced: true },
				{
					key: 'keys', label: 'Eigene Tasten', hint: 'Eine Taste ersetzen oder neue dazunehmen. Sie schickt einen Befehl oder startet z. B. ein Skript.', type: 'list', item: 'Taste', advanced: true,
					say: (k) => k.name || (k.key ? t(KEY_OPTIONS.find(([id]) => id === k.key)?.[1] ?? '') : '') || k.command || '',
					fields: [
						{ key: 'key', label: 'Taste', type: 'select', options: KEY_OPTIONS },
						{ key: 'name', label: 'Name', type: 'text' },
						{ key: 'icon', label: 'Symbol', type: 'icon' },
						{ key: 'command', label: 'Befehl', hint: 'So wie ihn die Fernbedienung in Home Assistant kennt. Mehrere mit Komma trennen.', type: 'text', placeholder: 'KEY_HOME' },
						{ key: 'device', label: 'Gerät in der Fernbedienung', hint: 'Nur bei Harmony und Broadlink', type: 'text', when: (k) => Boolean(k.command) },
						{ key: 'entity', label: 'Oder das hier schalten', type: 'entity', domains: ['script', 'scene', 'button', 'input_button', 'switch', 'light', 'input_boolean'] }
					]
				}
			]
		},
		{ key: 'source', label: 'Standard-Gerät', hint: 'Dieses zeigt die Karte, wenn nirgends etwas läuft.', type: 'custom', component: DefaultSource },
		{ key: 'fixed', label: 'Immer das Standard-Gerät zeigen', type: 'toggle' },
		{ key: 'show', label: 'Was die Karte zeigt', hint: 'Bei wenig Platz fällt das Unwichtigste von selbst weg. Alles Weitere steht im Fenster, das beim Antippen aufgeht.', type: 'chips', options: PARTS, start: SHOW },
		{ key: 'pad', label: 'Tasten im Fenster', hint: 'Diese sind immer zu sehen. Alle übrigen stehen unter „Mehr Tasten“.', type: 'chips', options: GROUPS.map(([id, label]): [string, string] => [id, label]), start: [], advanced: true },
		{ key: 'tone', label: 'Klang und Gruppe im Fenster', hint: 'Bass, Höhen, Nachtmodus und Mitspieler, z. B. bei Sonos', type: 'toggle', on: true, advanced: true },
		{ key: 'volumeStyle', label: 'Lautstärke', type: 'select', options: [['', 'Leiser und lauter'], ['slider', 'Schieber']], when: (c) => !c.show || c.show.includes('volume') },
		{ key: 'tint', label: 'Farbe aus dem Bild nehmen', hint: 'Knöpfe und Laufzeit passen dann zum Cover oder Film.', type: 'toggle' },
		{ key: 'art', label: 'Filmbilder und Cover laden', hint: 'Aus: Es bleibt immer beim Hintergrund darunter.', type: 'toggle', on: true },
		{ key: 'idle', label: 'Hintergrund ohne Filmbild', type: 'custom', component: IdleImages },
		{ key: 'blur', label: 'Unschärfe am Rand', hint: '0: keine, 100: das ganze Bild', type: 'number', min: 0, max: 100, step: 5, start: 0, unit: '%' },
		{ key: 'receiver', label: 'Verstärker', hint: 'Ist er aus, zeigt die Karte „Aus“.', type: 'entity', domains: ['media_player'], advanced: true },
		{ key: 'volume', label: 'Eigener Lautstärkeregler', type: 'entity', domains: ['number', 'input_number', 'media_player'], advanced: true },
		{ key: 'turnOn', label: 'Zum Einschalten', hint: 'z. B. ein Skript, das Fernseher und Verstärker zusammen einschaltet. Leer: das Gerät selbst.', type: 'entity', domains: ['script', 'scene', 'switch', 'input_boolean', 'button', 'media_player', 'remote'], advanced: true },
		{ key: 'turnOff', label: 'Zum Ausschalten', type: 'entity', domains: ['script', 'scene', 'switch', 'input_boolean', 'button', 'media_player', 'remote'], advanced: true },
		{ key: 'titles', label: 'Titel vom Stick lesen', hint: 'Manche Apps, z. B. waipu, verraten den Titel nur dem Stick selbst. Braucht ADB, fragt alle 30 Sekunden.', type: 'toggle', on: true, advanced: true },
		{ key: 'icons', label: 'App-Logo zeigen', type: 'toggle', on: true, advanced: true },
		{ key: 'logos', label: 'Ordner mit App-Logos', hint: 'Dateien wie netflix.png oder Disney.svg', type: 'text', placeholder: '/local/streamlogos/', advanced: true },
		{ key: 'attributes', label: 'Technische Werte zeigen', hint: 'Hilft, wenn ein Titel oder Bild fehlt', type: 'toggle', advanced: true }
	]
} satisfies CardDef as CardDef;
