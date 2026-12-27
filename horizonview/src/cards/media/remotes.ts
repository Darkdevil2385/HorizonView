import type { EntityEntry } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

/** Eine Taste, unabhängig von der Marke */
export type Key =
	| 'up' | 'down' | 'left' | 'right' | 'ok' | 'home' | 'back' | 'menu' | 'info' | 'guide' | 'source' | 'exit' | 'play' | 'stop' | 'rewind' | 'forward'
	| 'chup' | 'chdown' | 'red' | 'green' | 'yellow' | 'blue' | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type Call = [service: string, data: Record<string, unknown>, id: string];
type Keys = Partial<Record<Key, string>>;

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const digits = (name: (n: string) => string): Keys => Object.fromEntries(DIGITS.map((n) => [n, name(n)]));

export interface Brand {
	name: string;
	/** So heißt die Integration in Home Assistant */
	platforms: string[];
	/** Hat keine eigene Fernbedienung in Home Assistant, der Befehl geht an den Player */
	send?: (command: string) => [service: string, data: Record<string, unknown>];
	keys: Keys;
}
/** Tastennamen aus den Integrationen von Home Assistant */
export const BRANDS: Record<string, Brand> = {
	android: {
		name: 'Android TV', platforms: ['androidtv_remote'],
		keys: { up: 'DPAD_UP', down: 'DPAD_DOWN', left: 'DPAD_LEFT', right: 'DPAD_RIGHT', ok: 'DPAD_CENTER', home: 'HOME', back: 'BACK', menu: 'MENU', info: 'INFO', guide: 'GUIDE', stop: 'MEDIA_STOP', play: 'MEDIA_PLAY_PAUSE', rewind: 'MEDIA_REWIND', forward: 'MEDIA_FAST_FORWARD', chup: 'CHANNEL_UP', chdown: 'CHANNEL_DOWN', red: 'PROG_RED', green: 'PROG_GREEN', yellow: 'PROG_YELLOW', blue: 'PROG_BLUE', ...digits((n) => n) }
	},
	adb: {
		name: 'Fire TV (ADB)', platforms: ['androidtv'],
		send: (command) => ['androidtv.adb_command', { command: /^\d+$/.test(command) ? `input keyevent ${command}` : command }],
		keys: { up: '19', down: '20', left: '21', right: '22', ok: '23', home: '3', back: '4', menu: '82', info: '165', guide: '172', source: '178', stop: '86', play: '85', rewind: '89', forward: '90', chup: '166', chdown: '167', red: '183', green: '184', yellow: '185', blue: '186', ...digits((n) => String(7 + Number(n))) }
	},
	apple: {
		name: 'Apple TV', platforms: ['apple_tv'],
		keys: { up: 'up', down: 'down', left: 'left', right: 'right', ok: 'select', home: 'home', back: 'menu', play: 'play_pause', stop: 'stop', guide: 'guide', rewind: 'skip_backward', forward: 'skip_forward', chup: 'channel_up', chdown: 'channel_down' }
	},
	samsung: {
		name: 'Samsung', platforms: ['samsungtv', 'samsungtv_smart'],
		keys: { up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER', home: 'KEY_HOME', back: 'KEY_RETURN', menu: 'KEY_MENU', info: 'KEY_INFO', guide: 'KEY_GUIDE', source: 'KEY_SOURCE', exit: 'KEY_EXIT', stop: 'KEY_STOP', rewind: 'KEY_REWIND', forward: 'KEY_FF', chup: 'KEY_CHUP', chdown: 'KEY_CHDOWN', red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_CYAN', ...digits((n) => `KEY_${n}`) }
	},
	lg: {
		name: 'LG', platforms: ['webostv'],
		send: (button) => ['webostv.button', { button }],
		keys: { up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', ok: 'ENTER', home: 'HOME', back: 'BACK', menu: 'MENU', info: 'INFO', guide: 'GUIDE', exit: 'EXIT', chup: 'CHANNELUP', chdown: 'CHANNELDOWN', red: 'RED', green: 'GREEN', yellow: 'YELLOW', blue: 'BLUE', ...digits((n) => n) }
	},
	sony: {
		name: 'Sony', platforms: ['braviatv'],
		keys: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', ok: 'Confirm', home: 'Home', back: 'Return', menu: 'ActionMenu', info: 'Display', source: 'Input', exit: 'Exit', stop: 'Stop', rewind: 'Rewind', forward: 'Forward', chup: 'ChannelUp', chdown: 'ChannelDown', red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue', ...digits((n) => `Num${n}`) }
	},
	philips: {
		name: 'Philips', platforms: ['philips_js'],
		keys: { up: 'CursorUp', down: 'CursorDown', left: 'CursorLeft', right: 'CursorRight', ok: 'Confirm', home: 'Home', back: 'Back', menu: 'Options', info: 'Info', guide: 'TvGuide', source: 'Source', exit: 'Exit', play: 'PlayPause', stop: 'Stop', rewind: 'Rewind', forward: 'FastForward', chup: 'ChannelStepUp', chdown: 'ChannelStepDown', red: 'RedColour', green: 'GreenColour', yellow: 'YellowColour', blue: 'BlueColour', ...digits((n) => `Digit${n}`) }
	},
	panasonic: {
		name: 'Panasonic', platforms: ['panasonic_viera'],
		keys: { up: 'up', down: 'down', left: 'left', right: 'right', ok: 'enter', home: 'home', back: 'back', menu: 'NRC_MENU-ONOFF', info: 'NRC_INFO-ONOFF', guide: 'NRC_EPG-ONOFF', source: 'NRC_CHG_INPUT-ONOFF', exit: 'NRC_CANCEL-ONOFF', stop: 'NRC_STOP-ONOFF', rewind: 'NRC_REW-ONOFF', forward: 'NRC_FF-ONOFF', chup: 'NRC_CH_UP-ONOFF', chdown: 'NRC_CH_DOWN-ONOFF', red: 'NRC_RED-ONOFF', green: 'NRC_GREEN-ONOFF', yellow: 'NRC_YELLOW-ONOFF', blue: 'NRC_BLUE-ONOFF', ...digits((n) => `NRC_D${n}-ONOFF`) }
	},
	roku: {
		name: 'Roku', platforms: ['roku'],
		keys: { up: 'up', down: 'down', left: 'left', right: 'right', ok: 'select', home: 'home', back: 'back', info: 'info', play: 'play', rewind: 'reverse', forward: 'forward', chup: 'channel_up', chdown: 'channel_down' }
	},
	vizio: {
		name: 'Vizio', platforms: ['vizio'],
		keys: { up: 'up', down: 'down', left: 'left', right: 'right', ok: 'ok', home: 'home', back: 'back', menu: 'menu', info: 'info', source: 'next_input', exit: 'exit', rewind: 'reverse', forward: 'forward', chup: 'channel_up', chdown: 'channel_down' }
	},
	kodi: {
		name: 'Kodi', platforms: ['kodi'],
		send: (method) => ['kodi.call_method', { method }],
		keys: { up: 'Input.Up', down: 'Input.Down', left: 'Input.Left', right: 'Input.Right', ok: 'Input.Select', home: 'Input.Home', back: 'Input.Back', menu: 'Input.ContextMenu', info: 'Input.Info' }
	},
	sky: {
		name: 'Sky Q', platforms: ['skyq'],
		send: (keys) => ['media_player.play_media', { media_content_type: 'skyq', media_content_id: keys }],
		keys: { up: 'up', down: 'down', left: 'left', right: 'right', ok: 'select', home: 'home', back: 'backup', menu: 'sidebar', info: 'i', exit: 'dismiss', stop: 'stop', rewind: 'rewind', forward: 'fastforward', chup: 'channelup', chdown: 'channeldown', red: 'red', green: 'green', yellow: 'yellow', blue: 'blue', ...digits((n) => n) }
	},
	/** Harmony, Broadlink und andere: Hier lernt man die Befehle selbst an, die Karte kennt nur eigene Tasten */
	other: { name: 'Andere', platforms: [], keys: {} }
};
const brandOf = (platform: string | undefined) => Object.keys(BRANDS).find((b) => BRANDS[b].platforms.includes(platform ?? ''));

