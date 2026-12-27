import type { Config } from '$lib/types';
import { domainOf } from '$lib/ha/format';
import { devicesOf, nameOfDevice, plainKey, type Home } from '../device';
import type { Sums } from '../usage/logic';

/**
 * Einzelne Geräte und was sie verbrauchen. Ein Eintrag in den Karten „Stromverteilung“ und „Kosten je Gerät“:
 * `entity` ist ein Zähler in kWh oder, wenn es keinen gibt, die Leistung in Watt. `more` sind weitere Zähler desselben
 * Geräts, etwa Heizen und Kühlen. `power` ist die Leistung für „Jetzt“, `inside` das Gerät, hinter dem es hängt.
 */
const unitOf = (id: string, home: Home) => String(home.state(id)?.attributes.unit_of_measurement ?? '');
export const isEnergyUnit = (unit: string) => /^[kMG]?Wh$/.test(unit);
export const isPowerUnit = (unit: string) => /^[kM]?W$/.test(unit);

/** Misst das ganze Haus, die Erzeugung oder gar keinen Verbrauch */
const NOT = /solar|(^|_)pv(_|$)|photovolt|inverter|wechselrichter|batter|akku|(^|_)grid|(^|_)netz|einspeis|zuruck|zurueck|export|import|return|feed_?in|bezug|smart_?meter|stromz|stromsensor|power_?sensor|zahlerstand|consumption_total_(day|lifetime)|production|erzeug|household|haushalt|(^|_)haus(_|$)/;
/** Kein laufender Zähler oder doppelt */
const SKIP = /(^|_)(yesterday|gestern|last|letzte[rns]?|previous|max|maximum|min|minimum|peak|spitze|rating|requested|offered|limit|raw|estimate[d]?|geschatzt\w*|forecast|prognose|average|avg|durchschnitt\w*|stunde|hour(ly)?|session|sitzung|cycle|program(m)?|cost|kosten|saved|ersparnis|reactive|apparent)(_|$)/;
/** Preise, Vorhersagen und der Zähler vom Anbieter */
const PLATFORMS = new Set(['tibber', 'dsmr', 'opower', 'nordpool', 'energyzero', 'forecast_solar', 'solcast_solar', 'sml', 'discovergy', 'powerwall']);
/** Dieselbe Menge für Tag, Woche, Monat und Jahr. Das Längste gewinnt, es springt am seltensten zurück. */
const SPANS = [/(^|_)(yearly|year|jahr|jahrlich\w*)(_|$)/, /(^|_)(monthly|month|monat|monatlich\w*)(_|$)/, /(^|_)(weekly|week|woche|wochentlich\w*)(_|$)/, /(^|_)(daily|day|today|heute|tag|taglich\w*)(_|$)/];
const WHOLE = /total|gesamt|summe|summation|lifetime/;

const keyOf = (id: string, home: Home) => plainKey([id.slice(id.indexOf('.') + 1), home.entry(id)?.translation_key, home.entry(id)?.original_name].filter(Boolean).join(' '));

/** Die Zähler eines Geräts: der für alles zusammen, sonst alle, die sich ergänzen */
export function countersOf(ids: string[], home: Home): string[] {
	const fit = ids
		.filter((id) => domainOf(id) === 'sensor' && isEnergyUnit(unitOf(id, home)) && String(home.state(id)?.attributes.state_class ?? '').startsWith('total'))
		.map((id) => ({ id, key: keyOf(id, home) }))
		.filter((x) => !SKIP.test(x.key) && !NOT.test(x.key))
		.map((x) => ({ ...x, rank: SPANS.findIndex((s) => s.test(x.key)) }));
	if (!fit.length) return [];
	const best = Math.min(...fit.map((x) => x.rank));
	const same = fit.filter((x) => x.rank === best);
	const whole = same.filter((x) => WHOLE.test(x.key));
	return (whole.length ? whole.slice(0, 1) : same.slice(0, 4)).map((x) => x.id);
}
/** Die Leistung eines Geräts, die am einfachsten benannte */
export const wattsOf = (ids: string[], home: Home): string | undefined =>
	ids
		.filter((id) => domainOf(id) === 'sensor' && isPowerUnit(unitOf(id, home)))
		.map((id) => ({ id, key: keyOf(id, home) }))
		// Eine Phase allein ist nicht das ganze Gerät
		.filter((x) => !/(^|_)phase(_|$)/.test(x.key) && !SKIP.test(x.key) && !NOT.test(x.key))
		.sort((a, b) => a.id.length - b.id.length)[0]?.id;

