import type { HassEntity } from 'home-assistant-js-websocket';
import { nameOf } from '$lib/ha/format';
import { isDone, leftOf, type Countdown } from '$lib/shared/shared';
import type { Config } from '$lib/types';

export interface Row {
	id: string;
	name: string;
	icon: string;
	color?: string;
	left: number;
	total: number;
	state: 'run' | 'pause' | 'done' | 'idle';
	/** aus HorizonView, sonst ein Timer aus Home Assistant */
	own: boolean;
}

/** `0:07:00` oder `1 day, 2:00:00` in Millisekunden */
export function spanOf(text: unknown): number {
	const m = /^(?:(\d+) days?, )?(\d+):(\d\d):(\d\d)/.exec(String(text ?? ''));
	return m ? ((Number(m[1] ?? 0) * 24 + Number(m[2])) * 3600 + Number(m[3]) * 60 + Number(m[4])) * 1000 : 0;
}
export const ownRow = (x: Countdown, now: number): Row => ({
	id: x.id, name: x.name, icon: x.icon || 'mdi:timer-outline', color: x.color, left: leftOf(x, now), total: x.total, state: isDone(x, now) ? 'done' : x.end === undefined ? 'pause' : 'run', own: true
});
export function haRow(id: string, e: HassEntity | undefined, now: number): Row {
	const total = spanOf(e?.attributes.duration);
	const state = e?.state === 'active' ? 'run' : e?.state === 'paused' ? 'pause' : 'idle';
	const left = state === 'run' ? Math.max(0, Date.parse(e!.attributes.finishes_at) - now) : state === 'pause' ? spanOf(e!.attributes.remaining) : total;
	return { id, name: nameOf(e, id), icon: e?.attributes.icon || 'mdi:timer-outline', left: Number.isFinite(left) ? left : total, total, state, own: false };
}

export interface Preset {
	name?: string;
	icon?: string;
	color?: string;
	minutes?: number;
	seconds?: number;
}
export const presetMs = (p: Preset) => (Number(p.minutes ?? 0) * 60 + Number(p.seconds ?? 0)) * 1000;
/** Schnelltimer der Kopfzeile. Ohne eigene Auswahl die üblichen Zeiten. */
export const quickPresets = (c: Config): Preset[] => {
	const own = presetsOf(c);
	return own.length ? own : [1, 3, 5, 10, 15, 20, 30, 45, 60].map((minutes) => ({ minutes }));
};
export const presetsOf = (c: Config) => ((c.presets ?? []) as Preset[]).filter((p) => presetMs(p) >= 1000);
