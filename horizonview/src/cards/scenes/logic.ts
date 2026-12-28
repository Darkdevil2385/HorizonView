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

/** Symbole nach dem Namen, das erste passende gewinnt */
const ICONS: [RegExp, string][] = [
	[/gute.?nacht|good.?night|schlaf|sleep|bett|bed.?time/, 'mdi:weather-night'],
	[/morgen|morning|aufsteh|wake|wecken/, 'mdi:weather-sunset-up'],
	[/kino|film|movie|cinema|fernseh|\btv\b/, 'mdi:movie-open-outline'],
	[/urlaub|vacation|holiday|ferien/, 'mdi:beach'],
	[/abwesen|verlass|away|leav|\bweg\b/, 'mdi:home-export-outline'],
	[/heimkomm|nach.?hause|zuhause|\bhome\b|arriv|welcome|willkommen/, 'mdi:home-import-outline'],
	[/alles.?aus|all.?off|\baus\b|\boff\b/, 'mdi:power'],
	[/entspann|relax|gem(ü|ue)t|cozy|chill/, 'mdi:sofa-outline'],
	[/essen|dinner|koch|cook|fr(ü|ue)hst|breakfast/, 'mdi:silverware-fork-knife'],
	[/party|feier|disco/, 'mdi:party-popper'],
	[/lesen|read/, 'mdi:book-open-variant'],
	[/arbeit|work|b(ü|ue)ro|office|konzentr|focus/, 'mdi:laptop'],
	[/musik|music/, 'mdi:music'],
	[/abend|evening|sonnenunter|sunset/, 'mdi:weather-sunset-down'],
	[/hell|bright|putz|clean/, 'mdi:lightbulb-on-outline'],
	[/g(ä|ae)ste|guest|besuch/, 'mdi:account-group-outline']
];
export const iconFor = (name: string) => ICONS.find(([test]) => test.test(name.toLowerCase().replace(/_/g, ' ')))?.[1];
