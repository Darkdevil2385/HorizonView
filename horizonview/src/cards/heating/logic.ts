import type { HassEntity } from 'home-assistant-js-websocket';
import { isGone, isOn } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { nice } from '../device';

type Get = (id: string | undefined) => HassEntity | undefined;
export type Doing = 'fault' | 'defrost' | 'water' | 'heat' | 'cool' | 'locked' | 'ready' | 'gone';
export const DOING: Record<Doing, [text: string, icon: string]> = {
	fault: ['Störung', 'mdi:alert-outline'], defrost: ['Taut ab', 'mdi:snowflake-melt'], water: ['Macht Warmwasser', 'mdi:water-boiler'], heat: ['Heizt', 'mdi:fire'],
	cool: ['Kühlt', 'mdi:snowflake'], locked: ['Sperrzeit vom Stromanbieter', 'mdi:lock-clock'], ready: ['Bereit', 'mdi:check'], gone: ['Nicht erreichbar', 'mdi:cloud-off-outline']
};
const PHASES: [Doing, RegExp][] = [
	['defrost', /defrost|abtau/],
	['locked', /(^|_)evu(_|$)|sperrzeit|grid_lock/],
	['water', /^(dhw|domestic_water|hot_?water|tapwater|warmwasser\w*|domestic_hot_water)$/],
	['cool', /^(cooling|kuhlen|kuhlbetrieb)$/],
	['heat', /^(heating|heizen|heizbetrieb|central_heating|starting_ch|load|filltime_ignition|refill_ignition|heating_external_source)$/]
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Was die Heizung gerade tut */
export function doingOf(c: Config, get: Get): Doing {
	const seen = ['burner', 'compressor', 'phase', 'flow', 'water', 'heater', 'modulation', 'climate', 'back', 'pressure'].map((key) => get(c[key])).filter((e) => e);
	if (!seen.some((e) => !isGone(e))) return 'gone';
	if (isOn(get(c.fault))) return 'fault';
	const word = PHASES.find(([, test]) => test.test(plain(get(c.phase)?.state ?? '')))?.[0];
	if (word === 'defrost' || word === 'locked') return word;
	const runs = [c.burner, c.compressor].some((id) => isOn(get(id)));
	const knows = [c.burner, c.compressor].some((id) => !isGone(get(id)));
	const strong = Number.parseFloat(get(c.modulation)?.state ?? '') > 0;
	if (isOn(get(c.charging)) && (runs || !knows)) return 'water';
	if (word && (runs || strong || !knows)) return word;
	if (runs) return 'heat';
	if (!knows && strong) return 'heat';
	const action = get(c.climate)?.attributes.hvac_action;
	return !knows && action === 'heating' ? 'heat' : !knows && action === 'cooling' ? 'cool' : 'ready';
}
const FINE = /^(0+|no_?error|none|ok|normal|unknown|null|)$/;
/** Meldung der Heizung. Steht ein Code da, aber keine Störung an, ist sie längst vorbei. */
export function codeOf(c: Config, get: Get): string {
	const e = get(c.error);
	if (isGone(e) || FINE.test(plain(e!.state)) || (c.fault && !isOn(get(c.fault)))) return '';
	return /^[\d.-]+$/.test(e!.state) || /^[A-Z0-9-]{1,8}$/.test(e!.state) ? e!.state : nice(e!.state);
}
/** Druck in Bar, egal wie er gemeldet wird */
export function barOf(e: HassEntity | undefined): number | undefined {
	const value = Number.parseFloat(e?.state ?? '');
	const by = ({ bar: 1, mbar: 0.001, Pa: 0.00001, hPa: 0.001, kPa: 0.01, psi: 0.0689476 } as Record<string, number>)[String(e?.attributes.unit_of_measurement ?? '')];
	return Number.isFinite(value) && by ? value * by : undefined;
}
/** Wärmepumpe oder Kessel, für Symbol und Wort */
export const isPump = (c: Config) => Boolean(c.compressor || (!c.burner && c.cop));

const MODES: Record<string, string> = {
	off: 'Aus', standby: 'Standby', dhw: 'Nur Warmwasser', dhw_and_heating: 'Heizen und Warmwasser', dhw_and_heating_cooling: 'Heizen, Kühlen und Warmwasser', heating: 'Heizen', heating_cooling: 'Heizen und Kühlen', cooling: 'Kühlen',
	forced_normal: 'Immer normal', forced_reduced: 'Immer abgesenkt', automatic: 'Automatik', auto: 'Automatik', second_heatsource: 'Zweite Wärmequelle', party: 'Party', holidays: 'Urlaub',
	eco: 'Eco', electric: 'Heizstab', performance: 'Leistung', high_demand: 'Hoher Bedarf', heat_pump: 'Wärmepumpe', gas: 'Gas'
};
export const HEAT_WORDS = [...new Set([...Object.values(DOING).map((x) => x[0]), ...Object.values(MODES)])];
export const heatMode = (mode: string) => MODES[plain(mode)] ?? nice(mode);
