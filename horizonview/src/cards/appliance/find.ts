import { devicesOf, fill, findRole, nameOfDevice, wordsOf, type Found, type Home, type Pick, type Roles } from '../device';
import { KIND, NAMES } from './logic';

/** Felder der Karte und woran man sie bei Home Connect, Miele, LG, Samsung und anderen erkennt */
export const ROLES: Roles = {
	state: {
		in: ['sensor'],
		is: [/(^|_)(operation_state|betriebszustand|betriebsstatus|machine_state)$/, /(^|_)(current_state|current_status|aktueller_status|geratestatus|appliance_state)$/, /(^|_)(status|state|zustand)$/],
		not: /job_state|sub_|door|(^|_)tur(_|$)|wifi|wlan|netzwerk|network|update|remote|fernsteuerung|water|energy|filter/
	},
	end: {
		in: ['sensor'],
		is: [/(^|_)(program_finish_time|finish_time|completion_time|end_time|endzeit|fertig_um|fertigstellungszeit|finish|ende)$/, /(^|_)(remaining_time|remaining_program_time|time_remaining|time_left|remain|remaining|restzeit|restlaufzeit|verbleibende_zeit)$/],
		not: /sub_|location/
	},
	program: { in: ['select', 'sensor'], is: [/(^|_)(selected_program|ausgewahltes_programm)$/, /(^|_)(active_program|aktives_programm|program_id|washing_course|washer_mode|dryer_mode|program|programm|programme)$/] },
	power: { in: ['switch'], is: [/(^|_)(power|einschalter|einschalten|power_switch)$/, /(waschmaschine|trockner|geschirrspuler|backofen|washer|dryer|dishwasher|oven)$/] },
	pause: { in: ['button'], is: [/(^|_)(pause|pause_program|programm_pausieren|pausieren)$/] },
	stop: { in: ['button'], is: [/(^|_)(stop|stop_program|cancel|programm_stoppen|stoppen|abbrechen)$/] },
	options: { in: ['select'], is: [/temperatur|(^|_)(spin|schleuder)/], many: true }
};
/** Eine Steckdose mit Strommessung genügt auch: Läuft das Gerät, zieht es Strom. */
const WATTS = { in: ['sensor'], unit: /^k?W$/, class: ['power'], not: /max|peak|yesterday|gestern/ };

function configOf(device: string, ids: string[], home: Home): Config {
	const words = wordsOf(device, ids, home);
	const kind = KIND.test(words) ? NAMES.find(([test]) => test.test(words)) : undefined;
	const found = fill(ROLES, ids, home);
	const watts = found.state ? undefined : findRole(WATTS, ids, home)[0];
	const own = watts && ids.find((id) => id.startsWith('switch.'));
	return { name: kind?.[1] ?? nameOfDevice(home.device(device)), icon: kind?.[2] ?? 'mdi:washing-machine', ...found, ...(watts ? { state: watts } : {}), ...(own ? { power: own } : {}) };
}
type Config = Record<string, any>;

export const pick: Pick = {
	keys: ['name', 'icon', 'state', 'power', 'end', 'program', 'pause', 'stop', 'options', 'endAlt', 'hints'],
	from: configOf,
	find: (home) =>
		[...devicesOf(home)]
			.flatMap(([device, ids]): Found[] => {
				if (!KIND.test(wordsOf(device, ids, home))) return [];
				const config = configOf(device, ids, home);
				return config.state ? [{ device, name: nameOfDevice(home.device(device)) || config.name, config }] : [];
			})
			// Wer seinen Zustand selbst meldet, steht vor der Steckdose davor
			.sort((a, b) => Number(!a.config.end && !a.config.program) - Number(!b.config.end && !b.config.program))
};
