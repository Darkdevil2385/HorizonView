import { clock, dayName } from '$lib/ha/format';
import { t } from '$lib/i18n';
import type { Warning } from './outside';

const point = (at: number, now: Date) => {
	const date = new Date(at);
	return date.toDateString() === now.toDateString() ? clock(date) : `${dayName(date, now)}, ${clock(date)}`;
};
/** „Bis 14:00“, „Morgen, 08:00 bis Morgen, 12:00“ */
export function when(w: Pick<Warning, 'from' | 'to'>, now: Date): string {
	const later = w.from !== undefined && w.from > now.getTime();
	if (later && w.to) return t('{from} bis {to}', { from: point(w.from!, now), to: point(w.to, now) });
	if (later) return t('Ab {time}', { time: point(w.from!, now) });
	return w.to ? t('Bis {time}', { time: point(w.to, now) }) : t('Gilt jetzt');
}
