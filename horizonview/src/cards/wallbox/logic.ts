import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone, isOn } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { nice } from '../device';
import type { Control } from '$lib/charge/charge';
import { phaseOf, plain, STATES, type Phase } from './phase';
export { phaseOf, type Phase };

type Get = (id: string | undefined) => HassEntity | undefined;
export const PHASES: Record<Phase, [text: string, icon: string]> = {
	charge: ['Lädt', 'mdi:battery-charging'], wait: ['Verbunden, wartet', 'mdi:timer-sand'], pause: ['Pausiert', 'mdi:pause'], done: ['Fertig geladen', 'mdi:battery-check'],
	free: ['Kein Auto da', 'mdi:ev-plug-type2'], ready: ['Bereit', 'mdi:ev-station'], error: ['Störung', 'mdi:alert-outline'], gone: ['Nicht erreichbar', 'mdi:cloud-off-outline']
};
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

/** Dasselbe für den Ladeplan auf dem Server. Fehlt, wenn sich das Laden nicht starten und stoppen lässt. */
export function controlOf(c: Config, get: Get, platform?: string): Control | undefined {
	const { start, stop } = commands(c, get, platform);
	if (!start || !stop) return undefined;
	if (c.start && c.stop) return { kind: 'press', start: c.start, stop: c.stop };
	if (c.switch) return { kind: 'switch', entity: c.switch };
	if (c.hold) return { kind: 'switch', entity: c.hold, flip: true };
	if (c.force) return { kind: 'select', entity: c.force, on: String(start[1].option), off: String(stop[1].option) };
	return c.easee ? { kind: 'easee', device: c.easee } : { kind: 'keba' };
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
