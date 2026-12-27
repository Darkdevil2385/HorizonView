import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf, isGone, isOn, nameOf, number, power, stateText } from '$lib/ha/format';
import { t } from '$lib/i18n';

const SHOWN = ['light', 'climate', 'cover', 'media_player', 'fan', 'switch', 'lock', 'vacuum', 'humidifier', 'binary_sensor', 'camera'];

/** Geräte eines Raums ohne Diagnose, Einstellungen und Ausgeblendetes */
export function roomEntities(area: string, registry: Map<string, EntityEntry>): string[] {
	return [...registry.values()]
		.filter((e) => e.area_id === area && !e.hidden_by && !e.disabled_by && !e.entity_category && SHOWN.includes(domainOf(e.entity_id)))
		.map((e) => e.entity_id)
		.sort((a, b) => SHOWN.indexOf(domainOf(a)) - SHOWN.indexOf(domainOf(b)) || a.localeCompare(b));
}

/** Fühler für Temperatur oder Feuchte: erst der in HA hinterlegte, sonst der erste passende */
export function roomSensor(kind: 'temperature' | 'humidity', area: string, registry: Map<string, EntityEntry>, get: (id: string) => HassEntity | undefined): string | undefined {
	for (const e of registry.values())
		if (e.area_id === area && e.entity_id.startsWith('sensor.') && !e.entity_category && !e.hidden_by && get(e.entity_id)?.attributes.device_class === kind && Number.isFinite(Number(get(e.entity_id)!.state)))
			return e.entity_id;
}

/** Was ein Raum gerade meldet. Nur was zutrifft, in der gewählten Reihenfolge. */
export const INFO: [string, string][] = [['lights', 'Lampen'], ['open', 'Offene Fenster und Türen'], ['motion', 'Bewegung'], ['covers', 'Rollos'], ['climate', 'Heizung und Klima'], ['media', 'Musik und TV'], ['power', 'Stromverbrauch'], ['locks', 'Schlösser']];
export const INFO_START = ['lights', 'open'];

export interface Info {
	key: string;
	icon: string;
	text: string;
	/** Fällt auf: etwas ist offen */
	warn?: boolean;
}
export function roomInfo(show: string[], ids: string[], lights: string[], get: (id: string) => HassEntity | undefined, watts?: number): Info[] {
	const of = (domain: string) => ids.filter((id) => domainOf(id) === domain).map(get).filter((e) => !isGone(e)) as HassEntity[];
	const sensors = (...classes: string[]) => of('binary_sensor').filter((e) => classes.includes(e.attributes.device_class ?? '') && e.state === 'on').length;
	return show.flatMap((key): Info[] => {
		const one = (icon: string, text: string, warn?: boolean) => [{ key, icon: `mdi:${icon}`, text, warn }];
		if (key === 'lights') {
			const lit = lights.filter((id) => isOn(get(id))).length;
			return lights.length ? one(lit ? 'lightbulb-on-outline' : 'lightbulb-outline', lit ? t(lit === 1 ? '1 Licht an' : '{n} Lichter an', { n: lit }) : t('Licht aus')) : [];
		}
		if (key === 'open') {
			const n = sensors('window', 'door', 'garage_door', 'opening');
			return n ? one('window-open-variant', t('{n} offen', { n }), true) : [];
		}
		if (key === 'motion') return sensors('motion', 'occupancy', 'presence') ? one('motion-sensor', t('Bewegung')) : [];
		if (key === 'covers') {
			const list = of('cover');
			const up = list.filter((e) => e.state !== 'closed').length;
			return list.length ? one('window-shutter', !up ? t('Rollo zu') : up === list.length ? t('Rollo offen') : t('{n} von {all} Rollos offen', { n: up, all: list.length })) : [];
		}
		if (key === 'climate') {
			const e = of('climate')[0];
			const goal = Number(e?.attributes.temperature);
			return e ? one('thermostat', e.state === 'off' || !goal ? stateText(e) : `${stateText(e)} ${number(goal)}°`) : [];
		}
		if (key === 'media') {
			const e = of('media_player').find((x) => x.state === 'playing') ?? of('media_player').find((x) => x.state === 'on');
			return e ? one('play-circle-outline', String(e.attributes.media_title || e.attributes.app_name || nameOf(e))) : [];
		}
		if (key === 'power') return watts === undefined ? [] : one('flash', power(watts));
		if (key === 'locks') {
			const list = of('lock');
			const n = list.filter((e) => e.state !== 'locked').length;
			return list.length ? one(n ? 'lock-open-variant' : 'lock', n ? t('Entriegelt') : t('Verriegelt'), n > 0) : [];
		}
		return [];
	});
}
