import type { Config } from '$lib/types';

/** Minuten bis zum Losgehen, `part` läuft von 1 auf 0. Danach steht noch eine Viertelstunde „Zeit zu gehen“ da. */
export function countdown(config: Config, now: Date): { left: number; part: number; tone: 'ok' | 'soon' | 'late' } | undefined {
	const [, h, m] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(config.until ?? '')) ?? [];
	if (!h) return;
	const lead = Number(config.lead) || 45;
	const left = Number(h) * 60 + Number(m) - (now.getHours() * 60 + now.getMinutes());
	if (left > lead || left <= -15) return;
	return { left: Math.max(0, left), part: Math.max(0, left / lead), tone: left <= 3 ? 'late' : left <= 10 ? 'soon' : 'ok' };
}
