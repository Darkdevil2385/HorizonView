import { cardDef } from '$cards/index';
import { find } from '$cards/find';
import { ha } from '$lib/ha/ha.svelte';
import { domainOf } from '$lib/ha/format';
import { t } from '$lib/i18n';
import type { Card, Config, Dashboard, Look, View } from '$lib/types';
import { NOW_START } from '$cards/now/logic';
import { roomEntities } from '$cards/room/logic';
import { card, column, dashboard, row, view } from './tree';

export type PageKey = 'light' | 'climate' | 'cover' | 'camera' | 'energy' | 'home';
export interface Page {
	key: PageKey;
	name: string;
	icon: string;
	/** was darauf kommt, je Zeile die Karten */
	rows: Card[][];
	/** so viele Geräte sind es */
	count: number;
}
export interface Room {
	id: string;
	name: string;
	icon: string;
	count: number;
}

const make = (type: string, config?: Config): Card => card(type, config ?? cardDef(type)!.create?.());
const has = (domain: string, test?: RegExp) => find(domain, test).length > 0;
const chunk = <T,>(items: T[], n: number) => Array.from({ length: Math.ceil(items.length / n) }, (_, i) => items.slice(i * n, i * n + n));

/** Räume mit wenigstens einem Gerät, das man zeigen kann */
export const starterRooms = (): Room[] =>
	ha.areas.flatMap((a) => {
		const count = roomEntities(a.area_id, ha.registry).filter((e) => domainOf(e) !== 'binary_sensor').length;
		return count ? [{ id: a.area_id, name: a.name, icon: a.icon || 'mdi:sofa-outline', count }] : [];
	});

/** Leistung in Watt, sonst wäre es ein Zähler mit ähnlichem Namen */
const isPower = (id: unknown) => /^k?W$/.test(ha.get(String(id || ''))?.attributes.unit_of_measurement ?? '');

/** Seiten, für die es in Home Assistant etwas gibt */
export function starterPages(): Page[] {
	const pages: Page[] = [];
	const add = (key: PageKey, name: string, icon: string, count: number, rows: Card[][]) => rows.length && pages.push({ key, name, icon, count, rows });
	if (has('light')) add('light', t('Licht'), 'mdi:lightbulb-outline', find('light').length, [[make('lights')]]);
	add('climate', t('Klima'), 'mdi:thermostat', find('climate').length, chunk(find('climate'), 3).map((ids) => ids.map((entity) => make('climate', { entity }))));
	if (has('cover')) add('cover', t('Rollos'), 'mdi:window-shutter', find('cover').length, [[make('covers')]]);
	const cameras = find('camera').filter((c) => !/_map$/.test(c));
	const alarms = find('alarm_control_panel');
	add('camera', alarms.length ? t('Sicherheit') : t('Kameras'), alarms.length ? 'mdi:shield-home-outline' : 'mdi:cctv', cameras.length + alarms.length, [alarms.length ? [make('alarm')] : [], cameras.length ? [make('cameras')] : []].filter((r) => r.length));

	const wanted = cardDef('energy')!.create!();
	// Aus dem Energie-Dashboard stimmt alles, nur geratene Sensoren müssen erst Leistung messen
	const energy = wanted.meters ? wanted : Object.fromEntries(Object.entries(wanted).filter(([, id]) => isPower(id)));
	const price = cardDef('price')!.create!();
	const flow = energy.solar || energy.gridIn;
	add('energy', t('Energie'), 'mdi:lightning-bolt-outline', ['solar', 'gridIn', 'home', 'battery'].filter((k) => energy[k]).length * Number(Boolean(flow)) + Number(Boolean(price.entity)), [[flow && make('energy', energy), price.entity && make('price', price)].filter(Boolean) as Card[]].filter((r) => r.length));

	const machine = Object.keys(cardDef('appliance')!.create!()).length > 0;
	const lists = find('todo');
	const home = [machine && make('appliance'), has('vacuum') && make('vacuum'), lists.length && make('todo')].filter(Boolean) as Card[];
	add('home', t('Haushalt'), 'mdi:washing-machine', Number(machine) + find('vacuum').length + lists.length, home.length ? [home] : []);
	return pages;
}

export interface Choice {
	/** Räume auf der Startseite, ohne Angabe alle */
	rooms?: string[];
	/** Ohne Angabe alle, für die es etwas gibt */
	pages?: PageKey[];
	look?: Partial<Look>;
}

/** Erstes Dashboard aus dem, was in Home Assistant vorhanden ist. Seiten ohne Inhalt entstehen nicht. */
export function starterDashboard(id: string, name: string, choice: Choice = {}): Dashboard {
	const start = view(t('Start'), 'mdi:home-outline');
	// Unter den Personen ist Platz: Was gerade läuft, steht dort und verschwindet sonst von selbst
	const top = [has('weather') && [make('weather')], has('person') && [make('presence'), make('now', { view: 'list', only: NOW_START.filter((k) => k !== 'media') })], has('calendar') && [make('calendar')]].filter(Boolean) as Card[][];
	if (top.length) start.rows.push(row(top.map((c) => column(c))));
	const middle = [has('media_player') && make('media'), has('scene') && make('scenes'), has('calendar', /abfall|muell|awg|waste/) && make('waste')].filter(Boolean) as Card[];
	if (middle.length) start.rows.push(row(middle.map((c, i) => column([c], i ? 1 : 1.3))));
	const rooms = starterRooms().filter((r) => !choice.rooms || choice.rooms.includes(r.id));
	chunk(rooms, 4).forEach((group, i) => start.rows.push(row(group.map((a) => column([card('room', { area: a.id })])), i ? undefined : t('Räume'))));

	const pages = starterPages().filter((p) => !choice.pages || choice.pages.includes(p.key));
	const views: View[] = [start, ...pages.map((p) => view(p.name, p.icon, p.rows.map((cards) => row(cards.map((c) => column([c]))))))];
	// Für „Innen“ in der Kopfzeile: nur ein Gerät, das die Temperatur auch misst
	const warm = find('climate').find((c) => ha.get(c)?.attributes.current_temperature !== undefined);
	const next = { ...dashboard(id, name, views), weather: find('weather')[0], climate: warm };
	Object.assign(next.look, choice.look);
	return next;
}
