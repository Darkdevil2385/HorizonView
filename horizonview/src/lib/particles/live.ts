import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf } from '$lib/ha/format';
import { areaOf, type Fx, type Item } from './types';

/** Die Lichtpunkte passen sich der Lage im Haus an. Reihenfolge der Auswahl heißt: Das erste, was zutrifft, gewinnt. */
export type Situation = 'alarm' | 'rain' | 'storm' | 'snow' | 'music' | 'charging' | 'sun' | 'christmas' | 'night';
export const SITUATIONS: Record<Situation, [name: string, motif: string, colors: string[]]> = {
	alarm: ['Alarm ist scharf', 'shield', ['#ff5c6c', '#ff9a5c', '#ff3b6b']],
	storm: ['Gewitter', 'storm', ['#8fa8ff', '#ffe257', '#7a5cff']],
	rain: ['Regen', 'rain', ['#5cc8ff', '#3f8cff', '#6ef0ff']],
	snow: ['Schnee', 'snow', ['#b9e4ff', '#ffffff', '#8fc4ff']],
	charging: ['Auto lädt', 'car', ['#12ff96', '#36e0ff', '#5fdc9c']],
	music: ['Musik läuft', 'music', ['#ff4fa3', '#b45cff', '#4f7cff']],
	sun: ['Sonnenstrom im Überfluss', 'sun', ['#ffe257', '#ffab26', '#ff7a3d']],
	christmas: ['Weihnachtszeit', 'tree', ['#2fe08a', '#ffe257', '#ff4d5e']],
	night: ['Nacht', 'moon', ['#a9b8ff', '#ffffff', '#6f7dff']]
};
export const LIVE_START: Situation[] = ['alarm', 'storm', 'rain', 'snow', 'charging', 'music', 'sun', 'christmas'];

export interface Live {
	order?: string[];
	/** Sensor für die Solarleistung und ab wie viel Watt */
	solar?: string;
	from?: number;
	/** `false`: immer die gewählten Farben */
	tint?: boolean;
	own?: (Item & { when?: string })[];
}
export interface Around {
	all: HassEntity[];
	now: Date;
	weather?: string;
	/** Watt, die gerade vom Dach kommen und die ins Netz gehen */
	solar?: number;
	out?: number;
	/** lädt laut Auto-Karte */
	charging?: boolean;
}

export function situationOf(home: Around, live: Live = {}): Situation | undefined {
	const of = (domain: string) => home.all.filter((e) => domainOf(e.entity_id) === domain);
	const sky = home.weather ?? of('weather')[0]?.state ?? '';
	const [month, day, hour] = [home.now.getMonth(), home.now.getDate(), home.now.getHours()];
	const tests: Record<Situation, () => boolean> = {
		alarm: () => of('alarm_control_panel').some((e) => /^armed|triggered/.test(e.state)),
		storm: () => /lightning/.test(sky),
		rain: () => /rainy|pouring|hail/.test(sky),
		snow: () => /^snowy/.test(sky),
		charging: () => Boolean(home.charging),
		// Fernseher spielen Filme, Musik erkennt man an ihrer Art oder am Interpreten
		music: () => of('media_player').some((e) => e.state === 'playing' && (e.attributes.media_content_type === 'music' || Boolean(e.attributes.media_artist))),
		sun: () => (home.out !== undefined && home.out > 100) || (home.solar ?? 0) >= (Number(live.from) || 1500),
		christmas: () => month === 11 && day <= 26,
		night: () => hour >= 22 || hour < 5
	};
	return ((live.order as Situation[] | undefined) ?? LIVE_START).find((s) => tests[s]?.());
}

/** Einstellung mit dem passenden Motiv. Ohne besondere Lage bleibt, was unter „Motiv“ gewählt ist. */
export function dress(fx: Fx, live: Live | undefined, now: Situation | undefined): Fx {
	const { live: _live, ...rest } = fx as Fx & { live?: Live };
	if (!now) return { ...rest, show: 'motif' };
	const { when: _when, ...own } = live?.own?.find((x) => x.when === now && (x.image || x.text?.trim() || x.icon)) ?? {};
	// Im Editor stehen gelöschte Angaben leer in der Liste: das Bild vor dem Text, der Text vor dem Symbol
	const item: Item = own.image ? { image: own.image } : own.text?.trim() ? { text: own.text } : own.icon ? { icon: own.icon } : { motif: SITUATIONS[now][1] };
	return { ...rest, show: areaOf(item), one: { [areaOf(item)]: item }, ...(live?.tint === false ? {} : { colors: SITUATIONS[now][2] }) };
}
