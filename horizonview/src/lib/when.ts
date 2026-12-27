import type { Field } from '$cards/types';
import { inTimeRange } from './panel';

/** Wann etwas zu sehen ist: Tageszeit, Wochentag, Sonne, Anwesenheit und Benutzer. Leer heißt immer. */
export interface When {
	parts?: string[];
	from?: string;
	to?: string;
	days?: string[];
	sun?: 'day' | 'night';
	who?: 'home' | 'away';
	/** Kennungen der Benutzer von Home Assistant */
	users?: string[];
}
/** Was gerade gilt */
export interface Moment {
	now: Date;
	/** Zustände aller Personen */
	persons?: string[];
	/** Zustand von `sun.sun` */
	sun?: string;
	user?: string;
}

const PARTS: Record<string, [string, string]> = { morning: ['05:00', '11:00'], day: ['11:00', '17:00'], evening: ['17:00', '22:00'], night: ['22:00', '05:00'] };
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKEND = ['sat', 'sun'];

/** Eine Zeit über Mitternacht gehört zum Tag, an dem sie beginnt: „Freitag ab 22 Uhr“ gilt auch am Samstag um 1 Uhr */
function rightDay(days: string[], now: Date, from?: string, to?: string): boolean {
	const early = from && to && from > to && `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` < to;
	const day = DAYS[(now.getDay() + (early ? 6 : 0)) % 7];
	return days.includes(day) || days.includes(WEEKEND.includes(day) ? 'weekend' : 'workday');
}

export function isTime(w: When | undefined, m: Moment): boolean {
	if (!w) return true;
	const parts = (w.parts ?? []).filter((p) => PARTS[p]);
	const spans: [string?, string?][] = parts.map((p) => PARTS[p]);
	// Eigene Uhrzeit kommt zu den Tageszeiten dazu. Fehlt eine Seite, gilt Mitternacht.
	if (w.from || w.to) spans.push([w.from || '00:00', w.to || '00:00']);
	const days = w.days ?? [];
	const dayFits = (from?: string, to?: string) => !days.length || rightDay(days, m.now, from, to);
	if (spans.length ? !spans.some(([from, to]) => inTimeRange(m.now, from, to) && dayFits(from, to)) : !dayFits()) return false;
	if (w.sun && m.sun && (m.sun === 'above_horizon') !== (w.sun === 'day')) return false;
	if (w.who && m.persons?.length && m.persons.includes('home') !== (w.who === 'home')) return false;
	return !w.users?.length || !m.user || w.users.includes(m.user);
}

export const whenFields: Field[] = [
	{ key: 'parts', label: 'Zu dieser Tageszeit', hint: 'Ohne Auswahl den ganzen Tag. Morgens: 5 bis 11 Uhr, tagsüber: 11 bis 17 Uhr, abends: 17 bis 22 Uhr.', type: 'chips', options: [['morning', 'Morgens'], ['day', 'Tagsüber'], ['evening', 'Abends'], ['night', 'Nachts']] },
	{ key: 'from', label: 'Oder ab', type: 'time', advanced: true },
	{ key: 'to', label: 'Bis', type: 'time', advanced: true },
	{ key: 'days', label: 'An diesen Tagen', type: 'chips', options: [['workday', 'Unter der Woche'], ['weekend', 'Am Wochenende'], ['mon', 'Mo'], ['tue', 'Di'], ['wed', 'Mi'], ['thu', 'Do'], ['fri', 'Fr'], ['sat', 'Sa'], ['sun', 'So']] },
	{ key: 'who', label: 'Anwesenheit', type: 'select', options: [['', 'Egal'], ['home', 'Jemand ist da'], ['away', 'Niemand ist da']] },
	{ key: 'sun', label: 'Sonne', type: 'select', options: [['', 'Egal'], ['day', 'Bei Tageslicht'], ['night', 'Im Dunkeln']] }
];
