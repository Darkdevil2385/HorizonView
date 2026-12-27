import type { HassEntity } from 'home-assistant-js-websocket';
import { isSet, matches, type Rule } from './rules';

/** Reine Logik der Wandpanel-Automatik. Ohne Einträge in `dashboard.panel` ist alles aus. */
type State = { state: string } | undefined;

/** Diese Geräte haben keinen Ein-Zustand: jede Änderung ist eine Auslösung */
const STATELESS = new Set(['button', 'input_button', 'event', 'scene']);

/** Hat das Gerät zwischen zwei Ständen ausgelöst? */
export function hasTriggered(entity: string | undefined, previous: State, next: State, rule: Rule = {}): boolean {
	if (!entity || !previous || !next || previous.state === next.state) return false;
	if (next.state === 'unavailable' || next.state === 'unknown') return false;
	// Nach einem HA-Neustart kommt der alte Stand zurück, das ist keine Auslösung
	if (previous.state === 'unavailable') return false;
	// Ein noch nie gedrückter Taster steht auf „unknown“, sein erster Druck zählt
	if (STATELESS.has(entity.split('.')[0])) return true;
	if (previous.state === 'unknown') return false;
	const test = isSet(rule) ? rule : { is: 'on', not: rule.not };
	const holds = (s: { state: string }) => matches({ ...test, entity }, () => s as HassEntity);
	return holds(next) && !holds(previous);
}

function minutes(time: string | undefined): number | undefined {
	const match = /^(\d{1,2}):(\d{2})/.exec(String(time ?? ''));
	const value = match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN;
	return value < 24 * 60 ? value : undefined;
}

/** Liegt die Uhrzeit im Bereich? Geht auch über Mitternacht. */
export function inTimeRange(now: Date, from: string | undefined, to: string | undefined): boolean {
	const start = minutes(from);
	const end = minutes(to);
	if (start === undefined || end === undefined || start === end) return false;
	const current = now.getHours() * 60 + now.getMinutes();
	return start < end ? current >= start && current < end : current >= start || current < end;
}

/** Was der Bildschirmschoner ohne Auswahl zeigt */
export const SAVER_SHOW = ['time', 'date', 'weather'];

export const popupSeconds = (value: unknown) => Math.min(600, Math.max(5, Number(value) || 20));
