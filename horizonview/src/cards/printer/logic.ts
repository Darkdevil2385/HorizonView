import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { minutesLeft } from '../appliance/logic';

/**
 * 3D-Drucker finden: Bambu Lab, OctoPrint, Klipper (Moonraker), PrusaLink, Creality, Elegoo und Anycubic benennen ihre Entitäten verschieden.
 * Schlüssel wie in der Karte, dazu Geräteart und woran man die Entität am Ende ihres Namens erkennt.
 */
export const ROLES: Record<string, [domain: string, test: RegExp]> = {
	status: ['sensor', /_(print_status|current_print_state|current_state|print_state|druckstatus|printer_state|current_status|job_state)$/],
	progress: ['sensor', /_(print_progress|job_percentage|job_progress|percent_complete|progress|druckfortschritt|fortschritt)$/],
	left: ['sensor', /_(remaining_time|print_time_left|print_left_time|time_remaining|job_time_remaining|ticks_remaining|remaining_print_time|job_eta|estimated_finish_time|print_eta|print_finish|verbleibende_zeit|restzeit)$/],
	file: ['sensor', /_(task_name|subtask_name|gcode_filename|filename|current_file|file_name|job_name|gcode_file|druckauftrag)$/],
	nozzle: ['sensor', /_(nozzle_temperature|nozzle_temp|curr_nozzle_temp|extruder_temperature|extruder_temp|actual_tool0_temp|tool_0_temperature|dusentemperatur|duesentemperatur)$/],
	bed: ['sensor', /_(bed_temperature|bed_temp|curr_hotbed_temp|heater_bed_temp|heatbed_temperature|actual_bed_temp|druckbetttemperatur|betttemperatur)$/],
	chamber: ['sensor', /_(chamber_temperature|chamber_temp|box_temperature|box_temp|temp_of_box|bauraumtemperatur|druckraumtemperatur)$/],
	uv: ['sensor', /_(temp_of_uvled|uv_led_temp|uv_led_temperature|uvled_temp)$/],
	vat: ['sensor', /_(vat_temp|vat_temperature)$/],
	layer: ['sensor', /_(current_layer|working_layer|job_current_layer|aktuelle_schicht)$/],
	layers: ['sensor', /_(total_layer_count|total_layers|total_layer|job_total_layers|gesamtzahl_der_schichten)$/],
	pause: ['button', /_(pause|pause_print|pause_job|pause_printing|druck_pausieren)$/],
	resume: ['button', /_(resume|resume_print|resume_job|resume_printing|druck_fortsetzen)$/],
	stop: ['button', /_(stop|stop_print|stop_job|cancel_print|cancel_job|stop_printing|druck_abbrechen)$/],
	light: ['light', /_(chamber_light|second_light|light|licht|druckraumbeleuchtung)$/],
	camera: ['camera', /./],
	picture: ['image', /_(cover_image|thumbnail|current_print_preview|job_preview|titelbild|vorschaubild)$/]
};
export type Device = (id: string) => string | undefined | null;
/** Fester Schlüssel der Integration, hilft bei anderer Sprache oder umbenanntem Gerät */
export type Key = (id: string) => string | undefined | null;

/** Alle Drucker im Haus, je Drucker eine Einstellung für die Karte */
export function findPrinters(ids: string[], device: Device = () => undefined, key: Key = () => undefined): Config[] {
	const is = (id: string, test: RegExp) => test.test(id) || test.test(`_${key(id) ?? ''}`);
	const seen = new Set<string>();
	/** „status“ heißt bei vielen Geräten etwas, darum zählt es zuletzt und nur mit Düse, Bett oder Schichten daneben */
	const loose = (id: string) => is(id, /_status$/) && !is(id, ROLES.status[1]);
	return ids
		.filter((id) => domainOf(id) === 'sensor' && (is(id, ROLES.status[1]) || loose(id)))
		.map((id) => ({ id, rank: loose(id) ? 2 : is(id, /_(current_status|job_state)$/) ? 1 : 0 }))
		.sort((a, b) => a.rank - b.rank)
		.map(({ id: status, rank }) => {
			const own = device(status);
			const stem = status.slice(7).replace(ROLES.status[1], '').replace(/_status$/, '');
			const mates = ids.filter((id) => (own ? device(id) === own : id.slice(id.indexOf('.') + 1).startsWith(stem)));
			const c: Config = { status };
			for (const [key, [domain, test]] of Object.entries(ROLES)) {
				const hit = c[key] ?? mates.find((id) => domainOf(id) === domain && is(id, test));
				if (hit) c[key] = hit;
			}
			return { c, rank, own: own ?? stem };
		})
		// Ein „current_state“ allein kann alles Mögliche sein
		.filter(({ c, rank }) => (rank === 2 ? c.progress && (c.nozzle || c.bed || c.layer) : c.progress || c.nozzle || c.bed))
		// Elegoo und Anycubic haben zwei Zustände, der Drucker bleibt einer
		.filter(({ own }) => !seen.has(own) && seen.add(own))
		.map(({ c }) => c);
}

export type PrintState = 'print' | 'pause' | 'done' | 'error' | 'idle' | 'gone';
export function printState(e: HassEntity | undefined): PrintState {
	if (isGone(e)) return 'gone';
	const s = e!.state.toLowerCase();
	if (/^off(line)?$/.test(s)) return 'gone';
	if (/^(printing|running|run|prepare|preparing|slicing|heating|druckt|busy|processing|resuming|homing|dropping|lifting|loading|leveling|file_checking|recovery|starting|finishing|transferring|self-testing|print_started|exposure)/.test(s)) return 'print';
	if (/paus/.test(s)) return 'pause';
	if (/^(finish|finished|complete|completed|done|fertig)/.test(s)) return 'done';
	if (/^(fail|error|fehler|offline_error|attention|cancelled)/.test(s)) return 'error';
	return 'idle';
}
export const PRINT_TEXT: Record<PrintState, string> = { print: 'Druckt', pause: 'Pausiert', done: 'Fertig', error: 'Fehler', idle: 'Bereit', gone: 'Nicht erreichbar' };

/** Restzeit: Bambu nennt Minuten oder Stunden, OctoPrint einen Zeitpunkt */
export const printLeft = (e: HassEntity | undefined, now?: number) => minutesLeft(e, now);
export function percent(e: HassEntity | undefined): number | undefined {
	const value = Number.parseFloat(e?.state ?? '');
	return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : undefined;
}
