import type { HassEntity } from 'home-assistant-js-websocket';
import { ha } from '$lib/ha/ha.svelte';
import { domainOf, isGone, isOn } from '$lib/ha/format';

export const SWATCHES = [[28, 70, 'Warmes Orange'], [0, 90, 'Rot'], [320, 75, 'Pink'], [270, 80, 'Violett'], [220, 85, 'Blau'], [180, 80, 'Türkis'], [120, 75, 'Grün'], [52, 85, 'Gelb']] as const;
export const WHITES = [['Warm', 2700, '#ffc98a'], ['Neutral', 4000, '#fff0dc'], ['Kalt', 6000, '#cfe2ff']] as const;

/** Was eine Lampe kann und gerade zeigt */
export function lightOf(e: HassEntity | undefined) {
	const a = e?.attributes ?? {};
	const modes = (a.supported_color_modes ?? []) as string[];
	const [cold, warm] = [Number(a.max_color_temp_kelvin) || 6500, Number(a.min_color_temp_kelvin) || 2000];
	const on = e?.state === 'on';
	const colored = on && Boolean(a.hs_color) && ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(a.color_mode);
	return {
		on,
		dims: modes.some((m) => m !== 'onoff'),
		white: modes.includes('color_temp'),
		color: modes.some((m) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m)),
		level: on ? Math.max(1, Math.round((a.brightness ?? 255) / 2.55)) : 0,
		warm,
		cold,
		kelvin: Number(a.color_temp_kelvin) || Math.max(warm, 2700),
		/** leuchtet gerade in Weiß mit diesem Ton */
		tone: on && a.color_mode === 'color_temp' ? Number(a.color_temp_kelvin) || undefined : undefined,
		hue: colored ? Number(a.hs_color[0]) : 0,
		saturation: colored ? Number(a.hs_color[1]) : 0,
		colored
	};
}
export type Light = ReturnType<typeof lightOf>;
/** Weißton in den Grenzen der Lampe */
export const kelvinIn = (l: Light, k: number) => Math.round(Math.max(l.warm, Math.min(l.cold, k)));
export const isWhite = (l: Light, k: number) => l.tone !== undefined && Math.abs(l.tone - kelvinIn(l, k)) < 200;

/** Farbe der Lampe für Symbole und Regler, auf hellem wie dunklem Grund sichtbar */
export function tintOf(e: HassEntity | undefined): string {
	const l = lightOf(e);
	if (l.colored && l.saturation > 8) return `hsl(${Math.round(l.hue)} ${Math.round(Math.max(45, l.saturation))}% 62%)`;
	return l.tone === undefined ? 'var(--amber)' : l.tone < 3300 ? '#ffb054' : l.tone < 5000 ? '#f3c56b' : '#8dbbf2';
}

/** Welche Lampe steht für die ganze Gruppe? Erst die erreichbaren, dann die eingeschalteten, dann wer am meisten kann. */
export function leadOf(ids: string[]): string | undefined {
	const rank = (id: string) => {
		const e = ha.get(id);
		return (isGone(e) ? 0 : 100) + (isOn(e) ? 50 : 0) + (e?.attributes.supported_color_modes?.length ?? 0);
	};
	return ids.filter((id) => domainOf(id) === 'light' && ha.get(id)).sort((a, b) => rank(b) - rank(a))[0];
}
