import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isOn } from '$lib/ha/format';
import type { Action, Config } from '$lib/types';
import { appRuns, isOff } from '../media/apps';

/** Alles, was die Aktion aufruft: `script.tv_aus`, `light.turn_off` … */
const calls = (a: Action | undefined): string[] => (a?.type === 'service' ? [a.service, a.target?.entity_id, a.data?.entity_id, a.entity].flat().filter((x): x is string => typeof x === 'string') : []);
/** Ein Knopf zum Ausschalten soll nicht leuchten, nur weil sein Gerät an ist */
export const turnsOff = (a: Action | undefined) => calls(a).some((id) => /[._](aus|off|stop|stopp|beenden|ausschalten)$/i.test(id));

export function active(b: Config, get: (id?: string) => HassEntity | undefined): boolean {
	if (b.app) return appRuns(get(b.player), b.app);
	if (b.lit === 'never') return false;
	const own = Boolean(b.on?.length);
	const watch: string[] = own ? b.on : b.entity ? [b.entity] : [];
	if (b.lit === 'off') return watch.length > 0 && watch.every((id) => get(id) && !isOn(get(id)));
	if (!own && !b.lit && turnsOff(b.action)) return false;
	return watch.some((id) => isOn(get(id)));
}

/** Buttons für Apps leuchten alle gleich, wenn nichts anderes eingestellt ist */
export const APP_COLOR = '#fa28ff';
export const effectOf = (b: Config): string => (b.effect === 'none' ? '' : b.effect || (b.app ? 'pulse' : ''));

/** Was nach dem Starten einer App los ist. Leer: läuft, oder das Gerät verrät seine offene App nicht. */
export function launchResult(player: Pick<HassEntity, 'state' | 'attributes'> | undefined, app: string): '' | 'off' | 'other' {
	if (!player || isOff(player.state) || player.state === 'standby') return 'off';
	return player.attributes.app_id && !appRuns(player, app) ? 'other' : '';
}

const TOGGLE = new Set(['light', 'switch', 'input_boolean', 'fan', 'cover', 'lock', 'scene', 'script', 'button', 'input_button', 'media_player', 'automation', 'humidifier', 'vacuum']);

/** Ohne eigene Aktion: Schaltbares schaltet, alles andere zeigt Details */
export const tapAction = (b: Config): Action =>
	b.action?.type ? b.action : b.entity ? { type: TOGGLE.has(domainOf(b.entity)) ? 'toggle' : 'details' } : { type: 'none' };

/** Dunkle Schrift braucht hellen Grund und umgekehrt. Leer: passt auf beides. */
export function groundFor(rgba: ArrayLike<number>): '' | 'light' | 'dark' {
	let [dark, bright, all] = [0, 0, 0];
	for (let i = 0; i < rgba.length; i += 4) {
		if (rgba[i + 3] < 128) continue;
		const light = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
		all++;
		if (light < 0.24) dark++;
		else if (light > 0.82) bright++;
	}
	if (Math.max(dark, bright) < all * 0.15) return '';
	return dark >= bright ? 'light' : 'dark';
}

/** Füllt das Bild seine Fläche ganz, ist es ein Foto oder App-Symbol ohne durchsichtigen Rand */
export function isSolid(rgba: ArrayLike<number>): boolean {
	let clear = 0;
	for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 128) clear++;
	return clear < rgba.length / 4 / 20;
}

export interface Logo {
	ground: '' | 'light' | 'dark';
	solid: boolean;
}
export function backdrop(img: HTMLImageElement): Logo {
	try {
		const canvas = document.createElement('canvas');
		[canvas.width, canvas.height] = [64, 32];
		const c = canvas.getContext('2d', { willReadFrequently: true })!;
		c.drawImage(img, 0, 0, 64, 32);
		const { data } = c.getImageData(0, 0, 64, 32);
		return { ground: groundFor(data), solid: isSolid(data) };
	} catch {
		// Bild von einer fremden Adresse, der Browser zeigt die Farben nicht
		return { ground: '', solid: true };
	}
}