/** Wohin die Tasten gehen */
export interface Target {
	brand: string;
	id: string;
}
interface Player {
	entity_id: string;
	attributes: Record<string, any>;
}
interface House {
	entry: (id: string) => EntityEntry | undefined;
	/** Alles am selben Gerät */
	mates: (id: string) => EntityEntry[];
	has: (id: string) => boolean;
}
const isRemote = (id: string) => id.startsWith('remote.');

/** Sucht die Fernbedienung zum Player. Leer: Es gibt keine, die HorizonView kennt. `twin`: derselbe Stick über ADB. */
export function targetOf(player: Player | undefined, twin: Player | undefined, own: { remote?: string; brand?: string }, home: House): Target | undefined {
	if (!player) return undefined;
	const set = own.brand && BRANDS[own.brand] ? own.brand : undefined;
	if (own.remote) return { brand: set ?? brandOf(home.entry(own.remote)?.platform) ?? 'other', id: own.remote };
	const name = player.entity_id.split('.')[1];
	const mine = home.entry(player.entity_id);
	const near = [mine, ...home.mates(player.entity_id)].filter((e): e is EntityEntry => Boolean(e) && home.has(e!.entity_id));
	// Erst die eigene Integration, dann andere Einträge desselben Geräts, z. B. ein Fernseher, der auch als Cast bekannt ist
	for (const e of near) {
		const brand = brandOf(e.platform);
		if (!brand || (set && brand !== set)) continue;
		if (BRANDS[brand].send) {
			if (e.entity_id.startsWith('media_player.')) return { brand, id: e.entity_id };
			continue;
		}
		const remote = [e, ...near].find((x) => isRemote(x.entity_id) && x.platform === e.platform)?.entity_id ?? (home.entry(`remote.${name}`)?.platform === e.platform && home.has(`remote.${name}`) ? `remote.${name}` : undefined);
		if (remote) return { brand, id: remote };
	}
	if (set && BRANDS[set].send) return { brand: set, id: (set === 'adb' && twin ? twin : player).entity_id };
	if (home.has(`remote.${name}`)) {
		if (set) return { brand: set, id: `remote.${name}` };
		// Android TV Remote erkennt man auch ohne Geräteliste: Der Zustand ist nur angenommen
		if (player.attributes.assumed_state && !('adb_response' in player.attributes)) return { brand: 'android', id: `remote.${name}` };
	}
	return twin && (!set || set === 'adb') ? { brand: 'adb', id: twin.entity_id } : undefined;
}

