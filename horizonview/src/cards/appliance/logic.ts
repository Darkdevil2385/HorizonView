import type { HassEntity } from 'home-assistant-js-websocket';

/** Haushaltsgeräte auf Deutsch, Englisch, Französisch, Italienisch, Spanisch und Niederländisch */
export const KIND = /waschmaschine|waschtrockner|washing_machine|washer|lave_linge|lavatrice|lavadora|wasmachine|trockner|dryer|seche_linge|asciugatrice|secadora|droger|geschirrsp|spulmaschine|spuelmaschine|dishwasher|lave_vaisselle|lavastoviglie|lavavajillas|vaatwasser|backofen|oven/;
export const NAMES: [RegExp, string, string][] = [
	[/waschtrockner|washer_dryer/, 'Waschmaschine', 'mdi:washing-machine'],
	[/geschirr|spulmaschine|spuelmaschine|dishwasher|lave_vaisselle|lavastoviglie|lavavajillas|vaatwasser/, 'Geschirrspüler', 'mdi:dishwasher'],
	[/trockner|dryer|seche_linge|asciugatrice|secadora|droger/, 'Trockner', 'mdi:tumble-dryer'],
	[/backofen|oven/, 'Backofen', 'mdi:stove'],
	[/./, 'Waschmaschine', 'mdi:washing-machine']
];
/** Welche Art Gerät ein Sensor meldet. `stem`: gemeinsamer Anfang aller seiner Entitäten. */
export function applianceKind(id: string): { stem: string; name: string; icon: string } | undefined {
	const word = KIND.exec(id);
	if (!word) return;
	const [, name, icon] = NAMES.find(([test]) => test.test(id))!;
	return { stem: id.slice(id.indexOf('.') + 1, word.index + word[0].length), name, icon };
}

const RUN = /^(run|on$|wash|main_?wash|pre_?wash|rins|spin|dry|clean|soak|steam|heating|cook|preheat|refresh|cool|detect|delayedstart|in_use|läuft)/i;
/** „Kochen fertig“ oder „Spülstopp“ fangen zwar so an, laufen aber nicht mehr */
const STILL = /(_end|_ended|done|complete|completed|_hold|stopped)$/i;
const STATES: Record<string, string> = {
	inactive: 'Bereit', ready: 'Bereit', initial: 'Bereit', standby: 'Bereit', stop: 'Bereit', idle: 'Bereit', delayedstart: 'Start verzögert', waiting_to_start: 'Start verzögert', reserved: 'Start verzögert', programmed: 'Programm gewählt',
	run: 'Läuft', running: 'Läuft', in_use: 'Läuft', pause: 'Pausiert', paused: 'Pausiert', rinse_hold: 'Spülstopp', actionrequired: 'Aktion nötig',
	finished: 'Fertig', end: 'Fertig', done: 'Fertig', complete: 'Fertig', program_ended: 'Fertig', running_end: 'Fertig', error: 'Fehler', failure: 'Fehler', aborting: 'Abbruch', program_interrupted: 'Abbruch', cancel: 'Abbruch',
	off: 'Aus', power_off: 'Aus', on: 'An', power_on: 'An', not_connected: 'Nicht verbunden',
	detecting: 'Wiegt die Wäsche', soaking: 'Weicht ein', prewash: 'Vorwäsche', washing: 'Wäscht', rinsing: 'Spült', spinning: 'Schleudert', drying: 'Trocknet', cooling: 'Kühlt ab', cool_down: 'Kühlt ab', refreshing: 'Frischt auf', preheating: 'Heizt vor'
};
export const running = (state = '') => RUN.test(state) && !STILL.test(state);
const isPower = (e: HassEntity | undefined) => /^k?W$/.test(String(e?.attributes.unit_of_measurement ?? ''));
/** Leistung in Watt, wenn statt des Geräts nur eine Steckdose mit Strommessung da ist */
export const wattsOf = (e: HassEntity | undefined): number | undefined => {
	const value = isPower(e) ? Number.parseFloat(e!.state) : NaN;
	return Number.isFinite(value) ? (e!.attributes.unit_of_measurement === 'kW' ? value * 1000 : value) : undefined;
};
/** Ab so viel Watt läuft das Gerät */
export const RUNS_FROM = 5;
export const applianceState = (state = '') => STATES[state.toLowerCase()] ?? state.replaceAll('_', ' ');

/** Restzeit in Minuten: Endzeitpunkt, `1:20` oder Zahl mit Einheit */
export function minutesLeft(e: HassEntity | undefined, now = Date.now()): number | undefined {
	if (!e || e.state === 'unavailable' || e.state === 'unknown') return undefined;
	const hm = /^(\d{1,2}):(\d\d)(?::\d\d)?$/.exec(e.state);
	if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
	const value = Number(e.state);
	if (Number.isFinite(value)) {
		const unit = String(e.attributes.unit_of_measurement ?? 'min');
		return unit === 'ms' ? value / 60_000 : unit === 's' ? value / 60 : unit === 'h' ? value * 60 : value;
	}
	const minutes = (Date.parse(e.state) - now) / 60_000;
	return Number.isFinite(minutes) && minutes > 0 ? minutes : undefined;
}

/** Programmnamen von Home Connect lesbar machen: `laundry_care_washer_program_cotton` → `cotton` */
const WORDS: Record<string, string> = {
	cotton: 'Baumwolle', easy_care: 'Pflegeleicht', mix: 'Mix', delicates_silk: 'Fein/Seide', wool: 'Wolle', eco_40_60: 'Eco 40-60', super_1530_super_15: 'Super 15', super_1530_super_1530: 'Super 15/30',
	rinse: 'Spülen', spin: 'Schleudern', spin_drain: 'Schleudern/Abpumpen', drain: 'Abpumpen', drum_clean: 'Trommelreinigung', auto_30: 'Auto 30', auto_40: 'Auto 40', auto_60: 'Auto 60', cold: 'Kalt', off: 'Aus'
};
export function optionName(value = ''): string {
	const key = value.toLowerCase().replaceAll('.', '_').replace(/^.*?_(program|enum_type_temperature|enum_type_spin_speed)_/, '');
	if (key === value.toLowerCase()) return value;
	return WORDS[key] ?? key.replace(/^cotton_/, 'Baumwolle ').replace(/^g_?c_?(\d+)$/, '$1 °C').replace(/^r_?p_?m_?(\d+)$/, '$1 U/min').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
}
