import type { HassEntity } from 'home-assistant-js-websocket';

export const MODES = [[1, 'arm_home', 'Zuhause', 'mdi:shield-home-outline'], [2, 'arm_away', 'Abwesend', 'mdi:shield-lock-outline'], [4, 'arm_night', 'Nacht', 'mdi:shield-moon-outline'], [32, 'arm_vacation', 'Urlaub', 'mdi:shield-airplane-outline'], [16, 'arm_custom_bypass', 'Eigene Art', 'mdi:shield-half-full']] as const;

/** Was die Anlage kann. Mit eigener Auswahl in deren Reihenfolge, die eigene Art nur dann. */
export function armModes(e: HassEntity | undefined, only?: string[]) {
	const can = MODES.filter(([bit]) => Number(e?.attributes.supported_features ?? 7) & bit);
	return only ? only.flatMap((key) => can.filter((m) => m[1] === key)) : can.filter((m) => m[0] !== 16);
}

/** Sekunden bis scharf oder bis zum Alarm. Nur Anlagen wie Alarmo verraten die Wartezeit. */
export function countdown(e: HassEntity | undefined, now: Date): number | undefined {
	const delay = Number(e?.attributes.delay);
	if (!e || !['arming', 'pending'].includes(e.state) || !(delay > 0)) return undefined;
	return Math.max(0, Math.ceil(delay - (now.getTime() - Date.parse(e.last_changed)) / 1000));
}
