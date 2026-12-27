import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone, isOn } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { nice } from '../device';

type Get = (id: string | undefined) => HassEntity | undefined;
export type Phase = 'charge' | 'wait' | 'pause' | 'done' | 'free' | 'ready' | 'error' | 'gone';
export const PHASES: Record<Phase, [text: string, icon: string]> = {
	charge: ['Lädt', 'mdi:battery-charging'], wait: ['Verbunden, wartet', 'mdi:timer-sand'], pause: ['Pausiert', 'mdi:pause'], done: ['Fertig geladen', 'mdi:battery-check'],
	free: ['Kein Auto da', 'mdi:ev-plug-type2'], ready: ['Bereit', 'mdi:ev-station'], error: ['Störung', 'mdi:alert-outline'], gone: ['Nicht erreichbar', 'mdi:cloud-off-outline']
};
/** Jede Marke nennt es anders. Die Reihenfolge zählt: „charging finished“ ist fertig, nicht am Laden. */
const STATES: [Phase, RegExp][] = [
	['error', /(^|_)(error|fault|err(?=_|$)|fehler|storung|stoerung|erratic|mid_failed)/],
	['free', /disconnected|not_connected|unplugged|no_ev|no_power|^idle$|^available$|getrennt|kein_auto|nicht_verbunden/],
	['done', /finished|complete|fertig|voll|ev_is_full/],
	['pause', /paus|suspend|stopped|stop_charging|forced_off|deauthoriz/],
	['charge', /^(charging|charging_reduced|connected_charging|boosting|start_charging|discharging|ladt|laedt|laden|on|true|2)$|^(charging|ladt|laedt|laden)_/],
	['wait', /wait|warte|connected|verbunden|ready_to_charge|plugged_in|schedul|negotiat|pending|vehicle_detected|car_connected|standby|authoriz|authenticat/],
	['ready', /ready|bereit|booting|updating/]
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').replace(/^(no|kein)_(error|fault|fehler)$/, '');

/** Was die Wallbox gerade tut. Ist ein Wort unbekannt, helfen Kabel, Ladesensor und Leistung weiter. */
export function phaseOf(c: Config, get: Get, watts?: number): Phase {
	const status = get(c.status);
	const charging = get(c.charging);
	const plug = get(c.plug);
	if (![status, charging, plug, get(c.power), get(c.switch)].some((e) => !isGone(e))) return 'gone';
	if (isOn(get(c.fault))) return 'error';
	const word = isGone(status) ? '' : plain(status!.state);
	const known = word ? STATES.find(([, test]) => test.test(word))?.[0] : undefined;
	if (known === 'error') return known;
	if (charging?.state === 'on') return 'charge';
	if (plug?.state === 'off' && known !== 'charge') return 'free';
	if (known && known !== 'ready') return known;
	if ((watts ?? 0) > 100) return 'charge';
	if (plug?.state === 'on') return 'wait';
	return 'ready';
}
/** Eigene Worte der Wallbox, wenn HorizonView sie nicht kennt */
export function wordOf(c: Config, get: Get): string {
	const status = get(c.status);
	return isGone(status) || /^\d+$/.test(status!.state) || STATES.some(([, test]) => test.test(plain(status!.state))) ? '' : status!.state;
}

const FINE = /^(no_?error|none|ok|0|not_?applicable|undefined|unknown|normal|)$/;
/** Grund, warum nicht geladen wird, oder eine Störung */
export function troubleOf(c: Config, get: Get): string {
	const e = get(c.error);
	return isGone(e) || FINE.test(plain(e!.state)) || /^\d+$/.test(e!.state) ? '' : nice(e!.state);
}

export type Command = [service: string, data: Record<string, unknown>, target?: Record<string, unknown>];
const press = (id: string): Command => [`${domainOf(id)}.${domainOf(id).endsWith('button') ? 'press' : 'turn_on'}`, {}, { entity_id: id }];
const turn = (id: string, on: boolean): Command => [`${domainOf(id)}.turn_${on ? 'on' : 'off'}`, {}, { entity_id: id }];
/** Wie diese Wallbox startet und stoppt. Fehlt, wenn sie es nur über den Lademodus kann. */
export function commands(c: Config, get: Get, platform?: string): { start?: Command; stop?: Command } {
	if (c.start || c.stop) return { ...(c.start ? { start: press(c.start) } : {}), ...(c.stop ? { stop: press(c.stop) } : {}) };
	if (c.switch) return { start: turn(c.switch, true), stop: turn(c.switch, false) };
	if (c.hold) return { start: turn(c.hold, false), stop: turn(c.hold, true) };
	if (c.force) {
		// go-e: „Laden“ und „Nicht laden“ heißen je nach Integration verschieden
		const options = (get(c.force)?.attributes.options ?? []) as string[];
		const [start, stop] = [options.find((o) => /^(2|charge)$/i.test(o)), options.find((o) => /^(1|don'?t_?\s?charge)$/i.test(o))];
		const set = (option: string): Command => ['select.select_option', { option }, { entity_id: c.force }];
		if (start && stop) return { start: set(start), stop: set(stop) };
	}
	if (c.easee) return { start: ['easee.action_command', { device_id: c.easee, action_command: 'resume' }], stop: ['easee.action_command', { device_id: c.easee, action_command: 'pause' }] };
	if (platform === 'keba') return { start: ['keba.enable', {}], stop: ['keba.disable', {}] };
	return {};
}

const MODES: Record<string, string> = {
	off: 'Aus', stop: 'Aus', stopped: 'Aus', disabled: 'Aus', now: 'Schnell', fast: 'Schnell', instant: 'Schnell', instant_charging: 'Schnell', max_charge: 'Schnell', smart: 'Smart', smart_charge: 'Smart',
	pv: 'Nur Solar', pv_charging: 'Nur Solar', full_solar: 'Nur Solar', pure_solar: 'Nur Solar', minpv: 'Min. + Solar', eco_mode: 'Solar und Netz', smart_solar: 'Smart Solar', fast_solar: 'Schnell mit Solar', custom_solar: 'Eigenes Solarladen', eco: 'Eco', eco_charging: 'Eco',
	scheduled: 'Zeitplan', scheduled_charging: 'Zielladen', target: 'Zielladen', time_charging: 'Zeitplan', standby: 'Standby', paused: 'Pause', default: 'Standard'
};
export const MODE_WORDS = [...new Set([...Object.values(MODES), 'Günstiger Strom', 'Automatisch stoppen'])];
/** go-e nennt nur Nummern */
const GOE: Record<string, string> = { 3: 'Standard', 4: 'Günstiger Strom', 5: 'Automatisch stoppen' };
export function modeName(mode: string, options: string[] = []): string {
	if (GOE[mode] && options.every((o) => GOE[o])) return GOE[mode];
	return MODES[mode.toLowerCase().replaceAll(' ', '_')] ?? nice(mode);
}
export const modeIcon = (mode: string): string => {
	const m = mode.toLowerCase();
	return /solar|pv|sonne/.test(m) ? 'mdi:solar-power' : /off|stop|disabled|paus/.test(m) ? 'mdi:power' : /now|fast|instant|max|full|voll/.test(m) ? 'mdi:lightning-bolt' : /eco/.test(m) ? 'mdi:leaf' : /sched|time|target|ziel/.test(m) ? 'mdi:clock-outline' : 'mdi:auto-fix';
};
/** Energie immer in kWh */
export function kwh(e: HassEntity | undefined): number | undefined {
	const value = Number.parseFloat(e?.state ?? '');
	const by = ({ Wh: 0.001, kWh: 1, MWh: 1000 } as Record<string, number>)[String(e?.attributes.unit_of_measurement ?? '')];
	return Number.isFinite(value) && by ? value * by : undefined;
}
