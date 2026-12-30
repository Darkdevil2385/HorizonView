import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { shared } from '$lib/shared/shared.svelte';
import type { Config } from '$lib/types';
import { haRow, ownRow, presetMs, type Preset, type Row } from './rows';

/** Alle Timer dieser Karte, was zuerst abläuft steht vorn. Ruhende aus Home Assistant kommen zuletzt. */
export function rowsOf(config: Config, now: number): Row[] {
	const own = config.own === false ? [] : shared.seen(config).map((x) => ownRow(x, shared.now));
	const rest = ((config.entities ?? []) as string[]).map((id) => haRow(id, ha.get(id), now));
	const rank = (r: Row) => (r.state === 'idle' ? 1 : 0);
	return [...own, ...rest].sort((a, b) => rank(a) - rank(b) || (rank(a) ? 0 : a.left - b.left));
}
export function begin(config: Config, p: Preset) {
	const name = p.name?.trim() || t('Timer');
	return shared.change({ do: 'start', name, ms: presetMs(p), icon: p.icon, color: p.color, ...(config.notify ? { notify: config.notify, message: t('{name} ist abgelaufen', { name }) } : {}) });
}
const call = (service: string, r: Row, data = {}) => app.call(`timer.${service}`, data, { entity_id: r.id });
/** Anhalten oder weiterlaufen lassen */
export function flip(r: Row) {
	if (r.own) return shared.change({ do: r.state === 'done' ? 'stop' : r.state === 'run' ? 'pause' : 'resume', id: r.id });
	return call(r.state === 'run' ? 'pause' : 'start', r);
}
export const stop = (r: Row) => (r.own ? shared.change({ do: 'stop', id: r.id }) : call('cancel', r));
export function extend(r: Row, minutes: number) {
	if (r.own) return shared.change({ do: 'more', id: r.id, ms: minutes * 60_000 });
	// Home Assistant kann einen Timer nicht über seine Dauer hinaus verlängern, deshalb neu mit der längeren Zeit
	return call('start', r, { duration: Math.round(r.left / 1000) + minutes * 60 });
}
