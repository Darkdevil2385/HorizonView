import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf } from '$lib/ha/format';

/** Eine Szene hat als Zustand, wann sie zuletzt lief. Skripte und Automationen merken es sich extra. */
const startedAt = (e: HassEntity) => Date.parse(['script', 'automation'].includes(domainOf(e.entity_id)) ? String(e.attributes.last_triggered ?? '') : e.state);

/** Was davon zuletzt gestartet wurde */
export function latest(list: (HassEntity | undefined)[]): string | undefined {
	let best: [string, number] | undefined;
	for (const e of list) {
		const at = e ? startedAt(e) : NaN;
		if (Number.isFinite(at) && at > (best?.[1] ?? 0)) best = [e!.entity_id, at];
	}
	return best?.[0];
}
