import { daysUntil } from '$lib/ha/format';
import type { CalEvent } from '../calendar/events';

/** Kalender, die nach Müllabfuhr klingen */
export const WASTE = /abfall|muell|müll|awg|waste|entsorg|tonne/;

export interface WasteType {
	name: string;
	match?: string;
	icon?: string;
	color?: string;
}

export const DEFAULT_TYPES: WasteType[] = [
	{ name: 'Restmüll', match: 'Rest', icon: 'mdi:trash-can-outline', color: '#aeb4bf' },
	{ name: 'Gelber Sack', match: 'Gelb', icon: 'mdi:recycle-variant', color: '#f8c400' },
	{ name: 'Papier', match: 'Papier', icon: 'mdi:newspaper-variant-multiple-outline', color: '#5c96ff' },
	{ name: 'Bio', match: 'Bio', icon: 'mdi:leaf', color: '#62b862' }
];

/** Nächste Abholung je Tonne. Nach der Uhrzeit `until` gilt die heutige als erledigt. */
export function nextPickups(events: CalEvent[], types: WasteType[], until = '10:00', now = new Date()) {
	const [h, m] = until.split(':').map(Number);
	const over = now.getHours() * 60 + now.getMinutes() >= (h || 0) * 60 + (m || 0);
	return types
		.map((type) => {
			const word = String(type.match || type.name || '').trim().toLowerCase();
			const next = events.find((e) => {
				const days = daysUntil(e.start, now);
				return word !== '' && e.summary.toLowerCase().includes(word) && (days > 0 || (days === 0 && !over));
			});
			return { type, date: next?.start, days: next ? daysUntil(next.start, now) : undefined };
		})
		.sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
}