/** Eigene Taste: ersetzt eine vorhandene (`key`) oder kommt dazu. Schickt einen Befehl oder schaltet etwas anderes. */
export interface OwnKey extends Config {
	key?: string;
	name?: string;
	icon?: string;
	command?: string;
	/** Gerät innerhalb der Fernbedienung, bei Harmony und Broadlink */
	device?: string;
	entity?: string;
}
export const ownKey = (own: OwnKey[], key: Key) => own.find((o) => o.key === key && (o.command || o.entity));
/** Zusätzliche Tasten, die auch etwas tun */
export const extraKeys = (own: OwnKey[]) => own.filter((o) => !o.key && (o.command || o.entity));

export function commandCall(target: Target | undefined, command: string, device?: string): Call | undefined {
	if (!target) return undefined;
	const send = BRANDS[target.brand]?.send;
	if (send) return [...send(command), target.id];
	// Mehrere Befehle nacheinander, mit Komma getrennt. Freier Text darf Kommas enthalten.
	const list = /^\s*text:/i.test(command) ? [command.trim()] : command.split(',').map((x) => x.trim()).filter(Boolean);
	return ['remote.send_command', { command: list.length > 1 ? list : (list[0] ?? ''), ...(device ? { device } : {}) }, target.id];
}
export function keyCall(target: Target | undefined, key: Key): Call | undefined {
	const command = target && BRANDS[target.brand]?.keys[key];
	return command ? commandCall(target, command) : undefined;
}

export const KEY_LOOK: Record<Exclude<Key, (typeof DIGITS)[number]>, [icon: string, label: string]> = {
	back: ['mdi:arrow-u-left-top', 'Zurück'], up: ['mdi:chevron-up', 'Hoch'], home: ['mdi:home-outline', 'Startseite'], left: ['mdi:chevron-left', 'Links'], ok: ['mdi:check', 'OK'], right: ['mdi:chevron-right', 'Rechts'], menu: ['mdi:menu', 'Menü'], down: ['mdi:chevron-down', 'Runter'], stop: ['mdi:stop', 'Stopp'],
	info: ['mdi:information-outline', 'Info'], guide: ['mdi:television-guide', 'Programmübersicht'], source: ['mdi:video-input-hdmi', 'Eingang'], exit: ['mdi:close', 'Beenden'], play: ['mdi:play-pause', 'Abspielen oder Pause'], rewind: ['mdi:rewind', 'Zurückspulen'], forward: ['mdi:fast-forward', 'Vorspulen'],
	chup: ['mdi:chevron-double-up', 'Nächster Sender'], chdown: ['mdi:chevron-double-down', 'Vorheriger Sender'], red: ['mdi:circle', 'Rot'], green: ['mdi:circle', 'Grün'], yellow: ['mdi:circle', 'Gelb'], blue: ['mdi:circle', 'Blau']
};
/** Das Kreuz. Fehlt eine Taste, rückt die nächste passende nach. */
const CROSS: Key[][] = [['back'], ['up'], ['home'], ['left'], ['ok'], ['right'], ['menu', 'guide', 'info'], ['down'], ['stop', 'exit', 'play']];
export const crossOf = (has: (key: Key) => boolean) => CROSS.map((slot) => slot.find(has));

/** Weitere Tasten in Gruppen, die man fest einblenden kann. Spulen steht schon bei der Wiedergabe. */
export const GROUPS: [id: string, label: string, keys: Key[]][] = [
	['more', 'Info, Programm, Eingang', ['menu', 'info', 'guide', 'source', 'exit', 'play', 'stop']],
	['channels', 'Sender', ['chdown', 'chup']],
	['colors', 'Farbtasten', ['red', 'green', 'yellow', 'blue']],
	['numbers', 'Zahlen', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']]
];
export function groupsOf(has: (key: Key) => boolean): { id: string; keys: Key[] }[] {
	const used = crossOf(has);
	return GROUPS.map(([id, , keys]) => ({ id, keys: keys.filter((k) => has(k) && !used.includes(k)) })).filter((g) => g.keys.length);
}
