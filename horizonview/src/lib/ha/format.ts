import type { HassEntity } from 'home-assistant-js-websocket';
import { locale, t } from '$lib/i18n';

export const domainOf = (id: string | undefined) => (id ?? '').split('.')[0];

const ON = new Set(['on', 'open', 'opening', 'unlocked', 'unlocking', 'playing', 'paused', 'buffering', 'cleaning', 'returning', 'home', 'heat', 'cool', 'heat_cool', 'auto', 'dry', 'fan_only', 'active', 'triggered', 'run', 'mowing', 'charging']);

export const isOn = (e: HassEntity | undefined) => Boolean(e && ON.has(e.state.toLowerCase()));
export const isGone = (e: HassEntity | undefined) => !e || e.state === 'unavailable' || e.state === 'unknown';

const STATES: Record<string, string> = {
	on: 'An', off: 'Aus', open: 'Offen', closed: 'Geschlossen', opening: 'Öffnet', closing: 'Schließt',
	locked: 'Verriegelt', unlocked: 'Entriegelt', locking: 'Verriegelt …', unlocking: 'Entriegelt …', jammed: 'Blockiert',
	home: 'Zuhause', not_home: 'Unterwegs', playing: 'Läuft', paused: 'Pause', idle: 'Bereit', standby: 'Standby',
	unavailable: 'Nicht erreichbar', unknown: 'Unbekannt', docked: 'Geladen', cleaning: 'Reinigt', returning: 'Fährt zurück', mowing: 'Mäht',
	error: 'Fehler', charging: 'Lädt', heat: 'Heizen', cool: 'Kühlen', heat_cool: 'Automatik', auto: 'Automatik',
	dry: 'Entfeuchten', fan_only: 'Lüften', recording: 'Aufnahme', streaming: 'Live', active: 'Aktiv',
	armed_home: 'Scharf (zuhause)', armed_away: 'Scharf', armed_night: 'Scharf (Nacht)', disarmed: 'Unscharf', triggered: 'Alarm',
	pending: 'Wartet', arming: 'Wird scharf', above_horizon: 'Tag', below_horizon: 'Nacht',
	run: 'Läuft', running: 'Läuft', pause: 'Pause', ready: 'Bereit', finished: 'Fertig', inactive: 'Inaktiv',
	available: 'Bereit', preparing: 'Vorbereitung', finishing: 'Beendet', suspendedev: 'Pausiert', suspendedevse: 'Pausiert', faulted: 'Fehler'
};

const CLASS_STATES: Record<string, [on: string, off: string]> = {
	door: ['Offen', 'Zu'], window: ['Offen', 'Zu'], garage_door: ['Offen', 'Zu'], opening: ['Offen', 'Zu'],
	motion: ['Bewegung', 'Ruhig'], occupancy: ['Belegt', 'Frei'], presence: ['Anwesend', 'Abwesend'],
	moisture: ['Nass', 'Trocken'], smoke: ['Rauch', 'Ok'], problem: ['Problem', 'Ok'], battery: ['Schwach', 'Ok'],
	connectivity: ['Verbunden', 'Getrennt'], lock: ['Offen', 'Verriegelt'], plug: ['Eingesteckt', 'Getrennt'], update: ['Update da', 'Aktuell']
};

/** Ohne Wert ein Strich. Eine Anzeige darf nie daran scheitern, dass ein Gerät nichts meldet. */
const none = (value: number | null | undefined): value is null | undefined => value === undefined || value === null || Number.isNaN(value);

export const number = (value: number | null | undefined, digits = 1) =>
	none(value) ? '–' : value.toLocaleString(locale(), { maximumFractionDigits: digits });

/** 3,16 € */
export const money = (value: number | null | undefined, unit = '€') => `${none(value) ? '–' : value.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${({ EUR: '€', USD: '$', GBP: '£' } as Record<string, string>)[unit] ?? (unit || '€')}`;

/** 1.259 W, ab 10 kW kürzer */
export const power = (watts: number | null | undefined) =>
	none(watts) ? '–' : Math.abs(watts) >= 10_000 ? `${number(watts / 1000, 1)} kW` : `${number(watts, 0)} W`;

/** Namen für Zustände aus Home Assistant, siehe homeStates.svelte.ts */
export const fromHome: { state?: (e: HassEntity) => string | undefined } = {};

export function stateText(e: HassEntity | undefined): string {
	if (!e) return t('Nicht gefunden');
	const { device_class, unit_of_measurement: unit } = e.attributes;
	const domain = domainOf(e.entity_id);
	if (domain === 'binary_sensor' && CLASS_STATES[device_class ?? ''] && !isGone(e))
		return t(CLASS_STATES[device_class!][e.state === 'on' ? 0 : 1]);
	if (device_class === 'timestamp' && !isGone(e)) return relative(new Date(e.state));
	const value = Number(e.state);
	// Lange Zeiten in Sekunden sagt niemandem etwas
	if (unit === 's' && value >= 7200) return value >= 172_800 ? t('{n} Tage', { n: number(value / 86_400) }) : duration(value / 60);
	if (e.state !== '' && Number.isFinite(value) && (unit || /sensor|number/.test(domain)))
		return `${number(value, Math.abs(value) >= 100 ? 0 : 2)}${unit ? ` ${unit}` : ''}`;
	if (['scene', 'button', 'input_button', 'event'].includes(domain) && !isGone(e)) return t('Bereit');
	const known = STATES[e.state.toLowerCase()];
	return known ? t(known) : (fromHome.state?.(e) ?? e.state.replaceAll('_', ' '));
}

