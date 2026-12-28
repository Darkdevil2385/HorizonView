import type { ChargePlan, ChargeStatus } from '$lib/charge/charge';
import { clock, dayName, daysUntil, number } from '$lib/ha/format';
import { t } from '$lib/i18n';

/** Mitten im Satz: „17:00“, „morgen 09:00“, „Mi 09:00“ */
const when = (time: number, now: Date) => {
	const days = daysUntil(new Date(time), now);
	return `${days === 0 ? '' : `${days === 1 ? t('morgen') : dayName(new Date(time), now)} `}${clock(time)}`;
};
/** Was der Ladeplan gerade tut, in einem Satz */
export function sayCharge(s: ChargeStatus, now: Date): string {
	if (!s.on) return t('Ausgeschaltet');
	if (s.error) return t('Home Assistant hat den Befehl abgelehnt');
	const next = s.parts.find(([from]) => from > now.getTime());
	const current = s.parts.find(([from, to]) => from <= now.getTime() && to > now.getTime());
	if (s.why === 'gone') return t('Wallbox nicht erreichbar');
	if (s.why === 'free') return next && !current ? t('Lädt ab {time}, sobald dein Auto da ist', { time: when(next[0], now) }) : t('Wartet auf dein Auto');
	if (s.why === 'charge') return t('Lädt jetzt, ohne auf den Plan zu warten');
	if (s.why === 'stop') return t('Angehalten bis zum Abstecken');
	if (s.why === 'in') {
		if (s.stuck) return t('Freigegeben, aber das Auto lädt nicht');
		const until = current && t(s.phase === 'charge' ? 'Lädt bis {time}' : 'Darf laden bis {time}', { time: when(current[1], now) });
		return until ?? (s.phase === 'charge' ? t('Lädt, der Strom ist günstig') : t('Darf laden, der Strom ist günstig'));
	}
	if (s.stuck) return t('Die Wallbox lässt sich nicht anhalten');
	if (s.why === 'done') return t('Die geplanten Stunden sind geladen');
	if (s.why === 'later') return t('Wartet auf die Preise für morgen');
	if (s.why === 'none') return t('Gerade ist kein Strompreis bekannt');
	return next ? t('Lädt ab {time}', { time: when(next[0], now) }) : t('Wartet auf günstigen Strom');
}
/** Was eingestellt ist */
export function sayPlan(p: ChargePlan, days: (d: number) => string): string {
	if (p.kind === 'price') return t('Bis {n} ct/kWh', { n: number(p.below!, 2) });
	if (p.kind === 'time') return `${p.days ? `${p.days.map(days).join(', ')} · ` : ''}${p.from} – ${p.to}`;
	return t('{n} Stunden, fertig bis {time}', { n: number(p.hours!), time: p.until! });
}
