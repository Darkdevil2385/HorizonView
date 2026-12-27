import { clock } from '$lib/ha/format';
import { t } from '$lib/i18n';
import { AIR_WORDS, airLevel, current, POLLEN, POLLEN_WORDS, pollenLevel, pollenList, uvLevel, warnIcon, type AirKey, type Outside } from '$lib/outside/outside';
import type { Forecast } from './forecast.svelte';

type Attributes = Record<string, any>;
interface Value {
	key: string;
	icon: string;
	name: string;
	unit?: (a: Attributes) => string;
	/** Eine Zahl wird gerundet, ein Text bleibt stehen */
	read: (a: Attributes, today: Forecast | undefined, sun: Attributes, out: Outside | undefined) => number | string | null | undefined;
	/** Kommt nicht von Home Assistant, sondern von Wetterdiensten im Netz */
	outside?: boolean;
	/** Stufe von 0 (gut) bis 5, zeigt einen farbigen Punkt */
	level?: (out: Outside) => number | undefined;
}
const time = (value: unknown) => (value ? clock(new Date(String(value))) : undefined);
export const direction = (bearing: unknown): string | undefined =>
	bearing === undefined || bearing === null || bearing === '' ? undefined : !Number.isFinite(Number(bearing)) ? String(bearing) : t(['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][((Math.round(Number(bearing) / 45) % 8) + 8) % 8]);
const wind = (a: Attributes) => a.wind_speed_unit ?? 'km/h';

const strongest = (out: Outside | undefined) => pollenList(out)[0];
const dust = (key: AirKey, icon: string, name: string): Value => ({ key, icon, name, unit: () => ' µg/m³', outside: true, read: (_, __, ___, out) => out?.air?.[key] });

export const VALUES: Value[] = [
	{ key: 'feels', icon: 'mdi:thermometer', name: 'Gefühlt', unit: () => '°', read: (a) => a.apparent_temperature },
	{ key: 'humidity', icon: 'mdi:water-percent', name: 'Luftfeuchte', unit: () => ' %', read: (a) => a.humidity },
	{ key: 'wind', icon: 'mdi:weather-windy', name: 'Wind', unit: (a) => ` ${wind(a)}`, read: (a) => a.wind_speed },
	{ key: 'gusts', icon: 'mdi:weather-windy-variant', name: 'Böen', unit: (a) => ` ${wind(a)}`, read: (a) => a.wind_gust_speed },
	{ key: 'direction', icon: 'mdi:compass-outline', name: 'Windrichtung', read: (a) => direction(a.wind_bearing) },
	{ key: 'pressure', icon: 'mdi:gauge', name: 'Luftdruck', unit: (a) => ` ${a.pressure_unit ?? 'hPa'}`, read: (a) => a.pressure },
	{ key: 'uv', icon: 'mdi:sun-wireless-outline', name: 'UV-Index', unit: () => ' UV', read: (a) => a.uv_index },
	{ key: 'rain', icon: 'mdi:weather-rainy', name: 'Regen heute', unit: (a) => ` ${a.precipitation_unit ?? 'mm'}`, read: (_, d) => d?.precipitation },
	{ key: 'risk', icon: 'mdi:umbrella-outline', name: 'Regenrisiko', unit: () => ' %', read: (_, d) => d?.precipitation_probability },
	{ key: 'clouds', icon: 'mdi:cloud-outline', name: 'Bewölkung', unit: () => ' %', read: (a) => a.cloud_coverage },
	{ key: 'dew', icon: 'mdi:water-thermometer-outline', name: 'Taupunkt', unit: () => '°', read: (a) => a.dew_point },
	{ key: 'sight', icon: 'mdi:eye-outline', name: 'Sicht', unit: (a) => ` ${a.visibility_unit ?? 'km'}`, read: (a) => a.visibility },
	{ key: 'sunrise', icon: 'mdi:weather-sunset-up', name: 'Sonnenaufgang', read: (_, __, sun) => time(sun.next_rising) },
	{ key: 'sunset', icon: 'mdi:weather-sunset-down', name: 'Sonnenuntergang', read: (_, __, sun) => time(sun.next_setting) },
	{ key: 'warning', icon: 'mdi:alert-outline', name: 'Wetterwarnung', outside: true, read: (_, __, ___, out) => { const w = current(out?.warnings, Date.now())[0]; return w && t(w.event); } },
	{ key: 'pollen', icon: 'mdi:flower-pollen-outline', name: 'Pollen', outside: true, read: (_, __, ___, out) => { const p = strongest(out); return p && (p.level ? `${t(p.name)} ${t(POLLEN_WORDS[p.level])}` : t(POLLEN_WORDS[0])); }, level: (out) => strongest(out)?.level },
	...POLLEN.map(([key, name]): Value => { const level = (out?: Outside) => (out?.pollen?.[key] ? pollenLevel(key, out.pollen[key][0]) : undefined); return { key, icon: 'mdi:flower-pollen-outline', name, outside: true, read: (_, __, ___, out) => { const n = level(out); return n === undefined ? n : t(POLLEN_WORDS[n]); }, level }; }),
	{ key: 'aqi', icon: 'mdi:air-filter', name: 'Luftqualität', outside: true, read: (_, __, ___, out) => (out?.air?.aqi === undefined ? undefined : t(AIR_WORDS[airLevel(out.air.aqi)])), level: (out) => (out.air?.aqi === undefined ? undefined : airLevel(out.air.aqi)) },
	dust('pm25', 'mdi:molecule', 'Feinstaub PM2,5'), dust('pm10', 'mdi:molecule', 'Feinstaub PM10'), dust('ozone', 'mdi:molecule', 'Ozon'), dust('no2', 'mdi:molecule', 'Stickstoffdioxid'),
	{ key: 'uvmax', icon: 'mdi:sun-wireless-outline', name: 'UV-Index heute', unit: () => ' UV', outside: true, read: (_, __, ___, out) => out?.uv?.[0], level: (out) => (out.uv ? uvLevel(out.uv[0]) : undefined) }
];
/** Damit der Wetterdienst nur gefragt wird, wenn die Karte es zeigt */
export const isOutside = (key: string) => VALUES.some((v) => v.key === key && v.outside);
/** Ohne eigene Auswahl: wie bisher, dazu das nächste Sonnenereignis (`sun`) */
export const START = ['humidity', 'wind', 'pressure', 'uv', 'sun'];

/** Gewählte Werte in der gewählten Reihenfolge. Was der Wetterdienst nicht liefert, fehlt. */
export function readValues(keys: string[], a: Attributes, today: Forecast | undefined, sun: Attributes, night: boolean, out?: Outside) {
	return keys
		.map((key) => VALUES.find((v) => v.key === (key === 'sun' ? (night ? 'sunrise' : 'sunset') : key)))
		.filter((v) => v !== undefined)
		.map((v) => ({ key: v.key, icon: v.key === 'warning' && out ? warnIcon(current(out.warnings, Date.now())[0]?.event ?? '') : v.icon, name: v.name, value: v.read(a, today, sun, out), unit: v.unit?.(a) ?? '', level: out && v.level?.(out) }))
		.filter((v) => v.value !== undefined && v.value !== null && v.value !== '');
}