/** `house`: Sensoren, die schon fürs ganze Haus stehen. Ihre Geräte sind keine Verbraucher. */
export function findConsumers(home: Home, prefs?: Record<string, any>, house: string[] = []): Config[] {
	const devices = devicesOf(home);
	const near = (id: string) => devices.get(home.entry(id)?.device_id ?? '') ?? [];
	// Wer das Energie-Dashboard eingerichtet hat, hat seine Geräte schon ausgesucht
	const listed = ((prefs?.device_consumption ?? prefs?.devices ?? []) as Record<string, any>[]).filter((d) => d.stat_consumption && (!d.resource || d.resource === 'electricity'));
	if (listed.length)
		return listed.map((d) => {
			const power = home.state(d.stat_rate) ? d.stat_rate : wattsOf(near(d.stat_consumption), home);
			return { entity: d.stat_consumption, ...(power && { power }), ...(d.name && { name: d.name }), ...(d.included_in_stat && { inside: d.included_in_stat }) };
		});
	const taken = new Set(house.map((id) => home.entry(id)?.device_id).filter(Boolean));
	const out: Config[] = [];
	for (const [device, ids] of devices) {
		if (taken.has(device) || NOT.test(plainKey(nameOfDevice(home.device(device))))) continue;
		// Rollos messen nur die Sekunden, die sie fahren
		if (ids.some((id) => domainOf(id) === 'cover' || PLATFORMS.has(home.entry(id)?.platform ?? ''))) continue;
		const [entity, ...more] = countersOf(ids, home);
		const power = wattsOf(ids, home);
		if (entity) out.push({ entity, ...(more.length && { more }), ...(power && { power }) });
		else if (power) out.push({ entity: power });
	}
	// Eigene Sensoren ohne Gerät, zum Beispiel aus Vorlagen
	const loose = home.ids.filter((id) => !home.entry(id)?.device_id && !house.includes(id) && !home.entry(id)?.hidden_by && !PLATFORMS.has(home.entry(id)?.platform ?? ''));
	const watts = loose.filter((id) => wattsOf([id], home));
	for (const id of loose) if (countersOf([id], home).length) out.push({ entity: id });
	for (const id of watts) if (!out.some((c) => stem(c.entity) === stem(id))) out.push({ entity: id });
	return out;
}
const stem = (id: string) => plainKey(id.slice(id.indexOf('.') + 1)).replace(/_(power|leistung|energy|energie|verbrauch|consumption|total|gesamt|heute|today)\b/g, '');

/** Alle Zähler eines Eintrags */
export const idsOf = (c: Config): string[] => [c.entity, ...((c.more ?? []) as string[])].filter(Boolean);

