import { plainKey } from '$cards/device';
import type { EntityEntry } from '$lib/ha/ha.svelte';

/** Klang am Gerät, bei Sonos und ähnlichen: fester Schlüssel und Beschriftung. Reihenfolge wie im Fenster. */
export const TONE: [test: RegExp, label: string][] = [
	[/(^|_)(night_mode|night_sound)$/, 'Nachtmodus'], [/(^|_)(dialog_level|speech_enhancement(_enabled)?)$/, 'Sprache verbessern'], [/(^|_)loudness$/, 'Loudness'],
	[/(^|_)bass$/, 'Bass'], [/(^|_)treble$/, 'Höhen'], [/(^|_)balance$/, 'Balance'], [/(^|_)sub_enabled$/, 'Subwoofer'], [/(^|_)(sub_gain|subwoofer_volume)$/, 'Subwoofer lauter'],
	[/(^|_)surround_enabled$/, 'Surround'], [/(^|_)music_surround_level$/, 'Surround bei Musik'], [/(^|_)surround_level$/, 'Surround bei TV'], [/(^|_)audio_delay$/, 'Ton verzögern'], [/(^|_)cross_fade$/, 'Lieder überblenden']
];
/** Schalter und Regler für den Klang unter den Entitäten eines Geräts */
export function toneOf(mates: EntityEntry[]): { id: string; label: string }[] {
	const left = mates.filter((e) => /^(switch|number)\./.test(e.entity_id) && !e.hidden_by);
	return TONE.flatMap(([test, label]) => {
		const at = left.findIndex((e) => [e.translation_key, e.unique_id].some((n) => n && test.test(plainKey(n))));
		return at < 0 ? [] : [{ id: left.splice(at, 1)[0].entity_id, label }];
	});
}