/** Manche Integrationen melden Kennungen oder Namen als Zahl oder Liste. Hier wird Text daraus, damit sich jede Karte darauf verlassen kann. */
export function asText<T extends object>(entry: T, keys: (keyof T)[]): T {
	const odd = keys.filter((key) => entry[key] != null && typeof entry[key] !== 'string');
	return odd.length ? { ...entry, ...Object.fromEntries(odd.map((key) => [key, String(entry[key])])) } : entry;
}

export const nameOf = (e: HassEntity | undefined, id = '') =>
	String(e?.attributes.friendly_name ?? (id.split('.')[1] ?? id).replaceAll('_', ' '));

const ICONS: Record<string, string> = {
	light: 'lightbulb', switch: 'power-socket-de', cover: 'window-shutter', climate: 'thermostat', media_player: 'speaker',
	lock: 'lock', fan: 'fan', vacuum: 'robot-vacuum', camera: 'cctv', person: 'account', device_tracker: 'crosshairs-gps',
	scene: 'palette', script: 'play-circle-outline', automation: 'robot', sensor: 'eye', binary_sensor: 'checkbox-blank-circle-outline',
	weather: 'weather-partly-cloudy', calendar: 'calendar', button: 'gesture-tap-button', input_button: 'gesture-tap-button',
	input_boolean: 'toggle-switch-outline', select: 'format-list-bulleted', input_select: 'format-list-bulleted', number: 'counter',
	input_number: 'counter', alarm_control_panel: 'shield-home', humidifier: 'air-humidifier', update: 'package-up', timer: 'timer-outline',
	todo: 'clipboard-check-outline', lawn_mower: 'robot-mower', water_heater: 'water-boiler', valve: 'pipe-valve'
};
const CLASS_ICONS: Record<string, string> = {
	temperature: 'thermometer', humidity: 'water-percent', battery: 'battery', power: 'flash', energy: 'lightning-bolt', motion: 'motion-sensor',
	occupancy: 'motion-sensor', door: 'door', window: 'window-closed', garage_door: 'garage', smoke: 'smoke-detector', moisture: 'water-alert',
	illuminance: 'brightness-5', monetary: 'cash', timestamp: 'clock-outline', pressure: 'gauge', co2: 'molecule-co2', connectivity: 'wifi',
	outlet: 'power-socket-de', shutter: 'window-shutter', garage: 'garage', data_rate: 'speedometer', data_size: 'database', tv: 'television', receiver: 'audio-video'
};

export function iconOf(e: HassEntity | undefined, id = ''): string {
	if (e?.attributes.icon) return e.attributes.icon;
	return `mdi:${CLASS_ICONS[e?.attributes.device_class ?? ''] ?? ICONS[domainOf(e?.entity_id ?? id)] ?? 'shape-outline'}`;
}

const DAY = 86_400_000;
export const startOfDay = (time: Date | number, days = 0) => {
	const d = new Date(time);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
};
/** Tage bis zu einem Datum, unabhängig von der Uhrzeit und der Zeitumstellung */
export const daysUntil = (date: Date, now = new Date()) =>
	Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / DAY);

export const clock = (date: Date | number) =>
	Number.isNaN(Number(date)) ? '–' : new Date(date).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

export function dayName(date: Date, now = new Date()): string {
	const days = daysUntil(date, now);
	if (Number.isNaN(days)) return '–';
	if (days === 0) return t('Heute');
	if (days === 1) return t('Morgen');
	if (days > 1 && days < 7) return date.toLocaleDateString(locale(), { weekday: 'long' });
	return date.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
}

export function duration(minutes: number): string {
	const total = Math.max(0, Math.round(minutes));
	const h = Math.floor(total / 60);
	return h ? `${h} ${t('Std')} ${total % 60 ? `${total % 60} ${t('Min')}` : ''}`.trim() : `${total} ${t('Min')}`;
}

export function relative(date: Date, now = new Date()): string {
	if (Number.isNaN(date.getTime())) return '–';
	const minutes = (date.getTime() - now.getTime()) / 60_000;
	if (Math.abs(minutes) < 1) return t('Jetzt');
	if (Math.abs(minutes) < 24 * 60)
		return minutes > 0 ? t('in {time}', { time: duration(minutes) }) : t('vor {time}', { time: duration(-minutes) });
	return `${dayName(date, now)}, ${clock(date)}`;
}