const ICONS: [RegExp, string][] = [
	[/wasch|wash/, 'washing-machine'], [/trockner|dryer/, 'tumble-dryer'], [/spul|spuel|dish/, 'dishwasher'], [/kuhl|kuehl|gefrier|fridge|freezer/, 'fridge-outline'], [/herd|ofen|oven|stove|kochfeld/, 'stove'], [/mikrowelle|microwave/, 'microwave'], [/kaffee|coffee/, 'coffee-maker-outline'],
	[/wallbox|e_?auto|ladestation|charger|(^|_)ev(_|$)/, 'ev-station'], [/warmepumpe|waermepumpe|heat_?pump/, 'heat-pump-outline'], [/daikin|klima|aircon|air_con|climate/, 'air-conditioner'], [/boiler|warmwasser|durchlauf|water_heater/, 'water-boiler'], [/heiz|heater|radiator/, 'radiator'],
	[/fernseh|(^|_)tv(_|$)|television/, 'television'], [/server|(^|_)nas(_|$)|proxmox/, 'server-network'], [/router|fritz|netzwerk|switch_poe|access/, 'router-wireless'], [/(^|_)pc(_|$)|computer|schreibtisch|desk/, 'desktop-tower-monitor'], [/aquarium/, 'fishbowl-outline'], [/pool|pumpe|pump/, 'pump'],
	[/licht|lampe|light|lamp/, 'lightbulb-outline'], [/drucker|printer/, 'printer'], [/sauger|vacuum/, 'robot-vacuum']
];
export const consumerIcon = (words: string) => `mdi:${ICONS.find(([test]) => test.test(plainKey(words)))?.[1] ?? 'power-socket-de'}`;

/** Eine Zeile der Statistik von Home Assistant */
export interface Stat {
	start: number;
	change?: number | null;
	mean?: number | null;
}
/** Mehr zieht kein Gerät im Haushalt. Höhere Sprünge sind Aussetzer des Zählers. */
const MOST = 50;
/** kWh eines Abschnitts. Ein Zähler liefert den Zuwachs, eine Leistung den Mittelwert in Watt. */
export function kwhOf(row: Stat, hours: number): number | undefined {
	if (typeof row.change === 'number') return row.change >= 0 && row.change <= MOST * hours ? row.change : 0;
	return typeof row.mean === 'number' ? (Math.max(0, row.mean) * hours) / 1000 : undefined;
}
export const addTo = (sums: Sums, at: number, value: number) => sums.set(at, (sums.get(at) ?? 0) + value);

/** Was eine kWh kostet, wenn ein Teil vom Dach kommt. `grid`: Anteil aus dem Netz. */
export function mixPrice(price: number | undefined, grid: number | undefined, own: string | undefined, feed = 0): number | undefined {
	if (price === undefined || !own || grid === undefined) return price;
	return price * grid + (own === 'feed' ? feed : 0) * (1 - grid);
}
/** Anteil des Verbrauchs aus dem Netz, 0 bis 1 */
export const gridShare = (day: { home?: number; gridIn?: number } | undefined) => (day?.home && day.gridIn !== undefined ? Math.min(1, Math.max(0, day.gridIn / day.home)) : undefined);

/** Was ein Gerät immer zieht, in Watt: Neun von zehn Stunden liegt es darüber */
export function baseLoad(rows: Stat[]): number | undefined {
	const list = rows.map((r) => r.mean).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
	return list.length < 24 ? undefined : list[Math.floor(list.length * 0.1)];
}

/** Farben der Geräte, auch bei Farbschwäche zu unterscheiden. Die Farbe gehört zum Gerät, nicht zu seinem Platz in der Liste. */
export const DEVICE_COLORS = ['#4a9eff', '#f0883e', '#2fbf8f', '#9a7bf0', '#e0605c', '#35b6cf', '#d3a62a', '#e2679f'];
export const colorFor = (c: Config, i: number): string => c.color || DEVICE_COLORS[i % DEVICE_COLORS.length];
/** Das Gerät, hinter dem ein anderes hängt. Nur wenn es auf der Karte steht und kein Kreis entsteht. */
export function parentOf(c: Config, all: Config[]): Config | undefined {
	const get = (x: Config) => {
		const id = [x.inside].flat().at(-1);
		return id && id !== x.entity ? all.find((o) => o.entity === id) : undefined;
	};
	const parent = get(c);
	for (let at = parent, n = 0; at; at = get(at), n++) if (at === c || n > all.length) return undefined;
	return parent;
}
