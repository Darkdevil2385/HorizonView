/** Was die Wallbox gerade tut. Ohne Bausteine der Oberfläche, denn auch der Server rechnet damit. */
import type { HassEntity } from 'home-assistant-js-websocket';

export type Phase = 'charge' | 'wait' | 'pause' | 'done' | 'free' | 'ready' | 'error' | 'gone';
type Seen = Pick<HassEntity, 'state'> | undefined;
type Parts = { status?: string; charging?: string; plug?: string; power?: string; switch?: string; fault?: string };
const isGone = (e: Seen) => !e || e.state === 'unavailable' || e.state === 'unknown';

/** Jede Marke nennt es anders. Die Reihenfolge zählt: „charging finished“ ist fertig, nicht am Laden. */
export const STATES: [Phase, RegExp][] = [
	['error', /(^|_)(error|fault|err(?=_|$)|fehler|storung|stoerung|erratic|mid_failed)/],
	['free', /disconnected|not_connected|unplugged|no_ev|no_power|^idle$|^available$|getrennt|kein_auto|nicht_verbunden/],
	['done', /finished|complete|fertig|voll|ev_is_full/],
	['pause', /paus|suspend|stopped|stop_charging|forced_off|deauthoriz/],
	['charge', /^(charging|charging_reduced|connected_charging|boosting|start_charging|discharging|ladt|laedt|laden|on|true|2)$|^(charging|ladt|laedt|laden)_/],
	['wait', /wait|prepar|finishing|warte|connected|verbunden|ready_to_charge|plugged_in|schedul|negotiat|pending|vehicle_detected|car_connected|standby|authoriz|authenticat/],
	['ready', /ready|bereit|booting|updating/]
];
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').replace(/^(no|kein)_(error|fault|fehler)$/, '');

/** Was die Wallbox gerade tut. Ist ein Wort unbekannt, helfen Kabel, Ladesensor und Leistung weiter. */
export function phaseOf(c: Parts, get: (id: string | undefined) => Seen, watts?: number): Phase {
	const status = get(c.status);
	const charging = get(c.charging);
	const plug = get(c.plug);
	if (![status, charging, plug, get(c.power), get(c.switch)].some((e) => !isGone(e))) return 'gone';
	if (get(c.fault)?.state === 'on') return 'error';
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
