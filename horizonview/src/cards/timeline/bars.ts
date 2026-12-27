import type { HassEntity } from 'home-assistant-js-websocket';
import { isOn, startOfDay } from '$lib/ha/format';
import type { Config } from '$lib/types';

/** Zustand, der ab `time` gilt */
export interface Mark {
	time: number;
	state: string;
}
export interface Part {
	from: number;
	to: number;
	state: string;
}
export interface Span {
	from: number;
	to: number;
}
/** `other`: weder an noch aus, z. B. der Raum, in dem der Sauger gerade ist */
export type Phase = 'on' | 'off' | 'gone' | 'other';

const OFF = new Set(['off', 'closed', 'locked', 'not_home', 'idle', 'standby', 'docked', 'disarmed', 'inactive', 'ready', 'finished', 'below_horizon', 'none', '', 'stopped', 'complete', 'charged']);
export function phaseOf(state: string): Phase {
	const s = state.toLowerCase();
	if (s === 'unavailable' || s === 'unknown') return 'gone';
	if (OFF.has(s)) return 'off';
	return isOn({ state: s } as HassEntity) || s.startsWith('armed') || s === 'above_horizon' || s === 'running' ? 'on' : 'other';
}

/** Zahlen wie Watt werden zu an und aus. Ohne Grenze zählt alles über null. */
export function asState(state: string, over: number | undefined, measured: boolean): string {
	if (!measured) return state;
	const n = Number.parseFloat(state);
	return Number.isFinite(n) ? ((over === undefined ? n > 0 : n >= over) ? 'on' : 'off') : state;
}

/** Nur die Wechsel behalten. Ein Leistungsmesser schickt sonst zehntausende gleiche Einträge. */
export const changes = (marks: Mark[]): Mark[] => marks.filter((m, i) => m.state !== marks[i - 1]?.state);

/** Zeiträume mit gleichem Zustand. Was vor dem ersten Eintrag war, weiß niemand und bleibt leer. */
export function partsOf(marks: Mark[], from: number, to: number): Part[] {
	const sorted = [...marks].sort((a, b) => a.time - b.time);
	const out: Part[] = [];
	sorted.forEach((m, i) => {
		const a = Math.max(from, m.time);
		const b = Math.min(to, sorted[i + 1]?.time ?? to);
		if (b <= a) return;
		const last = out.at(-1);
		if (last && last.state === m.state && last.to >= a) last.to = b;
		else out.push({ from: a, to: b, state: m.state });
	});
	return out;
}

/** Wie lange und wie oft an, dazu der Zustand, der dabei am längsten galt */
export function sumOf(parts: Part[]): { time: number; count: number; state?: string } {
	const long = new Map<string, number>();
	let [time, count] = [0, 0];
	parts.forEach((p, i) => {
		if (phaseOf(p.state) !== 'on') return;
		time += p.to - p.from;
		// Von „öffnet“ zu „offen“ ist kein zweites Mal
		const before = parts[i - 1];
		if (!before || phaseOf(before.state) !== 'on') count++;
		long.set(p.state, (long.get(p.state) ?? 0) + p.to - p.from);
	});
	return { time, count, state: [...long].sort((a, b) => b[1] - a[1])[0]?.[0] };
}

const TONES: Record<string, string> = { heat: 'var(--hot)', cool: 'var(--cold)', dry: 'var(--warn)', paused: 'var(--warn)', pause: 'var(--warn)', returning: 'var(--cold)', triggered: 'var(--bad)', error: 'var(--bad)', jammed: 'var(--bad)' };
const OTHERS = ['#e8a33d', '#6aa8ff', '#e874b4', '#a58bff', '#5fdc9c'];
/** Farbe eines Abschnitts, ohne Angabe bleibt die Bahn leer. `seen`: übrige Zustände in fester Reihenfolge. */
export function toneOf(state: string, colors: Config[], own: string | undefined, seen: string[] = [], text = ''): string | undefined {
	const is = (c: Config) => [state, text].some((s) => s && s.toLowerCase() === String(c.state ?? '').trim().toLowerCase());
	const chosen = colors.find((c) => c.color && c.state && is(c));
	if (chosen) return chosen.color;
	const phase = phaseOf(state);
	if (phase === 'off' || phase === 'gone') return;
	const known = TONES[state.toLowerCase()];
	if (phase === 'on') return own || known || 'var(--accent)';
	return known ?? OTHERS[Math.max(0, seen.indexOf(state)) % OTHERS.length];
}

/** Zeitraum eines Balkens je Tag, heute zuerst. Über `Date`, damit die Zeitumstellung stimmt. */
export function daysBack(count: number, now: number): Span[] {
	return Array.from({ length: count }, (_, i) => {
		const day = startOfDay(now);
		day.setDate(day.getDate() - i);
		const next = new Date(day);
		next.setDate(next.getDate() + 1);
		return { from: +day, to: +next };
	});
}

const HOUR = 3_600_000;
/** Runde Zeiten für die Beschriftung, höchstens etwa sechs */
export function ticksOf(from: number, to: number): number[] {
	const hours = (to - from) / HOUR;
	const step = [1, 2, 3, 6, 12, 24, 48, 72, 168].find((s) => hours / s <= 6) ?? 336;
	const d = startOfDay(from);
	const out: number[] = [];
	while (+d <= to) {
		if (+d >= from) out.push(+d);
		if (step >= 24) d.setDate(d.getDate() + step / 24);
		else d.setHours(d.getHours() + step);
	}
	return out;
}
