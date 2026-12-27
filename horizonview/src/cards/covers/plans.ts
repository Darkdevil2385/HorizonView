import { t } from '$lib/i18n';
import type { Config } from '$lib/types';

export interface Plan {
	enabled: boolean;
	open_time: string;
	close_time: string;
}
export const planSensor = (config: Config) => String(config.schedule || 'sensor.horizon_shutters');

/** „auf 07:15 · zu 21:30“ */
export const planText = (p: Plan | undefined) => (p?.enabled ? t('auf {open} · zu {close}', { open: p.open_time, close: p.close_time }) : '');

const time = (value: unknown, fallback: string) => /^(\d\d:\d\d)/.exec(String(value ?? ''))?.[1] ?? fallback;

/** Zeiten aller Rollos, auch der nicht gezeigten: gespeichert wird immer die ganze Liste */
export function plans(attributes: Record<string, any>, ids: string[]): Record<string, Plan> {
	const known = (attributes.cover_schedules ?? {}) as Record<string, Partial<Plan>>;
	const [open, close] = [time(attributes.open_time, '07:00'), time(attributes.close_time, '22:00')];
	return Object.fromEntries([...new Set([...Object.keys(known), ...ids])].map((id) => [id, { enabled: known[id]?.enabled !== false, open_time: time(known[id]?.open_time, open), close_time: time(known[id]?.close_time, close) }]));
}
