import type { HassEntity } from 'home-assistant-js-websocket';
import { weatherName } from '$cards/weather/forecast.svelte';
import { domainOf, isGone, number, stateText } from './ha/format';
import { t } from './i18n';
import { isSet, wanted, type Rule } from './rules';

/** Welche Zustände ein Gerät haben kann, damit man sie antippt statt eintippt */
const ON_OFF = ['on', 'off'];
const KNOWN: Record<string, string[]> = {
	cover: ['open', 'closed', 'opening', 'closing'],
	valve: ['open', 'closed', 'opening', 'closing'],
	lock: ['locked', 'unlocked', 'jammed'],
	person: ['home', 'not_home'],
	device_tracker: ['home', 'not_home'],
	media_player: ['playing', 'paused', 'idle', 'on', 'standby', 'off'],
	vacuum: ['cleaning', 'docked', 'returning', 'paused', 'idle', 'error'],
	lawn_mower: ['mowing', 'docked', 'returning', 'paused', 'error'],
	alarm_control_panel: ['disarmed', 'armed_home', 'armed_away', 'armed_night', 'arming', 'pending', 'triggered'],
	sun: ['above_horizon', 'below_horizon'],
	timer: ['active', 'paused', 'idle'],
	camera: ['idle', 'recording', 'streaming'],
	weather: ['sunny', 'clear-night', 'partlycloudy', 'cloudy', 'rainy', 'pouring', 'snowy', 'snowy-rainy', 'hail', 'fog', 'lightning', 'lightning-rainy', 'windy']
};
for (const d of 'light switch input_boolean binary_sensor fan siren humidifier automation script remote update schedule calendar group'.split(' ')) KNOWN[d] = ON_OFF;
/** Diese kennen keinen Zustand, sie lösen nur aus */
const PRESSED = ['button', 'input_button', 'event', 'scene'];

export type Kind = 'number' | 'state' | 'time' | 'press';
export function kindOf(e: HassEntity | undefined, id = ''): Kind {
	const domain = domainOf(e?.entity_id ?? id);
	const a = e?.attributes ?? {};
	if (PRESSED.includes(domain)) return 'press';
	if (a.device_class === 'timestamp' || domain === 'input_datetime' || domain === 'datetime') return 'time';
	if (a.options || KNOWN[domain]) return 'state';
	if (['number', 'input_number', 'counter', 'todo', 'zone'].includes(domain) || a.unit_of_measurement || a.state_class) return 'number';
	return e && e.state.trim() !== '' && Number.isFinite(Number(e.state)) ? 'number' : 'state';
}

/** Zustände zur Auswahl. `zones`: Namen der Orte, `seen`: was der Sensor zuletzt gemeldet hat. */
export function statesOf(e: HassEntity | undefined, id = '', zones: string[] = [], seen: string[] = []): string[] {
	const domain = domainOf(e?.entity_id ?? id);
	const a = e?.attributes ?? {};
	const list: string[] = domain === 'climate' ? (a.hvac_modes ?? []) : domain === 'water_heater' ? (a.operation_list ?? []) : (a.options ?? KNOWN[domain] ?? seen);
	const places = domain === 'person' || domain === 'device_tracker' ? zones : [];
	return [...new Set([...list, ...places, ...(isGone(e) ? [] : [e!.state])].map(String))].filter((s) => s && s !== 'unavailable' && s !== 'unknown');
}
/** Nur dann muss der Verlauf sagen, was es alles gibt */
export const isOpen = (e: HassEntity | undefined, id = '') => domainOf(e?.entity_id ?? id) === 'sensor' && kindOf(e, id) === 'state' && !e?.attributes.options;

/** So heißt ein Zustand bei diesem Gerät: „Offen“ beim Fenster, „An“ bei der Lampe */
export function wordFor(state: string, e: HassEntity | undefined, id = ''): string {
	const entity = { ...e, entity_id: e?.entity_id ?? id, state, attributes: e?.attributes ?? {} } as HassEntity;
	return domainOf(entity.entity_id) === 'weather' ? t(weatherName(state)) : stateText(entity);
}

/** Kurz in Worten: „An oder Pause“, „nicht Zuhause“, „über 20 °C“ */
export function ruleText(r: Rule, e: HassEntity | undefined, id = ''): string {
	if (!isSet(r)) return '';
	const states = wanted(r);
	const unit = e?.attributes.unit_of_measurement ? ` ${e.attributes.unit_of_measurement}` : '';
	const value = (v: unknown) => (Number.isFinite(Number(String(v).replace(',', '.'))) ? number(Number(String(v).replace(',', '.')), 3) : String(v)) + unit;
	const has = (v: unknown) => v !== undefined && v !== '' && v !== null;
	const text = states.length
		? states.map((s) => wordFor(s, e, id)).join(` ${t('oder')} `)
		: has(r.above) && has(r.below)
			? t('{a} bis {b}', { a: value(r.above).replace(unit, ''), b: value(r.below) })
			: has(r.above) ? t('über {n}', { n: value(r.above) }) : t('unter {n}', { n: value(r.below) });
	return r.not ? t('nicht {state}', { state: text }) : text;
}
