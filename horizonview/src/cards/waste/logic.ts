import { dayName, daysUntil } from '$lib/ha/format';
import { locale, t } from '$lib/i18n';
import type { CalEvent } from '../calendar/events';

/** Kalender, die nach Müllabfuhr klingen */
export const WASTE = /abfall|muell|müll|awg|waste|entsorg|tonne/;

export interface WasteType {
	name: string;
	match?: string;
	icon?: string;
	color?: string;
}

const TYPES: (WasteType & { name: string; match: string; also: string })[] = [
	{ name: 'Restmüll', match: 'Rest', also: 'residual, general, refuse, rubbish', icon: 'mdi:trash-can-outline', color: '#aeb4bf' },
	{ name: 'Gelber Sack', match: 'Gelb', also: 'recycl, packaging, plastic', icon: 'mdi:recycle-variant', color: '#f8c400' },
	{ name: 'Papier', match: 'Papier', also: 'paper, cardboard', icon: 'mdi:newspaper-variant-multiple-outline', color: '#5c96ff' },
	{ name: 'Bio', match: 'Bio', also: 'organic, food, garden', icon: 'mdi:leaf', color: '#62b862' }
];

/** Die üblichen Tonnen. In anderen Sprachen mit übersetztem Namen und zusätzlich den englischen Wörtern, der Kalender kann trotzdem deutsch sein. */
export const defaultTypes = (): WasteType[] =>
	TYPES.map(({ also, ...x }) => (locale().startsWith('de') ? x : { ...x, name: t(x.name), match: `${x.match}, ${also}` }));

/** Ab wann der Wochentag statt der Tage erscheint */
export const WEEKDAY: [string, string][] = [
	['', 'Nie, immer die Tage'],
	['2', 'Ab 2 Tagen vorher'],
	['3', 'Ab 3 Tagen vorher'],
	['4', 'Ab 4 Tagen vorher'],
	['5', 'Ab 5 Tagen vorher'],
	['6', 'Ab 6 Tagen vorher'],
	['all', 'Immer, weiter weg mit Datum']
];

/** „Heute“, „Morgen“, dann die Tage oder nach Wunsch der Wochentag */
export function whenText(date: Date, now = new Date(), weekday?: string | number): string {
	const days = daysUntil(date, now);
	return days < 2 || weekday === 'all' || days <= Math.min(6, Number(weekday) || 0) ? dayName(date, now) : t('in {n} Tagen', { n: days });
}

/** Nächste Abholung je Tonne. Nach der Uhrzeit `until` gilt die heutige als erledigt. */
export function nextPickups(events: CalEvent[], types: WasteType[], until = '10:00', now = new Date()) {
	const [h, m] = until.split(':').map(Number);
	const over = now.getHours() * 60 + now.getMinutes() >= (h || 0) * 60 + (m || 0);
	return types
		.map((type) => {
			// Mehrere Wörter mit Komma, eines davon genügt
			const words = String(type.match || type.name || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
			const next = events.find((e) => {
				const days = daysUntil(e.start, now);
				return words.some((x) => e.summary.toLowerCase().includes(x)) && (days > 0 || (days === 0 && !over));
			});
			return { type, date: next?.start, days: next ? daysUntil(next.start, now) : undefined };
		})
		.sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
}
