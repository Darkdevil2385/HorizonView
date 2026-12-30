import { LOOKS } from '$cards/weather/parts';
import { buildShutter, type Plan } from '../shutters';
import { buildWeek, ideas, weekId, type WeekPlan } from '../week';
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket';
import { card, column, dashboard, row, view } from '$lib/layout/tree';
import type { Dashboard } from '$lib/types';
import { buildFlow, buildScene } from '$lib/flows';
import type { Family } from '$lib/family/family';
import type { Shared } from '$lib/shared/shared';
import type { SpokenItem } from '$lib/shared/spoken';
import { buildAutomation, isoDate, type Timer } from '$lib/timers';
import { demoWords } from './demoEn';
import { startOfDay } from './format';
import type { Backend } from './ha.svelte';

/** Erfundenes Zuhause: zum Ausprobieren ohne Home Assistant und für Tests im Browser */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const iso = (offset: number) => new Date(Date.now() + offset).toISOString();
const svg = (inner: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice">${inner}</svg>`)}`;
/** Gezeichnete Kamerabilder, damit die Vorschau keine echten Aufnahmen braucht */
const DRIVE = svg('<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#6f93b8"/><stop offset="1" stop-color="#e6cfae"/></linearGradient><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7d8288"/><stop offset="1" stop-color="#5a5f66"/></linearGradient></defs><path fill="url(#s)" d="M0 0h1280v800H0z"/><path fill="#4d6b55" d="M0 330q90-90 190-40t200-20 210 10 230-30 210 30 240-10v200H0z"/><path fill="#5f8a55" d="M0 420h1280v380H0z"/><path fill="url(#p)" d="M560 430h330l330 370H300z"/><path stroke="#8f959c" stroke-width="4" fill="none" d="M520 500h435M455 600h588M385 710h760M720 430l-30 370"/><path fill="#e9e3d6" d="M540 190h390v250H540z"/><path fill="#8c4a3c" d="M510 200 735 90l225 110z"/><path fill="#b9bec6" d="M585 250h300v190H585z"/><path stroke="#969ca6" stroke-width="4" d="M585 288h300M585 326h300M585 364h300M585 402h300"/><path fill="#6b4a33" d="M1010 300h26v150h-26z"/><circle cx="1022" cy="260" r="88" fill="#3f6b46"/><circle cx="1085" cy="300" r="56" fill="#487a50"/><g transform="translate(70 0)"><ellipse cx="520" cy="672" rx="190" ry="24" fill="#33373c" opacity=".55"/><path fill="#c8d2dc" d="M345 575q8-30 40-34l54-66q12-14 34-14h108q24 0 36 16l48 64q30 6 32 38v72H345z"/><path fill="#2d3a47" d="m452 538 34-46q6-8 16-8h30v54zM546 484h32q12 0 18 9l32 45h-82z"/><circle cx="420" cy="652" r="36" fill="#22262b"/><circle cx="420" cy="652" r="16" fill="#9aa3ad"/><circle cx="626" cy="652" r="36" fill="#22262b"/><circle cx="626" cy="652" r="16" fill="#9aa3ad"/><path fill="#ffd9a0" d="M345 592h26v18h-26z"/></g>');
const YARD = svg('<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7fb2dc"/><stop offset="1" stop-color="#dcebf2"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7fae5c"/><stop offset="1" stop-color="#4f8443"/></linearGradient></defs><path fill="url(#s)" d="M0 0h1280v800H0z"/><path fill="#56805c" d="M0 310q120-100 240-50t240-30 260 30 260-30 280 60v150H0z"/><path fill="#a98058" d="M0 340h1280v90H0z"/><path stroke="#7f5d3e" stroke-width="5" d="M40 340v90M120 340v90M200 340v90M280 340v90M360 340v90M440 340v90M520 340v90M600 340v90M680 340v90M760 340v90M840 340v90M920 340v90M1000 340v90M1080 340v90M1160 340v90M1240 340v90"/><path fill="url(#g)" d="M0 425h1280v375H0z"/><path fill="#8a5a3d" d="M860 270h260v210H860z"/><path fill="#59382a" d="m830 280 160-90 160 90z"/><path fill="#dcc7a4" d="M900 340h80v140h-80z"/><path fill="#b9d9ea" d="M1020 340h64v56h-64z"/><path fill="#6b4a33" d="M250 300h36v190h-36z"/><circle cx="268" cy="240" r="110" fill="#3f7343"/><circle cx="185" cy="290" r="66" fill="#4a8250"/><circle cx="350" cy="280" r="72" fill="#356439"/><path fill="#8f6b47" d="M520 610h330v90H520z"/><path fill="#3e2e22" d="M532 616h306v26H532z"/><g fill="#4f9a4d"><circle cx="570" cy="600" r="24"/><circle cx="630" cy="592" r="28"/><circle cx="700" cy="598" r="25"/><circle cx="765" cy="592" r="27"/><circle cx="812" cy="602" r="20"/></g><g fill="#e4574c"><circle cx="622" cy="588" r="7"/><circle cx="642" cy="600" r="7"/><circle cx="756" cy="588" r="7"/><circle cx="774" cy="602" r="7"/></g><ellipse cx="1040" cy="690" rx="70" ry="14" fill="#2f5a2e" opacity=".5"/><path fill="#30363d" d="M978 684q0-44 60-46t66 46z"/><path fill="#5fe0a0" d="M1010 652h52v9h-52z"/>');
const E = (id: string, state: string | number, name: string, attributes: Record<string, unknown> = {}): HassEntity => ({
	entity_id: id,
	state: String(state),
	attributes: { friendly_name: name, ...attributes },
	last_changed: iso(-42 * 60_000),
	last_updated: iso(-60_000),
	context: { id: 'demo', user_id: null, parent_id: null }
});
const lamp = { supported_color_modes: ['color_temp', 'hs'], color_mode: 'color_temp', min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500, color_temp_kelvin: 3000 };
const W = { unit_of_measurement: 'W', device_class: 'power' };
/** Geräte der Vorschau mit Marke und Modell */
const DEVICES: [id: string, name: string, brand: string, model: string, test: RegExp][] = [
	['sam', 'Handy Sam', 'Beispiel', 'Phone', /^(?!person).*[._]sam(_akku)?$/], ['wm', 'Waschmaschine', 'Beispiel', 'Washer 8 kg', /[._]waschmaschine/], ['auto', 'Auto', 'Beispiel', 'Elektro', /[._]auto(_|$)/],
	['drucker', '3D-Drucker', 'Beispiel', 'Printer', /[._]drucker_/], ['pv', 'Wechselrichter', 'Beispiel', 'PV 10', /[._]solar_/], ['akku', 'Hausakku', 'Beispiel', 'Akku 10', /[._]akku_/]
];
const ENERGY = {
	energy_sources: [
		{ type: 'grid', stat_energy_from: 'sensor.bezug_heute', stat_energy_to: 'sensor.einspeisung_heute', number_energy_price: 0.31, power_config: { stat_rate_from: 'sensor.netz_bezug', stat_rate_to: 'sensor.netz_einspeisung' } },
		{ type: 'solar', stat_energy_from: 'sensor.solar_heute' }, { type: 'battery', stat_energy_from: 'sensor.akku_entladen', stat_energy_to: 'sensor.akku_entladen' }
	],
	device_consumption: [{ stat_consumption: 'sensor.wallbox', stat_rate: 'sensor.wallbox_leistung', name: 'Wallbox' }]
};
/** Steckdosen mit Messung: Verbrauch am Tag, Leistung gerade, Zählerstand */
const PLUGS: [key: string, name: string, perDay: number, watts: number, total: number][] = [
	['kueche_kuehlschrank', 'Kühlschrank', 0.82, 46, 512.4], ['bad_trockner', 'Trockner', 1.35, 0, 388.1], ['wohnzimmer_fernseher', 'Fernseher', 0.64, 118, 301.7],
	['flur_server', 'Server', 0.98, 41, 734.2], ['kueche_spuelmaschine', 'Spülmaschine', 0.9, 0, 266.5], ['wohnzimmer_aquarium', 'Aquarium', 0.55, 23, 190.3], ['schlafzimmer_pc', 'PC', 0.41, 2, 122.9], ['keller_waermepumpe', 'Wärmepumpe', 3.4, 640, 2210.8]
];
const KWH = { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing' };
const C = { unit_of_measurement: '°C', device_class: 'temperature' };
const clima = { hvac_modes: ['off', 'heat', 'cool', 'auto'], min_temp: 16, max_temp: 30, target_temp_step: 0.5, fan_modes: ['Auto', '1', '2', '3'], preset_modes: ['none', 'away', 'boost'], preset_mode: 'none', swing_modes: ['off', 'on', 'windnice'], swing_mode: 'off', swing_horizontal_modes: ['off', 'on'], swing_horizontal_mode: 'off' };

function prices() {
	const start = startOfDay(new Date()).getTime();
	return Array.from({ length: 48 }, (_, i) => ({
		start: new Date(start + i * HOUR).toISOString(),
		value: Number((0.27 + 0.08 * Math.sin((i - 3) / 3.1) + 0.05 * Math.sin(i / 7)).toFixed(4))
	}));
}

const LIST: HassEntity[] = [
	E('zone.home', 0, 'Zuhause', { latitude: 52.52, longitude: 13.405, radius: 100 }),
	E('person.alex', 'home', 'Alex', { latitude: 52.52, longitude: 13.405 }),
	E('person.sam', 'not_home', 'Sam', { latitude: 52.47, longitude: 13.33, source: 'device_tracker.sam' }),
	E('device_tracker.sam', 'not_home', 'Handy Sam'),
	E('sensor.sam_akku', 18, 'Handy Sam Akku', { unit_of_measurement: '%', device_class: 'battery' }),
	E('weather.zuhause', 'partlycloudy', 'Zuhause', { temperature: 7, humidity: 71, wind_speed: 14, wind_bearing: 225, apparent_temperature: 4, uv_index: 1, pressure: 1016, temperature_unit: '°C', wind_speed_unit: 'km/h', supported_features: 3 }),
	E('sun.sun', 'above_horizon', 'Sonne', { next_rising: iso(12 * HOUR), next_setting: iso(3 * HOUR) }),
	E('calendar.familie', 'off', 'Familie', { supported_features: 3 }),
	E('calendar.arbeit', 'off', 'Arbeit'),
	E('calendar.abfall', 'off', 'Abfall'),
	E('light.wohnzimmer', 'on', 'Deckenlampe', { ...lamp, brightness: 166 }),
	E('light.stehlampe', 'on', 'Stehlampe', { ...lamp, brightness: 90, color_mode: 'hs', hs_color: [28, 80] }),
	E('light.kueche', 'off', 'Küchenlicht', { ...lamp }),
	E('light.schlafzimmer', 'off', 'Nachttisch', { ...lamp }),
	E('switch.kaffeemaschine', 'on', 'Kaffeemaschine', { device_class: 'outlet' }),
	E('switch.balkon', 'off', 'Balkon-Steckdose', { device_class: 'outlet' }),
	E('sensor.balkon_leistung', 0, 'Balkon Leistung', W),
	E('sensor.wohnzimmer_temperatur', 21.8, 'Wohnzimmer Temperatur', C),
	E('sensor.wohnzimmer_feuchte', 51, 'Wohnzimmer Feuchte', { unit_of_measurement: '%', device_class: 'humidity' }),
	E('sensor.wohnzimmer_co2', 1180, 'Wohnzimmer CO₂', { unit_of_measurement: 'ppm', device_class: 'carbon_dioxide' }),
	E('sensor.wohnzimmer_feinstaub', 6, 'Wohnzimmer Feinstaub', { unit_of_measurement: 'µg/m³', device_class: 'pm25' }),
	E('sensor.schlafzimmer_feuchte', 68, 'Schlafzimmer Feuchte', { unit_of_measurement: '%', device_class: 'humidity' }),
	E('sensor.kueche_feuchte', 47, 'Küche Feuchte', { unit_of_measurement: '%', device_class: 'humidity' }),
	E('sensor.wasserzaehler', 412.6, 'Wasserzähler', { unit_of_measurement: 'm³', device_class: 'water', state_class: 'total_increasing' }),
	E('sensor.gaszaehler', 8421.3, 'Gaszähler', { unit_of_measurement: 'm³', device_class: 'gas', state_class: 'total_increasing' }),
	E('sensor.schlafzimmer_temperatur', 18.4, 'Schlafzimmer Temperatur', C),
	E('sensor.kueche_temperatur', 22.6, 'Küche Temperatur', C),
	E('sensor.aussentemperatur', 7.1, 'Außentemperatur', C),
	E('climate.wohnzimmer', 'heat', 'Wohnzimmer', { ...clima, current_temperature: 21.8, temperature: 22.5, hvac_action: 'heating', fan_mode: '2', current_humidity: 51 }),
	E('climate.schlafzimmer', 'off', 'Schlafzimmer', { ...clima, current_temperature: 18.4, temperature: 19 }),
	E('cover.wohnzimmer', 'open', 'Rollo Wohnzimmer', { current_position: 73, supported_features: 15, device_class: 'shutter' }),
	E('cover.kueche', 'closed', 'Rollo Küche', { current_position: 0, supported_features: 15, device_class: 'shutter' }),
	E('lock.haustuer', 'locked', 'Haustür'),
	E('binary_sensor.fenster_bad', 'off', 'Fenster Bad', { device_class: 'window' }),
	E('binary_sensor.fenster_wohnzimmer', 'on', 'Fenster Wohnzimmer', { device_class: 'window' }),
	E('sensor.fenster_bad_batterie', 8, 'Fenster Bad Batterie', { unit_of_measurement: '%', device_class: 'battery' }),
	E('sensor.rauchmelder_flur_batterie', 12, 'Rauchmelder Flur Batterie', { unit_of_measurement: '%', device_class: 'battery' }),
	E('cover.garage', 'open', 'Garagentor', { current_position: 100, supported_features: 11, device_class: 'garage' }),
	E('sensor.trockner_status', 'finished', 'Trockner Status'),
	E('media_player.wohnzimmer', 'playing', 'Wohnzimmer', { media_title: 'Aurora', media_artist: 'Nordlicht Ensemble', media_album_name: 'Winterhimmel', app_name: 'Spotify', volume_level: 0.34, is_volume_muted: false, media_duration: 244, media_position: 71, media_position_updated_at: iso(0), supported_features: 319423, shuffle: false, repeat: 'off', source: 'Spotify', source_list: ['Spotify', 'TV', 'Radio'] }),
	E('media_player.fernseher', 'off', 'Fernseher', { device_class: 'tv', supported_features: 24511 }),
	E('camera.einfahrt', 'idle', 'Einfahrt', { picture: DRIVE }),
	E('camera.garten', 'recording', 'Garten', { picture: YARD }),
	E('binary_sensor.einfahrt_bewegung', 'off', 'Einfahrt Bewegung', { device_class: 'motion' }),
	E('binary_sensor.einfahrt_person', 'off', 'Einfahrt Person', { device_class: 'occupancy' }),
	E('switch.adguard_schutz', 'on', 'AdGuard Schutz'),
	E('switch.adguard_filter', 'on', 'AdGuard Filterung'),
	E('switch.adguard_kinder', 'off', 'AdGuard Kindersicherung'),
	E('sensor.adguard_abfragen', 48213, 'DNS-Abfragen'),
	E('sensor.adguard_blockiert', 13981, 'Blockiert'),
	E('sensor.adguard_anteil', 29, 'Anteil blockiert', { unit_of_measurement: '%' }),
	E('sensor.adguard_tempo', 18, 'Antwortzeit', { unit_of_measurement: 'ms' }),
	E('sensor.waschmaschine_status', 'run', 'Waschmaschine Status'),
	E('sensor.waschmaschine_ende', iso(47 * 60_000), 'Waschmaschine Ende', { device_class: 'timestamp' }),
	E('select.waschmaschine_programm', 'Baumwolle', 'Programm', { options: ['Baumwolle', 'Mix', 'Kurz 15', 'Wolle'] }),
	E('switch.waschmaschine', 'on', 'Waschmaschine'),
	E('button.waschmaschine_pause', 'unknown', 'Pause'),
	E('vacuum.robbi', 'docked', 'Robbi', { battery_level: 100, fan_speed: 'standard', fan_speed_list: ['leise', 'standard', 'turbo'], selected_map: 'Karte 1', rooms: { 'Karte 1': [{ id: 1, name: 'Wohnzimmer', icon: 'mdi:sofa-outline' }, { id: 2, name: 'Bad', icon: 'mdi:toilet' }, { id: 3, name: 'Küche', icon: 'mdi:chef-hat' }] }, supported_features: 16383 }),
	E('sensor.auto_akku', 68, 'Akku', { unit_of_measurement: '%', device_class: 'battery' }),
	E('sensor.auto_reichweite', 262, 'Reichweite', { unit_of_measurement: 'km' }),
	E('sensor.auto_kilometer', 21480, 'Kilometerstand', { unit_of_measurement: 'km' }),
	E('lock.auto', 'locked', 'Auto'),
	E('device_tracker.auto', 'not_home', 'E-Auto', { latitude: 52.5, longitude: 13.38 }),
	E('binary_sensor.auto_kabel', 'on', 'Ladekabel', { device_class: 'plug' }),
	E('binary_sensor.auto_kofferraum', 'off', 'Kofferraum', { device_class: 'door' }),
	E('sensor.solar_leistung', 1860, 'Solar', W),
	E('sensor.akku_leistung', 420, 'Akku', W),
	E('sensor.akku_stand', 64, 'Akku-Stand', { unit_of_measurement: '%', device_class: 'battery' }),
	E('sensor.netz_bezug', 0, 'Netzbezug', W),
	E('sensor.netz_einspeisung', 181, 'Einspeisung', W),
	E('sensor.haus_verbrauch', 1259, 'Verbrauch', W),
	E('sensor.wallbox_leistung', 0, 'Wallbox', W),
	E('sensor.solar_heute', 12.4, 'Solar heute', KWH),
	E('sensor.verbrauch_heute', 9.7, 'Verbrauch heute', KWH),
	E('sensor.bezug_heute', 2.1, 'Bezug heute', KWH),
	E('sensor.einspeisung_heute', 4.8, 'Einspeisung heute', KWH),
	E('sensor.strompreis', 0.264, 'Strompreis', { unit_of_measurement: '€/kWh', raw_today: prices() }),
	E('alarm_control_panel.haus', 'disarmed', 'Haus', { code_format: 'number', code_arm_required: false, supported_features: 7 }),
	E('todo.einkauf', 2, 'Einkaufszettel', { supported_features: 127 }),
	E('input_button.klingel', 'unknown', 'Klingel'),
	E('select.garten_aufnahme', 'detections', 'Garten Aufnahmemodus', { options: ['always', 'detections', 'never'] }),
	E('sensor.waermepumpe', 640, 'Wärmepumpe', W),
	...PLUGS.flatMap(([key, name, , watts, total]) => [E(`sensor.${key}_energie`, total, `${name} Energie`, KWH), E(`sensor.${key}_leistung`, watts, `${name} Leistung`, { ...W, state_class: 'measurement' })]),
	E('script.kino', 'off', 'Kino'),
	E('sensor.horizon_shutters', 'Automatik an', 'Horizon Shutters', { automatik: true, close_time: '22:00', open_time: '07:00', kino_enabled: false, kino_before: '18:00', next_action: 'Schließen um 22:00', cover_schedules: { 'cover.wohnzimmer': { enabled: true, close_time: '21:30', open_time: '07:15' } } }),
	E('switch.adguard_home_pro_easylist', 'on', 'AdGuard Home Pro EasyList', { rules_count: 81204, url: 'https://listen.example/1.txt' }),
	E('switch.adguard_home_pro_oisd', 'off', 'AdGuard Home Pro OISD Big', { rules_count: 240118, url: 'https://listen.example/2.txt' }),
	E('sensor.adguard_pro_dienste', 6, 'Verfügbare Dienste', { services: [['tiktok', 'TikTok', 'Soziale Netzwerke'], ['instagram', 'Instagram', 'Soziale Netzwerke'], ['reddit', 'Reddit', 'Soziale Netzwerke'], ['steam', 'Steam', 'Spiele'], ['roblox', 'Roblox', 'Spiele'], ['temu', 'Temu', 'Einkaufen']].map(([id, name, category]) => ({ id, name, category })) }),
	E('sensor.adguard_pro_gesperrt', 2, 'Gesperrte Dienste', { blocked_ids: ['tiktok', 'temu'] }),
	E('sensor.adguard_pro_regeln', 2, 'Eigene Regeln', { rules: '||werbung.example^\n@@||shop.example^' }),
	E('sensor.adguard_pro_top', 3, 'Top blockiert', { top_blocked_domains: [{ 'telemetrie.example': 1640 }, { 'werbung.example': 980 }, { 'tracker.example': 412 }], top_clients: [{ Fernseher: 9120 }, { Tablet: 4210 }] }),
	E('camera.robbi_map', 'idle', 'Raumkarte', {
		picture: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><g stroke="#77869a" stroke-width="5"><path fill="#6c8fc9" d="M250 80H440V200H560V430H250Z"/><path fill="#bd9f3c" d="M250 430H390V610H250Z"/><path fill="#58a3b1" d="M390 430H560V720H330V640H390Z"/></g><path d="M285 120V390H315V120H345V390H375V240H405V390H435V240H465V390H495V240H525V400" fill="none" stroke="#dfe3ea" stroke-width="3"/><g font-family="sans-serif" font-size="20" font-weight="600" fill="#fff" text-anchor="middle"><circle cx="405" cy="232" r="19" fill="#4a6289"/><text x="405" y="239">1</text><rect x="308" y="268" width="194" height="44" rx="22" fill="#4a6289"/><text x="405" y="297">Wohnzimmer</text><circle cx="320" cy="462" r="19" fill="#80702b"/><text x="320" y="469">3</text><rect x="265" y="498" width="110" height="44" rx="22" fill="#80702b"/><text x="320" y="527">Bad</text><circle cx="470" cy="512" r="19" fill="#3c6f7a"/><text x="470" y="519">2</text><rect x="403" y="548" width="134" height="44" rx="22" fill="#3c6f7a"/><text x="470" y="577">Küche</text></g><circle cx="525" cy="400" r="15" fill="#fff" stroke="#8a94a5" stroke-width="3"/></svg>')}`,
		calibration_points: [{ vacuum: { x: 0, y: 0 }, map: { x: 400, y: 400 } }, { vacuum: { x: 1000, y: 0 }, map: { x: 480, y: 400 } }, { vacuum: { x: 0, y: 1000 }, map: { x: 400, y: 320 } }],
		vacuum_position: { x: 1562, y: 0, a: 90 },
		rooms: { 1: { room_id: 1, name: 'Wohnzimmer', icon: 'mdi:sofa-outline', x0: -1875, y0: -375, x1: 2000, y1: 4000, x: 62, y: 1375 }, 2: { room_id: 2, name: 'Bad', icon: 'mdi:toilet', x0: -1875, y0: -2625, x1: -125, y1: -375, x: -1000, y: -1500 }, 3: { room_id: 3, name: 'Küche', icon: 'mdi:chef-hat', x0: -875, y0: -4000, x1: 2000, y1: -375, x: 875, y: -2125 } }
	}),
	E('sensor.robbi_cleaning_progress', 42, 'Fortschritt', { unit_of_measurement: '%' }),
	E('select.robbi_cleangenius', 'off', 'CleanGenius', { options: ['off', 'routine_cleaning', 'deep_cleaning'] }),
	E('select.robbi_cleaning_mode', 'sweeping', 'Art', { options: ['sweeping', 'mopping', 'sweeping_and_mopping', 'mopping_after_sweeping'] }),
	E('select.robbi_suction_level', 'standard', 'Saugkraft', { options: ['quiet', 'standard', 'strong', 'turbo'] }),
	E('select.robbi_self_clean_frequency', 'by_area', 'Mopp waschen', { options: ['by_area', 'by_time', 'by_room'] }),
	E('number.robbi_self_clean_area', 25, 'Fläche', { min: 10, max: 35, step: 1, unit_of_measurement: 'm²' }),
	E('button.robbi_start_auto_empty', 'unknown', 'Staub absaugen'),
	...([['main_brush_left', 92, 'Hauptbürste'], ['side_brush_left', 48, 'Seitenbürste'], ['filter_left', 18, 'Filter'], ['sensor_dirty_left', 8, 'Sensoren']] as const).map(([key, value, name]) => E(`sensor.robbi_${key}`, value, name, { unit_of_measurement: '%' })),
	E('button.robbi_reset_filter', 'unknown', 'Filter zurücksetzen'),
	E('sensor.robbi_current_room', 'Küche', 'Aktueller Raum'),
	E('sensor.robbi_cleaned_area', 27, 'Gereinigte Fläche', { unit_of_measurement: 'm²' }),
	E('sensor.robbi_cleaning_time', 35, 'Dauer', { unit_of_measurement: 'min' }),
	E('sensor.robbi_cleaning_history', iso(-26 * HOUR), 'Zuletzt', { device_class: 'timestamp' }),
	E('switch.robbi_child_lock', 'off', 'Kindersicherung'),
	E('sensor.akku_temperatur', 24, 'Akku Temperatur', C),
	E('sensor.akku_kapazitaet', 9.6, 'Akku Kapazität', KWH),
	E('sensor.akku_entladen', 1880, 'Akku entladen gesamt', KWH),
	E('select.wallbox_modus', 'Solar', 'Wallbox Modus', { options: ['Eco', 'Solar', 'Full'] }),
	E('button.wallbox_start', 'unknown', 'Wallbox Start'),
	E('sensor.kosten_heute', 0.62, 'Kosten heute', { unit_of_measurement: 'EUR', state_class: 'total' }),
	E('switch.waschmaschine_kindersicherung', 'off', 'Waschmaschine Kindersicherung'),
	E('counter.kaffee', 3, 'Kaffee heute'),
	E('timer.eier', 'idle', 'Eieruhr', { duration: '0:07:00' }),
	E('timer_list.sprachgeraet', 1, 'Sprachgerät'),
	E('scene.guten_morgen', 'unknown', 'Guten Morgen'),
	E('scene.gute_nacht', 'unknown', 'Gute Nacht'),
	E('scene.entspannen', 'unknown', 'Entspannen'),
	E('media_player.kueche', 'playing', 'Küche', { media_title: 'Aurora', media_artist: 'Nordlicht Ensemble', volume_level: 0.2, is_volume_muted: false, supported_features: 1048575, group_members: ['media_player.kueche', 'media_player.bad'] }),
	E('media_player.bad', 'playing', 'Bad', { media_title: 'Aurora', media_artist: 'Nordlicht Ensemble', volume_level: 0.35, is_volume_muted: false, supported_features: 1048575, group_members: ['media_player.kueche', 'media_player.bad'] }),
	E('media_player.terrasse', 'idle', 'Terrasse', { volume_level: 0.5, is_volume_muted: false, supported_features: 1048575, group_members: ['media_player.terrasse'] }),
	E('sensor.drucker_print_status', 'running', '3D-Drucker Status'),
	E('sensor.drucker_print_progress', 64, '3D-Drucker Fortschritt', { unit_of_measurement: '%' }),
	E('sensor.drucker_remaining_time', 82, '3D-Drucker Restzeit', { unit_of_measurement: 'min', device_class: 'duration' }),
	E('sensor.drucker_task_name', 'Blumentopf.gcode', '3D-Drucker Aufgabe'),
	E('sensor.drucker_current_layer', 148, '3D-Drucker Schicht'),
	E('sensor.drucker_total_layer_count', 231, '3D-Drucker Schichten'),
	E('sensor.drucker_nozzle_temperature', 220, '3D-Drucker Düse', C),
	E('sensor.drucker_bed_temperature', 60, '3D-Drucker Druckbett', C),
	E('button.drucker_pause', 'unknown', '3D-Drucker Pause'),
	E('button.drucker_resume', 'unknown', '3D-Drucker Weiter'),
	E('button.drucker_stop', 'unknown', '3D-Drucker Abbrechen'),
	E('lawn_mower.rasenmaeher', 'mowing', 'Rasenmäher', { battery_level: 68, supported_features: 7 }),
	E('sensor.rasenmaeher_error', 'no_error', 'Rasenmäher Störung'),
	E('sensor.rasenmaeher_next', iso(15 * HOUR), 'Rasenmäher Nächster Start', { device_class: 'timestamp' }),
	E('sensor.rasenmaeher_progress', 58, 'Rasenmäher Fortschritt', { unit_of_measurement: '%' }),
	E('sensor.rasenmaeher_area', 340, 'Rasenmäher Gemähte Fläche', { unit_of_measurement: 'm²' }),
	E('sensor.rasenmaeher_blades', 138, 'Rasenmäher Messer', { unit_of_measurement: 'h', device_class: 'duration' }),
	E('number.rasenmaeher_height', 45, 'Rasenmäher Schnitthöhe', { min: 20, max: 70, step: 5, unit_of_measurement: 'mm' }),
	E('switch.rasenmaeher_schedule', 'on', 'Rasenmäher Zeitplan'),
	E('sensor.ladestation_status', 'awaiting_start', 'Ladestation Status'),
	E('binary_sensor.ladestation_kabel', 'on', 'Ladestation Kabel', { device_class: 'plug' }),
	E('sensor.ladestation_leistung', 0, 'Ladestation Leistung', W),
	E('sensor.ladestation_sitzung', 12.6, 'Ladestation Geladen', KWH),
	E('sensor.ladestation_gesamt', 1842, 'Ladestation Gesamt', KWH),
	E('number.ladestation_strom', 11, 'Ladestation Stromstärke', { min: 6, max: 16, step: 1, unit_of_measurement: 'A' }),
	E('select.ladestation_modus', 'pv', 'Ladestation Modus', { options: ['off', 'pv', 'minpv', 'now'] }),
	E('switch.ladestation_laden', 'off', 'Ladestation Laden'),
	E('sensor.heizung_vorlauf', 42.5, 'Heizung Vorlauf', C),
	E('sensor.heizung_ruecklauf', 34.1, 'Heizung Rücklauf', C),
	E('sensor.heizung_aussen', 7.1, 'Heizung Außentemperatur', C),
	E('water_heater.warmwasser', 'heat_pump', 'Warmwasser', { current_temperature: 48.5, temperature: 50, min_temp: 35, max_temp: 65, target_temp_step: 1, supported_features: 3, operation_mode: 'heat_pump', operation_list: ['off', 'eco', 'heat_pump', 'performance'] }),
	E('binary_sensor.heizung_verdichter', 'on', 'Heizung Verdichter', { device_class: 'running' }),
	E('sensor.heizung_modulation', 46, 'Heizung Leistung', { unit_of_measurement: '%' }),
	E('sensor.heizung_druck', 1.6, 'Heizung Wasserdruck', { unit_of_measurement: 'bar', device_class: 'pressure' }),
	E('sensor.heizung_cop', 4.2, 'Heizung Arbeitszahl'),
	E('sensor.heizung_verbrauch_heute', 8.3, 'Heizung Verbrauch heute', KWH),
	E('binary_sensor.heizung_stoerung', 'off', 'Heizung Störung', { device_class: 'problem' }),
	E('select.heizung_betriebsart', 'dhw_and_heating', 'Heizung Betriebsart', { options: ['standby', 'dhw', 'dhw_and_heating'] }),
	E('button.heizung_einmal', 'unknown', 'Einmal Warmwasser'),
	E('valve.beete', 'closed', 'Bewässerung Beete', { device_class: 'water', supported_features: 3 }),
	E('valve.rasen', 'open', 'Bewässerung Rasen', { device_class: 'water', supported_features: 3 }),
	E('sensor.boden_tomaten', 19, 'Tomaten Bodenfeuchte', { unit_of_measurement: '%', device_class: 'moisture' }),
	E('sensor.boden_hochbeet', 46, 'Hochbeet Bodenfeuchte', { unit_of_measurement: '%', device_class: 'moisture' }),
	E('sensor.server_cpu_use_percent', 23, 'Prozessor', { unit_of_measurement: '%' }),
	E('sensor.server_memory_use_percent', 61, 'Arbeitsspeicher', { unit_of_measurement: '%' }),
	E('sensor.server_disk_use_percent', 82, 'Festplatte', { unit_of_measurement: '%' }),
	E('sensor.internet_download', 243, 'Download', { unit_of_measurement: 'Mbit/s', device_class: 'data_rate' }),
	E('sensor.internet_upload', 41, 'Upload', { unit_of_measurement: 'Mbit/s', device_class: 'data_rate' }),
	E('binary_sensor.router_verbindung', 'on', 'Router', { device_class: 'connectivity' }),
	E('binary_sensor.nas_verbindung', 'on', 'NAS', { device_class: 'connectivity' }),
	E('binary_sensor.buerodrucker_verbindung', 'off', 'Bürodrucker', { device_class: 'connectivity' }),
	E('sensor.rauchmelder_flur_batterie', 9, 'Rauchmelder Flur Batterie', { unit_of_measurement: '%', device_class: 'battery' }),
	E('sensor.fernbedienung_batterie', 74, 'Fernbedienung Batterie', { unit_of_measurement: '%', device_class: 'battery' }),
	E('update.router', 'on', 'Router', { title: 'Router-Firmware', installed_version: '7.1', latest_version: '7.2' })
];

const AREAS = [
	['wohnzimmer', 'Wohnzimmer', 'mdi:sofa', /wohnzimmer|stehlampe|kaffee/],
	['kueche', 'Küche', 'mdi:silverware-fork-knife', /kueche/],
	['schlafzimmer', 'Schlafzimmer', 'mdi:bed', /schlafzimmer/],
	['balkon', 'Balkon', 'mdi:flower', /balkon/]
] as const;

/** Erfundene Wohnung für die Grundriss-Karte */
const PLAN = [
	{
		id: 'plan-eg',
		name: 'Erdgeschoss',
		rooms: [
			{ id: 'plan-wohnen', area: 'wohnzimmer', ground: 'wood', points: [[0, 0], [620, 0], [620, 250], [400, 250], [400, 480], [0, 480]] },
			{ id: 'plan-kueche', area: 'kueche', ground: 'tiles', points: [[620, 0], [980, 0], [980, 330], [620, 330]] },
			{ id: 'plan-flur', name: 'Flur', points: [[400, 250], [620, 250], [620, 700], [400, 700]] },
			{ id: 'plan-bad', name: 'Bad', ground: 'tiles', points: [[620, 330], [980, 330], [980, 700], [620, 700]] },
			{ id: 'plan-balkon', area: 'balkon', ground: 'stone', points: [[0, 480], [400, 480], [400, 700], [0, 700]] }
		],
		openings: [
			{ id: 'plan-f1', kind: 'window', x: 200, y: 0, a: 0, len: 200, entity: 'binary_sensor.fenster_wohnzimmer', cover: 'cover.wohnzimmer' },
			{ id: 'plan-f2', kind: 'window', x: 800, y: 0, a: 0, len: 140, cover: 'cover.kueche' },
			{ id: 'plan-f3', kind: 'window', x: 980, y: 520, a: 90, len: 100, entity: 'binary_sensor.fenster_bad' },
			{ id: 'plan-t1', kind: 'door', x: 510, y: 700, a: 0, len: 100, entity: 'lock.haustuer' },
			{ id: 'plan-t2', kind: 'door', x: 400, y: 380, a: 90, len: 90 },
			{ id: 'plan-t3', kind: 'door', x: 620, y: 560, a: 90, len: 90 },
			{ id: 'plan-d1', kind: 'gap', x: 620, y: 130, a: 90, len: 140 },
			{ id: 'plan-t4', kind: 'door', x: 200, y: 480, a: 0, len: 100 }
		],
		things: [
			{ id: 'plan-g1', entity: 'light.wohnzimmer', x: 200, y: 110 },
			{ id: 'plan-g2', entity: 'light.stehlampe', x: 70, y: 400 },
			{ id: 'plan-g3', entity: 'media_player.fernseher', x: 560, y: 60 },
			{ id: 'plan-g4', entity: 'light.kueche', x: 800, y: 80 },
			{ id: 'plan-g5', entity: 'climate.wohnzimmer', x: 330, y: 400 },
			{ id: 'plan-g6', entity: 'media_player.bad', x: 900, y: 620 },
			{ id: 'plan-g7', entity: 'vacuum.robbi', x: 510, y: 330 }
		],
		items: [
			{ id: 'plan-m1', kind: 'furniture', shape: 'rug', x: 170, y: 205, w: 250, h: 150 },
			{ id: 'plan-m2', kind: 'furniture', shape: 'sofa', x: 55, y: 205, w: 220, h: 90, a: 270 },
			{ id: 'plan-m3', kind: 'furniture', shape: 'coffee', x: 165, y: 205, w: 100, h: 55, a: 90 },
			{ id: 'plan-m4', kind: 'furniture', shape: 'tv', x: 510, y: 32, w: 170, h: 40, entity: 'media_player.fernseher', onColor: '#6aa8ff' },
			{ id: 'plan-m5', kind: 'furniture', shape: 'table', x: 200, y: 390, w: 170, h: 130 },
			{ id: 'plan-m6', kind: 'furniture', shape: 'plant', x: 365, y: 445, w: 50, h: 50 },
			{ id: 'plan-m7', kind: 'furniture', shape: 'counter', x: 800, y: 40, w: 330, h: 62 },
			{ id: 'plan-m8', kind: 'furniture', shape: 'round', x: 890, y: 235, w: 130, h: 130 },
			{ id: 'plan-m9', kind: 'furniture', shape: 'bath', x: 890, y: 380, w: 165, h: 75 },
			{ id: 'plan-m10', kind: 'furniture', shape: 'toilet', x: 660, y: 366, w: 40, h: 60 },
			{ id: 'plan-m11', kind: 'furniture', shape: 'washer', x: 940, y: 660, w: 60, h: 60, a: 180, entity: 'switch.waschmaschine', onColor: '#3fbf86' },
			{ id: 'plan-m12', kind: 'furniture', shape: 'lounger', x: 90, y: 600, w: 70, h: 170 },
			{ id: 'plan-m13', kind: 'furniture', shape: 'plant', x: 350, y: 650, w: 60, h: 60 }
		]
	},
	{
		id: 'plan-og',
		name: 'Obergeschoss',
		rooms: [
			{ id: 'plan-schlafen', area: 'schlafzimmer', ground: 'wood', points: [[0, 0], [520, 0], [520, 420], [0, 420]] },
			{ id: 'plan-buero', name: 'Büro', points: [[520, 0], [900, 0], [900, 420], [520, 420]] }
		],
		openings: [{ id: 'plan-f4', kind: 'window', x: 260, y: 0, a: 0, len: 160 }, { id: 'plan-t5', kind: 'door', x: 520, y: 340, a: 90, len: 90 }],
		things: [{ id: 'plan-g8', entity: 'light.schlafzimmer', x: 260, y: 90 }, { id: 'plan-g9', entity: 'climate.schlafzimmer', x: 420, y: 340 }]
	},
	{
		id: 'plan-garten',
		name: 'Garten',
		rooms: [],
		openings: [],
		things: [
			{ id: 'plan-h1', entity: 'light.stehlampe', x: 300, y: 290, reach: 330 },
			{ id: 'plan-h2', entity: 'lawn_mower.rasenmaeher', x: 620, y: 560 }
		],
		items: [
			{ id: 'plan-n1', kind: 'area', x: 600, y: 420, w: 1200, h: 840, r: 24, color: '#4f9a57', fade: 45, line: false },
			{ id: 'plan-n2', kind: 'area', x: 300, y: 250, w: 520, h: 380, r: 10, color: '#a7a29a', fade: 70, line: false },
			{ id: 'plan-n3', kind: 'furniture', shape: 'parasol', x: 170, y: 200, w: 220, h: 220 },
			{ id: 'plan-n4', kind: 'furniture', shape: 'table', x: 410, y: 180, w: 180, h: 140 },
			{ id: 'plan-n5', kind: 'furniture', shape: 'grill', x: 500, y: 385, w: 65, h: 65 },
			{ id: 'plan-n6', kind: 'furniture', shape: 'pool', x: 880, y: 250, w: 480, h: 280 },
			{ id: 'plan-n7', kind: 'furniture', shape: 'tree', x: 150, y: 640, w: 260, h: 260 },
			{ id: 'plan-n8', kind: 'furniture', shape: 'tree', x: 1060, y: 690, w: 230, h: 230 },
			{ id: 'plan-n9', kind: 'furniture', shape: 'bush', x: 400, y: 770, w: 110, h: 100 },
			{ id: 'plan-n10', kind: 'furniture', shape: 'lounger', x: 690, y: 460, w: 70, h: 180, a: 75 },
			{ id: 'plan-n11', kind: 'text', x: 620, y: 700, w: 0, h: 34, text: 'Draußen', entity: 'sensor.aussentemperatur', back: true }
		]
	}
];

/** Zähler, die im Winter anders laufen als im Sommer: Menge am Tag und Anteil der Jahreszeit */
const PER_DAY: Record<string, [amount: number, season: number]> = { ...Object.fromEntries(PLUGS.map(([key, , amount], i) => [`sensor.${key}_energie`, [amount, 0.05 * (i % 3)] as [number, number]])), 'sensor.wasserzaehler': [0.34, -0.12], 'sensor.gaszaehler': [4.6, 0.92] };
function metered(id: string, start: number, end: number, wide: number) {
	const [amount, season] = PER_DAY[id];
	// Seit gut zwei Jahren aufgezeichnet
	const first = Math.max(0, Math.ceil((new Date(new Date().getFullYear() - 2, 2, 1).getTime() - start) / wide));
	return Array.from({ length: Math.max(0, Math.ceil((end - start) / wide) - first) }, (_, k) => {
		const at = start + (first + k) * wide;
		const d = new Date(at + 1000);
		const day = Math.floor(at / DAY);
		const hour = wide === DAY ? 1 : Math.max(0.05, 1 + Math.sin(((d.getHours() - 9) / 24) * Math.PI * 4) * 0.9);
		const change = Math.max(0, amount * (1 + season * Math.cos(((d.getMonth() + d.getDate() / 31) / 12) * 2 * Math.PI)) * (1 + Math.sin(day * 1.7) * 0.18 + Math.sin(day / 3.1) * 0.12) * (1 + (d.getFullYear() - 2025) * -0.04) * hour * (wide / DAY));
		return { start: at, end: at + wide, change };
	});
}

/** Verlauf passend zum aktuellen Wert, bei jedem Aufruf gleich */
function history(id: string, text: string, start: number, end: number) {
	const state = Number(text) || 0;
	if (id === 'sensor.waschmaschine_status') return ['ready', 'run', 'pause', 'finished', 'run'].map((s, i) => ({ s, lu: (start + ((end - start) * i) / 5) / 1000 }));
	const seed = [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
	if (text && !Number.isFinite(Number(text))) {
		const other = { on: 'off', off: 'on', locked: 'unlocked', unlocked: 'locked', home: 'not_home', not_home: 'home', docked: 'cleaning', open: 'closed', closed: 'open' }[text] ?? text;
		// Rückwärts vom jetzigen Zustand: ruhige Zeiten lang, die anderen kurz
		const list = [];
		for (let [time, i] = [end, 0]; time > start; i++) {
			const span = HOUR * (i % 2 ? 0.4 + ((seed * (i + 3)) % 11) / 6 : 2 + ((seed * (i + 5)) % 13) / 2.5);
			time -= span;
			list.unshift({ s: i % 2 ? other : text, lu: Math.max(start, time) / 1000 });
		}
		return list;
	}
	return Array.from({ length: 60 }, (_, i) => {
		const wave = Math.sin((i + seed) / 4) * 0.25 + Math.sin((i + seed) / 1.7) * 0.12;
		return { s: String(i === 59 ? state : Math.max(0, state * (1 + wave)).toFixed(1)), lu: (start + ((end - start) * i) / 59) / 1000 };
	});
}

/** Adresse aus dem Bereich, der nur für Beispiele da ist */
const INTRUDER = '7.113.0.203.bc.googleusercontent.com (203.0.113.7)';
const ago = (minutes: number) => Date.now() / 1000 - minutes * 60;
const LOG = [
	{ name: 'homeassistant.components.websocket_api.http.connection', message: ['Client unable to keep up with pending messages. Reached 4096 pending messages.'], level: 'ERROR', source: ['components/websocket_api/http.py', 331], timestamp: ago(12), first_occurred: ago(12), exception: '', count: 1 },
	{ name: 'caldav', message: ['Ical data was modified to avoid compatibility issues'], level: 'WARNING', source: ['components/caldav/coordinator.py', 98], timestamp: ago(31), first_occurred: ago(400), exception: '', count: 6 },
	{ name: 'homeassistant.components.http.ban', message: [`Login attempt or request with invalid authentication from ${INTRUDER}. Requested URL: '/api/config'. (Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36 Edg/155.0.0.0)`], level: 'WARNING', source: ['components/http/ban.py', 146], timestamp: ago(52), first_occurred: ago(52), exception: '', count: 1 },
	{ name: 'homeassistant.components.met.coordinator', message: ['Error fetching met data: Timeout'], level: 'ERROR', source: ['helpers/update_coordinator.py', 412], timestamp: ago(140), first_occurred: ago(900), exception: 'Traceback (most recent call last):\n  File "coordinator.py", line 388, in _async_refresh\nTimeoutError', count: 3 }
];

export class DemoBackend implements Backend {
	private states: HassEntities;
	private publish: (states: HassEntities) => void;

	constructor(publish: (states: HassEntities) => void) {
		this.publish = publish;
		this.states = Object.fromEntries(demoWords(LIST).map((e) => [e.entity_id, e]));
		this.saveTimer({ entity_id: 'switch.balkon', mode: 'repeat', on: '17:00', off: '23:00' }, demoWords('Balkon'));
		const warm = ideas('climate')[0].blocks.map((b) => (b.day === 6 ? { ...b, level: 22.5 } : b.from < 480 ? { ...b, level: 19.5 } : b));
		this.saveWeek({ entity_id: 'climate.wohnzimmer', blocks: warm, rest: 17 }, demoWords('Wohnzimmer'), weekId('climate.wohnzimmer'));
		this.saveWeek({ entity_id: 'light.stehlampe', blocks: ideas('light')[0].blocks.map((b) => ({ ...b, level: 40 })) }, demoWords('Stehlampe'), weekId('light.stehlampe'));
		setInterval(() => {
			const jitter = (id: string, by: number) =>
				this.set(id, { state: String(Math.max(0, Math.round(Number(this.states[id].state) + (Math.random() - 0.5) * by))) });
			jitter('sensor.solar_leistung', 90);
			jitter('sensor.haus_verbrauch', 60);
		}, 5000);
	}

	private set(id: string, next: { state?: string; attributes?: Record<string, unknown> }) {
		const old = this.states[id];
		if (!old) return;
		this.states = {
			...this.states,
			[id]: { ...old, state: next.state ?? old.state, attributes: { ...old.attributes, ...next.attributes }, last_changed: iso(0) }
		};
		this.publish(this.states);
	}

	private service(domain: string, name: string, data: Record<string, any>) {
		const ids: string[] = [data.entity_id ?? []].flat();
		const show = (entities: Record<string, any> = {}) => Object.entries(entities).forEach(([id, { state, ...attributes }]) => this.set(id, { state, attributes: attributes.hs_color ? { ...attributes, color_mode: 'hs' } : attributes }));
		if (name === 'apply') show(data.entities);
		if (domain === 'persistent_notification' && name === 'dismiss') for (const tell of this.noticeListeners) tell({ type: 'removed', notifications: { [data.notification_id]: {} } });
		if (domain === 'scene') for (const id of ids) show(this.saved.get(String(this.states[id]?.attributes.id))?.entities);
		if (domain === 'adguard' && data.url) for (const e of Object.values(this.states)) if (e.attributes.url === data.url) this.set(e.entity_id, { state: name === 'enable_url' ? 'on' : 'off' });
		if (name === 'set_blocked_services') this.set('sensor.adguard_pro_gesperrt', { state: String(data.ids.length), attributes: { blocked_ids: data.ids } });
		if (name === 'set_custom_rules') this.set('sensor.adguard_pro_regeln', { attributes: { rules: data.rules } });
		if (ids.includes('switch.ladestation_laden')) {
			this.set('sensor.ladestation_status', { state: name === 'turn_on' ? 'charging' : 'awaiting_start' });
			this.set('sensor.ladestation_leistung', { state: name === 'turn_on' ? '7400' : '0' });
		}
		for (const id of ids) {
			const old = this.states[id];
			if (!old) continue;
			const kind = id.split('.')[0];
			if (domain === 'input_button') this.set(id, { state: iso(0) });
			else if (domain === 'alarm_control_panel') {
				if (name === 'alarm_disarm' && data.code !== '1234') throw new Error(demoWords('Falscher Code (in der Vorschau: 1234)'));
				this.set(id, { state: name === 'alarm_disarm' ? 'disarmed' : name.replace('alarm_arm', 'armed') });
			} else if (domain === 'todo') this.todo(name, data);
			else if (domain === 'timer_list') this.speak(name, data);
			else if (name === 'toggle' || name === 'turn_on' || name === 'turn_off') {
				if (kind === 'cover') this.set(id, old.state === 'open' ? { state: 'closed', attributes: { current_position: 0 } } : { state: 'open', attributes: { current_position: 100 } });
				else if (kind === 'scene') this.set(id, { state: iso(0) });
				else if (kind === 'script') this.set(id, { attributes: { last_triggered: iso(0) } });
				else {
					const off = kind === 'climate' ? old.state !== 'off' : ['on', 'playing', 'paused', 'idle'].includes(old.state);
					const on = name === 'turn_on' || (name === 'toggle' && !off);
					const attributes: Record<string, unknown> = {};
					if (kind === 'light' && on) {
						attributes.brightness = data.brightness_pct !== undefined ? Math.round(data.brightness_pct * 2.55) : (old.attributes.brightness ?? 180);
						if (data.color_temp_kelvin) Object.assign(attributes, { color_temp_kelvin: data.color_temp_kelvin, color_mode: 'color_temp' });
						if (data.hs_color) Object.assign(attributes, { hs_color: data.hs_color, color_mode: 'hs' });
					}
					this.set(id, { state: kind === 'climate' ? (on ? 'heat' : 'off') : kind === 'media_player' ? (on ? 'idle' : 'off') : on ? 'on' : 'off', attributes });
				}
			} else if (name === 'set_temperature') this.set(id, { attributes: { temperature: data.temperature } });
			else if (name === 'set_hvac_mode') this.set(id, { state: data.hvac_mode, attributes: { hvac_action: data.hvac_mode === 'off' ? 'off' : 'heating' } });
			else if (name === 'set_operation_mode') this.set(id, { state: data.operation_mode, attributes: { operation_mode: data.operation_mode } });
			else if (kind === 'climate') this.set(id, { attributes: { [name.slice(4)]: data[name.slice(4)] } });
			else if (name === 'set_cover_position') this.set(id, { state: data.position ? 'open' : 'closed', attributes: { current_position: data.position } });
			else if (name === 'set_schedule') this.set('sensor.horizon_shutters', { attributes: data });
			else if (name === 'open_cover') this.set(id, { state: 'open', attributes: { current_position: 100 } });
			else if (name === 'close_cover') this.set(id, { state: 'closed', attributes: { current_position: 0 } });
			else if (name === 'lock' || name === 'unlock') this.set(id, { state: `${name}ed` });
			else if (name === 'media_play_pause') this.set(id, { state: old.state === 'playing' ? 'paused' : 'playing' });
			else if (name === 'media_pause') this.set(id, { state: 'paused' });
			else if (name === 'join' || name === 'unjoin') {
				const old = this.states[id].attributes.group_members ?? [id];
				const next: string[] = name === 'join' ? [...new Set([...old, ...data.group_members])] : old.filter((x: string) => x !== id);
				for (const x of next) this.set(x, { attributes: { group_members: next }, ...(name === 'join' ? { state: this.states[id].state } : {}) });
				if (name === 'unjoin') this.set(id, { state: 'idle', attributes: { group_members: [id] } });
			} else if (name === 'open_valve' || name === 'close_valve') this.set(id, { state: name === 'open_valve' ? 'open' : 'closed' });
			else if (kind === 'lawn_mower') this.set(id, { state: name === 'start_mowing' ? 'mowing' : name === 'pause' ? 'paused' : 'docked' });
			else if (name === 'media_seek') this.set(id, { attributes: { media_position: data.seek_position, media_position_updated_at: iso(0) } });
			else if (name === 'shuffle_set' || name === 'repeat_set') this.set(id, { attributes: data });
			else if (name === 'volume_set') this.set(id, { attributes: { volume_level: data.volume_level } });
			else if (name === 'volume_mute') this.set(id, { attributes: { is_volume_muted: data.is_volume_muted } });
			else if (name === 'select_source') this.set(id, { attributes: { source: data.source } });
			else if (name === 'set_value') this.set(id, { state: String(data.value) });
			else if (name === 'select_option') this.set(id, { state: data.option });
			else if (kind === 'vacuum') this.set(id, name === 'set_fan_speed' ? { attributes: { fan_speed: data.fan_speed } } : { state: name === 'start' || name === 'vacuum_clean_segment' ? 'cleaning' : name === 'pause' ? 'paused' : 'docked' });
		}
	}

	private items = demoWords([['Milch', 'needs_action'], ['Brot', 'needs_action'], ['Kaffee', 'completed']]).map(([summary, status], i): Record<string, any> => ({ uid: String(i), summary, status, ...(i === 1 ? { due: isoDate(new Date()), description: demoWords('Vollkorn') } : {}) }));
	private todoListeners = new Set<(data: any) => void>();
	private todo(name: string, data: Record<string, any>) {
		if (name === 'add_item') this.items = [...this.items, { uid: String(Date.now()), summary: data.item, status: 'needs_action' }];
		else if (name === 'update_item') this.items = this.items.map((i) => (i.uid === data.item ? { ...i, status: data.status ?? i.status, summary: data.rename ?? i.summary, due: data.due_date === undefined ? i.due : data.due_date, description: data.description === undefined ? i.description : data.description } : i));
		else if (name === 'remove_item') this.items = this.items.filter((i) => i.uid !== data.item);
		else this.items = this.items.filter((i) => i.status !== 'completed');
		for (const tell of this.todoListeners) tell({ items: this.items });
	}

	/** Einem Sprachgerät angesagt */
	private spoken: SpokenItem[] = [{ timer_id: 'k', name: demoWords('Kartoffeln'), status: 'active', total_duration: 1500, created_duration: 1500, paused_remaining: null, finishes_at: iso(14.6 * 60_000), ended_at: null }];
	private spokenListeners = new Set<(data: any) => void>();
	private noticeListeners = new Set<(data: any) => void>();
	private speak(name: string, data: Record<string, any>) {
		const now = Date.now();
		const seconds = Number(data.duration?.seconds ?? 0);
		const left = (x: SpokenItem) => (x.finishes_at ? (Date.parse(x.finishes_at) - now) / 1000 : (x.paused_remaining ?? 0));
		const ends = (s: number) => new Date(now + s * 1000).toISOString();
		if (name === 'create_timer') this.spoken = [...this.spoken, { timer_id: String(now), name: data.name ?? null, status: 'active', total_duration: seconds, created_duration: seconds, paused_remaining: null, finishes_at: ends(seconds), ended_at: null }];
		else if (name === 'remove_timer' || name === 'cancel_timer') this.spoken = this.spoken.filter((x) => x.timer_id !== data.timer_id);
		else this.spoken = this.spoken.map((x) => {
			if (x.timer_id !== data.timer_id) return x;
			if (name === 'pause_timer') return { ...x, status: 'paused', paused_remaining: left(x), finishes_at: null };
			if (name === 'unpause_timer') return { ...x, status: 'active', paused_remaining: null, finishes_at: ends(left(x)) };
			const next = left(x) + seconds;
			return { ...x, total_duration: Math.max(x.total_duration, next), ...(x.status === 'paused' ? { paused_remaining: next } : { finishes_at: ends(next) }) };
		});
		this.set('timer_list.sprachgeraet', { state: String(this.spoken.filter((x) => x.status === 'active').length) });
		for (const tell of this.spokenListeners) tell({ type: 'timers', timers: this.spoken });
	}

	/** Antwortet auf ein paar Sätze, damit man das Gespräch ausprobieren kann */
	private converse(message: Record<string, any>, tell: (event: { type: string; data?: any }) => void) {
		const timers: ReturnType<typeof setTimeout>[] = [];
		const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
		const spoken = message.start_stage === 'stt';
		const asked = spoken ? demoWords('Mach das Licht im Wohnzimmer an') : String(message.input.text);
		const [wetter, licht] = [this.states['weather.zuhause'], this.states['light.wohnzimmer']];
		const lamps = Object.values(this.states).filter((e) => e.entity_id.startsWith('light.') && e.state === 'on' && !e.attributes.entity_id).map((e) => e.attributes.friendly_name);
		const answer = () => {
			if (/wetter|weather/i.test(asked)) return `${demoWords('Draußen sind es gerade')} ${wetter?.attributes.temperature} °C. ${demoWords('Heute bleibt es freundlich, am Abend kann es etwas regnen.')}`;
			if (/welche|which|what light/i.test(asked)) return lamps.length ? `${demoWords('Gerade leuchten:')} ${lamps.join(', ')}.` : demoWords('Es ist kein Licht an.');
			if (licht && /licht|light/i.test(asked)) {
				const on = !/ aus\b| off\b/i.test(asked);
				this.service('light', on ? 'turn_on' : 'turn_off', { entity_id: 'light.wohnzimmer' });
				return on ? demoWords('Das Licht im Wohnzimmer ist an.') : demoWords('Das Licht im Wohnzimmer ist aus.');
			}
			return demoWords('Hier in der Vorschau kenne ich nur ein paar Sätze. Mit deinem Home Assistant schalte ich Geräte, stelle Timer und beantworte Fragen.');
		};
		const start = spoken ? 2600 : 0;
		if (spoken) later(start, () => tell({ type: 'stt-end', data: { stt_output: { text: asked } } }));
		later(start + 1100, () => {
			tell({ type: 'intent-end', data: { intent_output: { conversation_id: 'demo', response: { response_type: 'action_done', speech: { plain: { speech: answer() } } } } } });
			tell({ type: 'run-end' });
		});
		return () => timers.forEach(clearTimeout);
	}

	/** Eigene Szenen und Abläufe */
	private saved = new Map<string, any>();
	private store(m: Record<string, any>) {
		const id: string = m.id ?? `horizon_${m.what === 'scenes' ? 'scene' : 'flow'}_${Date.now()}`;
		const entity = `${m.what === 'scenes' ? 'scene' : 'automation'}.${id}`;
		const { [entity]: _, ...rest } = this.states;
		if (m.scene) this.saved.set(id, buildScene(m.scene));
		if (m.flow) this.timers.set(entity, buildFlow(m.flow));
		this.states = m.scene || m.flow ? { ...rest, [entity]: { ...E(entity, m.scene ? 'unknown' : 'on', (m.scene ?? m.flow).name, { id, ...(m.scene?.icon ? { icon: m.scene.icon } : {}) }), last_updated: iso(0) } } : rest;
		this.publish(this.states);
	}
	private mine = new Map<string, unknown>();

	/** Zeitplan als Automation ablegen oder löschen */
	private timers = new Map<string, unknown>();
	private saveTimer(timer: Timer | undefined, name: string, id = `horizon_timer_${Date.now()}`) {
		const entity = `automation.${id}`;
		if (timer) {
			this.timers.set(entity, buildAutomation(timer, name));
			this.states = { ...this.states, [entity]: { ...E(entity, 'on', demoWords(`Zeitplan ${name}`), { id }), last_updated: iso(0) } };
		} else {
			const { [entity]: _, ...rest } = this.states;
			this.states = rest;
		}
		this.publish(this.states);
	}

	private saveShutter(plan: Plan | undefined, name: string, id: string) {
		const entity = `automation.${id}`;
		const { [entity]: _, ...rest } = this.states;
		if (plan) this.timers.set(entity, buildShutter(plan, name));
		this.states = plan ? { ...rest, [entity]: { ...E(entity, 'on', demoWords(`Rollo-Zeiten ${name}`), { id }), last_updated: iso(0) } } : rest;
		this.publish(this.states);
	}

	private saveWeek(plan: WeekPlan | undefined, name: string, id: string) {
		const entity = `automation.${id}`;
		const { [entity]: _, ...rest } = this.states;
		if (plan) this.timers.set(entity, buildWeek(plan, name));
		this.states = plan ? { ...rest, [entity]: { ...E(entity, 'on', demoWords(`Wochenplan ${name}`), { id }), last_updated: iso(0) } } : rest;
		this.publish(this.states);
	}

	private events() {
		const at = (day: number, hour: number) => {
			const d = startOfDay(new Date(), day);
			d.setHours(hour);
			return d.toISOString();
		};
		const date = (day: number) => startOfDay(new Date(), day).toLocaleDateString('sv');
		return {
			'calendar.familie': { events: [{ start: at(0, 18), end: at(0, 20), summary: 'Kochen mit Freunden', location: 'Zuhause' }, { start: at(2, 15), end: at(2, 16), summary: 'Zahnarzt' }, { start: date(4), end: date(6), summary: 'Oma zu Besuch' }] },
			'calendar.arbeit': { events: [{ start: at(1, 10), end: at(1, 11), summary: 'Teamrunde' }] },
			'calendar.abfall': { events: [{ start: date(1), end: date(2), summary: 'Papier' }, { start: date(3), end: date(4), summary: 'Restmüll' }, { start: date(8), end: date(9), summary: 'Gelber Sack' }] }
		};
	}

	async send<T>(message: Record<string, any>): Promise<T> {
		const answer = (): unknown => {
			switch (message.type) {
				case 'call_service':
					if (message.service === 'get_events')
						return { response: Object.fromEntries(Object.entries(demoWords(this.events())).filter(([id]) => [message.target?.entity_id].flat().includes(id))) };
					this.service(message.domain, message.service, { ...message.service_data, ...message.target });
					return {};
				case 'config/area_registry/list':
					return demoWords(AREAS.map((a) => [...a])).map(([area_id, name, icon]) => ({ area_id, name, icon }));
				case 'config/auth/list':
					return demoWords([['1', 'Alex', true], ['2', 'Sam', false], ['3', 'Wandtablet', false]]).map(([id, name, admin]) => ({ id, name, is_active: true, system_generated: false, is_owner: admin, group_ids: [admin ? 'system-admin' : 'system-users'] }));
				case 'config/device_registry/list':
					return demoWords(DEVICES.map(([id, name, manufacturer, model]) => ({ id, name, manufacturer, model })));
				case 'energy/get_prefs':
					return ENERGY;
				case 'config/entity_registry/list':
					return LIST.map(({ entity_id }) => ({ entity_id, device_id: DEVICES.find((d) => d[4].test(entity_id))?.[0] ?? null, area_id: AREAS.find((a) => a[3].test(entity_id))?.[0] ?? null }));
				case 'history/history_during_period':
					return Object.fromEntries(
						(message.entity_ids as string[]).map((id) => [
							id,
							history(id, String(this.states[id]?.state ?? ''), Date.parse(message.start_time), Date.parse(message.end_time ?? iso(0)))
						])
					);
				case 'recorder/statistics_during_period': {
					const wide = message.period === 'day' ? DAY : message.period === '5minute' ? HOUR / 12 : HOUR;
					const from = Date.parse(message.start_time);
					return Object.fromEntries(
						(message.statistic_ids as string[]).map((id) => {
							if (id in PER_DAY) return [id, metered(id, from, Math.min(Date.now(), Date.parse(message.end_time ?? iso(0))), wide)];
							const now = Number(this.states[id]?.state) || 0;
							const meter = String(this.states[id]?.attributes.state_class ?? '').startsWith('total');
							return [id, Array.from({ length: Math.floor((Date.now() - from) / wide) }, (_, i) => {
								const mean = Math.max(0, now * (1 + Math.sin(i / 5) * 0.2 + Math.sin(i / 1.9) * 0.1));
								return { start: from + i * wide, end: from + (i + 1) * wide, mean: meter ? null : mean, min: meter ? null : mean * 0.8, max: meter ? null : mean * 1.2, state: meter ? (now * (1 + Math.sin(from / DAY + i * wide / DAY) * 0.25) * (new Date(from + i * wide).getHours() + 1)) / 24 : now, change: meter ? (mean * wide) / DAY : null };
							})];
						})
					);
				}
				case 'logbook/get_events':
					return (message.entity_ids as string[]).flatMap((id, i) => [0, 1, 2].map((n) => ({ when: Date.now() / 1000 - (n * 3 + i) * 2700 - 900, entity_id: id, state: (n % 2 === 0) === (id.split('.')[0] === 'lock') ? (id.startsWith('lock') ? 'locked' : 'on') : id.startsWith('lock') ? 'unlocked' : 'off', ...(n === 1 ? { context_entity_id: 'automation.nachtruhe', context_entity_id_name: demoWords('Nachtruhe') } : {}) })));
				case 'automation/config':
					return { config: this.timers.get(message.entity_id) };
				case 'demo/shutter':
					return this.saveShutter(message.plan, message.name, message.id);
				case 'demo/week':
					return this.saveWeek(message.plan, message.name, message.id);
				case 'demo/save':
					return this.store(message);
				case 'demo/scene':
					return this.saved.get(message.id);
				case 'assist_pipeline/pipeline/list':
					return { preferred_pipeline: 'a', pipelines: [{ id: 'a', name: demoWords('Luna'), stt_engine: 'stt.demo', tts_engine: null }] };
				case 'system_log/list':
					return LOG;
				case 'get_services':
					return { notify: { mobile_app_handy_alex: {}, mobile_app_handy_sam: {} } };
				case 'frontend/get_user_data':
					return { value: this.mine.get(message.key) ?? null };
				case 'frontend/set_user_data':
					return void this.mine.set(message.key, message.value);
				case 'demo/timer':
					return this.saveTimer(message.timer, message.name, message.id);
				default:
					throw new Error(`${demoWords('Im Demo-Modus nicht verfügbar')}: ${message.type}`);
			}
		};
		return answer() as T;
	}

	async subscribe<T>(message: Record<string, any>, onData: (data: T) => void) {
		if (message.type === 'weather/subscribe_forecast') {
			const hourly = message.forecast_type === 'hourly';
			const kinds = ['partlycloudy', 'rainy', 'cloudy', 'sunny', 'snowy', 'partlycloudy', 'sunny'];
			onData({
				type: message.forecast_type,
				forecast: Array.from({ length: hourly ? 24 : 7 }, (_, i) => ({
					datetime: hourly ? iso(i * HOUR) : startOfDay(new Date(), i).toISOString(),
					condition: kinds[i % 7],
					temperature: hourly ? 7 - Math.round(i / 4) : 8 - (i % 4),
					templow: 1 - (i % 3),
					precipitation_probability: [10, 80, 30, 0, 60, 10, 0][i % 7]
				}))
			} as T);
		} else if (message.type === 'todo/item/subscribe') {
			const tell = onData as (data: any) => void;
			this.todoListeners.add(tell);
			tell({ items: this.items });
			return () => void this.todoListeners.delete(tell);
		} else if (message.type === 'timer_list/item/subscribe') {
			const tell = onData as (data: any) => void;
			this.spokenListeners.add(tell);
			tell({ type: 'timers', timers: this.spoken });
			return () => void this.spokenListeners.delete(tell);
		} else if (message.type === 'persistent_notification/subscribe') {
			this.noticeListeners.add(onData as (data: any) => void);
			onData({ type: 'current', notifications: { 'http-login': { notification_id: 'http-login', title: 'Login attempt failed', message: `Login attempt or request with invalid authentication from ${INTRUDER}. See the log for details.`, created_at: iso(-52 * 60_000) } } } as T);
			return () => void this.noticeListeners.delete(onData as (data: any) => void);
		} else if (message.type === 'assist_pipeline/run') return this.converse(message, onData as (data: any) => void);
		else if (message.type === 'render_template') onData({ result: String(message.template).replace(/\{\{.*?\}\}/g, '42') } as T);
		return () => {};
	}
}

/** Timer und Zettel der Vorschau */
export function demoShared(now: number): Shared {
	return demoWords({
		timers: [
			{ id: 'a', name: 'Nudeln', icon: 'mdi:pasta', total: 10 * 60_000, end: now + 6.4 * 60_000 },
			{ id: 'b', name: 'Kuchen', icon: 'mdi:cupcake', color: '#e874b4', total: 50 * 60_000, left: 31 * 60_000 }
		],
		notes: [
			{ id: 'n1', board: '', text: 'Paket liegt beim Nachbarn', color: '#ffe27a', by: 'Sam', at: now - 2 * HOUR, pin: true },
			{ id: 'n2', board: '', text: 'Bin um 18 Uhr zurück.\nBitte Ofen vorheizen!', color: '#a8dcf2', by: 'Alex', at: now - 30 * 60_000 },
			{ id: 'n3', board: '', text: 'Milch ist leer', color: '#c3e8a5', by: 'Sam', at: now - DAY, until: now + 2 * DAY }
		]
	});
}

/** Essen, Haken und Punkte einer erfundenen Familie */
export function demoFamily(now: Date): Family {
	const day = (n: number) => isoDate(startOfDay(now, n));
	const meal = (n: number, text: string, items?: string[], slot: 'lunch' | 'dinner' = 'dinner') => ({ day: day(n), slot, text, items });
	const tick = (n: number, who: string, task: string, points: number, list = 'chores') => ({ list, task, who, day: day(n), points, at: startOfDay(now, n).getTime() + 15 * HOUR });
	return demoWords({
		rev: 1,
		meals: [meal(-9, 'Pfannkuchen', ['Eier', 'Milch', 'Mehl']), meal(-8, 'Burger'), meal(-7, 'Lachs mit Kartoffeln'), meal(-2, 'Hähnchencurry'), meal(-1, 'Reste'), meal(0, 'Lasagne', ['Hackfleisch', 'Lasagneplatten', 'Tomaten', 'Käse']), meal(0, 'Brötchen', undefined, 'lunch'), meal(1, 'Kürbissuppe', ['Kürbis', 'Sahne', 'Brot']), meal(2, 'Pizza', ['Mehl', 'Käse', 'Salami']), meal(3, 'Salat mit Ei', ['Salat', 'Eier']), meal(5, 'Essen gehen')],
		ticks: [tick(0, 'Mia', 'Tisch decken', 2), tick(0, 'Ben', 'Zimmer aufräumen', 5), tick(-1, 'Mia', 'Tisch decken', 7), tick(-2, 'Mia', 'Tisch decken', 4), tick(-4, 'Mia', 'Tisch decken', 9), tick(0, 'Mia', 'Anziehen', 0, 'Guten Morgen'), tick(0, 'Mia', 'Frühstücken', 0, 'Guten Morgen'), tick(0, 'Ben', 'Anziehen', 0, 'Guten Morgen')],
		scores: { Mia: 42, Ben: 27 },
		entries: [{ id: 'e1', who: 'Mia', name: 'Eis essen gehen', points: -20, at: startOfDay(now, -3).getTime() }]
	});
}

export function demoDashboard(): Dashboard {
	const go = (name: string, icon: string, target: string, entities: string[] = []) => ({ name, icon, action: { type: 'view', view: target }, on: entities });
	const start = view('Start', 'mdi:view-dashboard-outline');
	const light = view('Licht', 'mdi:lightbulb-outline', [
		row([column([card('lights', { groups: [{ name: 'Wohnzimmer', entities: ['light.wohnzimmer', 'light.stehlampe'] }, { name: 'Küche', entities: ['light.kueche'] }, { name: 'Balkon', entities: ['switch.balkon'] }] })])])
	]);
	const stacks = view('Stapel', 'mdi:cards-outline', [
		row([
			column([card('stack', { cards: [card('weather', { entity: 'weather.zuhause' }), card('buttons', { columns: 2, buttons: [{ entity: 'light.wohnzimmer' }, { entity: 'light.kueche' }, { entity: 'cover.wohnzimmer' }, { entity: 'climate.wohnzimmer' }] }), card('graph', { entities: ['sensor.aussentemperatur'], hours: 24 })] })]),
			column([card('stack', { nav: 'tabs', cards: [{ ...card('buttons', { columns: 1, view: 'fill', buttons: [{ entity: 'light.wohnzimmer' }, { entity: 'light.kueche' }] }), tab: 'Licht' }, { ...card('covers', { covers: [{ entity: 'cover.wohnzimmer' }, { entity: 'cover.kueche' }] }), tab: 'Rollos' }] }), card('clock', { look: 'words', show: ['date', 'week'], align: 'left', size: 'large' })])
		]),
		row([
			column([card('clock', { show: ['date', 'weather'], size: 'large' })]),
			column([card('clock', { look: 'analog', numbers: 'four', seconds: true, show: ['date', 'week'] })]),
			column([card('clock', { look: 'flip', seconds: true, show: ['date', 'sun'], zones: [{ zone: 'America/New_York' }, { zone: 'Asia/Tokyo' }] })])
		])
	]);
	const watts = { min: 0, max: 5000 };
	const bars = view('Ringe und Balken', 'mdi:chart-donut', [
		row([
			column([card('gauge', { title: 'Energie gerade', view: 'rings', entity: 'sensor.akku_stand', name: 'Akku', min: 0, max: 100, items: [{ entity: 'sensor.solar_leistung', name: 'Solar', ...watts }, { entity: 'sensor.haus_verbrauch', name: 'Haus', ...watts }] })]),
			column([{ ...card('gauge', { view: 'rings', entity: 'sensor.drucker_print_progress', center: 'mean', items: [{ entity: 'sensor.akku_stand' }] }), style: { kind: 'raised' } }]),
			column([{ ...card('gauge', { view: 'rings', entity: 'sensor.akku_stand', legend: false, center: 'icon', icon: 'mdi:battery', items: [{ entity: 'sensor.drucker_print_progress' }] }), style: { kind: 'outline' } }])
		]),
		row([
			column([{ ...card('timeline', { title: 'Heute im Haus', entities: ['binary_sensor.fenster_bad', 'binary_sensor.einfahrt_bewegung', 'lock.haustuer', 'person.alex', 'switch.balkon'], hours: 24 }), style: { kind: 'milk' } }]),
			column([{ ...card('timeline', { title: 'Steckdose Balkon', entities: ['switch.balkon'], view: 'days', info: 'both', color: '#e8a33d' }), style: { kind: 'flat' } }])
		])
	]);
	const tiles = view('Kacheln', 'mdi:view-grid-outline', [
		row([column([card('status', { show: ['lights', 'open', 'persons', 'climate', 'weather', 'power', 'locks'] })])]),
		row([
			column([card('buttons', { columns: 1, view: 'fill', buttons: [{ entity: 'light.wohnzimmer' }, { entity: 'light.kueche' }, { entity: 'cover.wohnzimmer' }] })]),
			column([card('buttons', { columns: 1, view: 'pill', buttons: [{ entity: 'climate.wohnzimmer' }, { entity: 'cover.kueche' }, { entity: 'media_player.wohnzimmer' }, { entity: 'light.stehlampe', view: 'fillpill' }] })]),
			column([card('device', { entity: 'sensor.aussentemperatur', view: 'value', curve: 'area' }), card('device', { entity: 'sensor.haus_verbrauch', view: 'value', curve: 'line', color: '#e8a33d' })])
		]),
		row([column([card('status', { show: ['lights', 'open', 'values'], values: [{ entity: 'sensor.solar_leistung', name: 'Solar', color: '#f3c56b' }, { entity: 'switch.balkon', color: '#5fdc9c' }], look: 'bar', align: 'center' })])])
	]);
	const climate = view('Klima', 'mdi:snowflake', [
		row([column([card('climate', { entity: 'climate.wohnzimmer', outdoor: 'sensor.aussentemperatur' })]), column([card('climate', { entity: 'climate.schlafzimmer' })])]),
		row([column([card('week', { entities: ['climate.wohnzimmer'] })], 1.6), column([card('week', { entities: ['climate.wohnzimmer', 'light.stehlampe', 'switch.balkon'], view: 'today' }), card('sun', {})])], 'Wochenplan')
	]);
	const covers = view('Rollos', 'mdi:window-shutter', [row([column([card('covers', { covers: [{ entity: 'cover.wohnzimmer' }, { entity: 'cover.kueche' }] })])])]);
	const cams = view('Kameras', 'mdi:cctv', [row([column([card('cameras', { cameras: [{ entity: 'camera.einfahrt', motion: 'binary_sensor.einfahrt_bewegung', person: 'binary_sensor.einfahrt_person' }, { entity: 'camera.garten', recording: 'select.garten_aufnahme' }] })])])]);
	const home = view('Haushalt', 'mdi:washing-machine', [
		row([
			column([card('appliance', { name: 'Waschmaschine', state: 'sensor.waschmaschine_status', end: 'sensor.waschmaschine_ende', program: 'select.waschmaschine_programm', power: 'switch.waschmaschine', pause: 'button.waschmaschine_pause', hints: ['switch.waschmaschine_kindersicherung'] })]),
			column([card('vacuum', { entity: 'vacuum.robbi' })])
		])
	]);
	const garage = view('Garage', 'mdi:car', [
		row([column([card('vehicle', { name: 'E-Auto', soc: 'sensor.auto_akku', range: 'sensor.auto_reichweite', odometer: 'sensor.auto_kilometer', tracker: 'device_tracker.auto', map: true, lock: 'lock.auto', plug: 'binary_sensor.auto_kabel', openings: ['binary_sensor.auto_kofferraum'] })])])
	]);
	const flow = { facts: [['battery', 'sensor.akku_temperatur', 'Temperatur'], ['battery', 'sensor.akku_kapazitaet', 'Kapazität'], ['battery', 'sensor.akku_entladen', 'Entladen gesamt'], ['wallbox', 'select.wallbox_modus', 'Modus'], ['wallbox', 'button.wallbox_start', 'Laden starten'], ['cost', 'sensor.strompreis', 'Strompreis'], ['cost', 'sensor.kosten_heute', 'Kosten heute']].map(([group, entity, name]) => ({ group, entity, name })), capacity: 10, solar: 'sensor.solar_leistung', battery: 'sensor.akku_leistung', soc: 'sensor.akku_stand', gridIn: 'sensor.netz_bezug', gridOut: 'sensor.netz_einspeisung', home: 'sensor.haus_verbrauch', wallbox: 'sensor.wallbox_leistung', heatpump: 'sensor.waermepumpe', solarToday: 'sensor.solar_heute', homeToday: 'sensor.verbrauch_heute', gridToday: 'sensor.bezug_heute', inverter: 'sensor.solar_leistung' };
	const meters = { solar: flow.solar, battery: flow.battery, gridIn: flow.gridIn, gridOut: flow.gridOut, home: flow.home, solarToday: flow.solarToday, homeToday: flow.homeToday, gridToday: flow.gridToday, outToday: 'sensor.einspeisung_heute' };
	const plugs = [...PLUGS.map(([key, name]) => ({ entity: `sensor.${key}_energie`, power: `sensor.${key}_leistung`, name }))];
	const energy = view('Energie', 'mdi:lightning-bolt-outline', [
		row([
			column([card('energy', { solar: 'sensor.solar_leistung', battery: 'sensor.akku_leistung', soc: 'sensor.akku_stand', gridIn: 'sensor.netz_bezug', gridOut: 'sensor.netz_einspeisung', home: 'sensor.haus_verbrauch', extras: [{ entity: 'sensor.wallbox_leistung', name: 'Wallbox', icon: 'mdi:ev-station' }], today: ['sensor.solar_heute', 'sensor.verbrauch_heute', 'sensor.bezug_heute', 'sensor.einspeisung_heute'] })], 1.5),
			column([card('price', { entity: 'sensor.strompreis' }), card('graph', { title: 'Verbrauch', entities: ['sensor.haus_verbrauch'], hours: 24 })])
		]),
		row([
			column([card('wallbox', { name: 'Wallbox', status: 'sensor.ladestation_status', plug: 'binary_sensor.ladestation_kabel', power: 'sensor.ladestation_leistung', session: 'sensor.ladestation_sitzung', total: 'sensor.ladestation_gesamt', limit: 'number.ladestation_strom', mode: 'select.ladestation_modus', switch: 'switch.ladestation_laden', soc: 'sensor.auto_akku' })]),
			column([card('heating', { outside: 'sensor.heizung_aussen', flow: 'sensor.heizung_vorlauf', back: 'sensor.heizung_ruecklauf', heater: 'water_heater.warmwasser', compressor: 'binary_sensor.heizung_verdichter', modulation: 'sensor.heizung_modulation', pressure: 'sensor.heizung_druck', cop: 'sensor.heizung_cop', today: 'sensor.heizung_verbrauch_heute', fault: 'binary_sensor.heizung_stoerung', mode: 'select.heizung_betriebsart', boost: 'button.heizung_einmal' })])
		]),
		row([column([card('energy', { title: 'Kreise', view: 'circles', ...flow })]), column([card('energy', { title: 'Als Haus', view: 'house', ...flow })]), column([card('energy', { title: 'Als Geräte', view: 'tiles', ...flow })])]),
		row([column([card('split', { ...meters, rooms: true, devices: plugs, spans: ['now', 'today', 'yesterday', 'month', 'year'] })], 1.7), column([card('costs', { priceNow: 'sensor.strompreis', devices: plugs })])]),
		row([column([card('split', { title: 'Jetzt gerade', ...meters, span: 'now', spans: ['now'], max: 5, devices: plugs })]), column([card('costs', { title: 'Als Ring', view: 'ring', price: 31, max: 5, devices: plugs, show: ['share'] })])]),
		row([column([card('energy', { title: 'Kacheln', view: 'panels', ...flow, heatpump: undefined })]), column([card('energy', { title: 'Klassisch', view: 'classic', ...flow })])])
	]);
	const counters = [{ kind: 'water', entity: 'sensor.wasserzaehler', cubic: 4.85, base: 6.5 }, { kind: 'gas', entity: 'sensor.gaszaehler', price: 11.2, factor: 10.6, base: 12 }, { kind: 'power', entity: 'sensor.bezug_heute', price: 31, base: 11.9 }];
	const air = view('Luft und Zähler', 'mdi:home-thermometer-outline', [
		row([column([card('air', {}), card('air', { title: 'Als Liste', view: 'list', show: ['temperature', 'humidity', 'co2', 'wall'] })]), column([card('usage', { meters: counters })])]),
		row([column([card('usage', { title: 'Dieses Jahr', meters: counters, span: 'year', view: 'all' })]), column([card('air', { title: 'Gesichter', view: 'faces', show: ['temperature', 'humidity'] })])])
	]);
	const year = new Date().getFullYear();
	const small = view('Küche', 'mdi:note-multiple-outline', [
		row([
			column([card('timer', { presets: [{ name: 'Tee', icon: 'mdi:tea', minutes: 4 }, { name: 'Eier', icon: 'mdi:egg-outline', minutes: 7 }, { name: 'Nudeln', icon: 'mdi:pasta', minutes: 10 }, { name: 'Test', seconds: 5 }], entities: ['timer.eier'], notify: 'notify.mobile_app_handy_alex' })]),
			column([card('countdown', { days: [{ name: 'Sam', kind: 'birthday', date: `${year - 9}-${isoDate(startOfDay(new Date(), 12)).slice(5)}`, person: 'person.sam' }, { name: 'Zusammen', kind: 'since', date: `${year - 6}-05-14`, icon: 'mdi:heart', color: '#e874b4' }, { name: 'Alex', kind: 'birthday', date: `${year - 40}-${isoDate(new Date()).slice(5)}` }], feasts: ['easter', 'christmas'], limit: 6 })]),
			column([card('notes', {})])
		]),
		row([
			column([card('countdown', { title: 'Urlaub', view: 'big', limit: 1, days: [{ name: 'Ab ans Meer', date: isoDate(startOfDay(new Date(), 23)), time: '06:30', from: isoDate(startOfDay(new Date(), -40)), icon: 'mdi:beach', color: '#6aa8ff' }] })]),
			column([card('guest', { ssid: 'Zuhause-Gast', password: 'beispiel;1234', note: 'Willkommen!', switch: 'switch.balkon' })]),
			column([card('guest', { what: 'text', text: 'https://www.home-assistant.io', title: 'Webseite', view: 'code', dots: 'round' })])
		]),
		row([
			column([card('countdown', { title: 'Feste', view: 'tiles', limit: 4, feasts: ['newyear', 'valentine', 'halloween', 'silvester'] })]),
			column([card('timer', { title: 'Als Balken', view: 'bars' })]),
			column([card('notes', { look: 'list', head: false }), card('guest', { view: 'button', ssid: 'Zuhause-Gast', password: 'beispiel;1234' })])
		])
	]);
	/** Alle Vorlagen der Wetterkarte */
	const looks = LOOKS.map((l) => ({ ...card('weather', { entity: 'weather.zuhause', ...(l.sky && { sky: l.sky }), free: { on: true, ...JSON.parse(JSON.stringify(l.free)) } }) }));
	const sky = view('Wetter', 'mdi:weather-partly-cloudy', [row([column([looks[0], looks[5]]), column([looks[1], looks[2]]), column([looks[3], looks[4]])]), row([column([looks[6]]), column([card('weather', { entity: 'weather.zuhause', forecast: 'daily', days: 5, values: ['humidity', 'wind', 'uvmax', 'pm25'], names: true, blocks: ['warnings', 'air', 'pollen'] })])])]);
	const kids = [{ name: 'Mia', color: '#e874b4' }, { name: 'Ben', color: '#6aa8ff' }];
	const lessons = [['Deutsch', 'Deutsch', 'Mathe', 'Sport', 'Sport'], ['Mathe', 'Englisch', 'Kunst', 'Kunst'], ['Sachkunde', 'Deutsch', 'Mathe', 'Musik', 'Religion'], ['Englisch', 'Mathe', 'Deutsch', 'Sachkunde'], ['Sport', 'Deutsch', 'Mathe', 'Englisch']];
	const pupils = [{ ...kids[0], a: lessons }, { ...kids[1], a: [...lessons.slice(2), ...lessons.slice(0, 2)].map((d) => [...d, 'Informatik']) }];
	const bring = [{ subject: 'Sport', thing: 'Turnbeutel' }, { subject: 'Kunst', thing: 'Malkasten' }];
	const familyPage = view('Familie', 'mdi:account-child', [
		row([
			column([card('meals', { todo: 'todo.einkauf' }), card('routine', { kids: [kids[0]], view: 'list', board: 'Guten Abend', title: 'Guten Abend', steps: ['Zähne putzen', 'Schlafanzug anziehen', 'Ranzen packen', 'Geschichte lesen'].map((name) => ({ name })) })]),
			column([card('chores', { kids, tasks: [{ name: 'Zimmer aufräumen', points: 5 }, { name: 'Tisch decken', points: 2 }, { name: 'Müll rausbringen', points: 3, turn: 'week' }, { name: 'Katze füttern', points: 1, turn: 'one' }, { name: 'Bad putzen', points: 10, every: 'week', who: ['Ben'] }], rewards: [{ name: 'Eis essen gehen', points: 20, icon: 'mdi:ice-cream' }, { name: 'Filmabend aussuchen', points: 50, icon: 'mdi:movie-open' }] }), card('timetable', { kids: pupils, bring })], 1.2),
			column([card('routine', { title: 'Guten Morgen', kids, until: '07:40', steps: ['Anziehen', 'Frühstücken', 'Zähne putzen', 'Brotdose einpacken', 'Schuhe und Jacke'].map((name) => ({ name })) })])
		]),
		row([column([card('timetable', { title: 'Die ganze Woche', kids: pupils, view: 'week' })]), column([card('meals', { title: 'Essen in Kacheln', view: 'tiles', slots: ['lunch', 'dinner'], start: 'week' })]), column([card('meals', { title: 'Heute gibt es', view: 'today', days: 3 })], 0.8)])
	]);
	const daily = view('Alltag', 'mdi:clipboard-check-outline', [
		row([
			column([card('todo', { entity: 'todo.einkauf' }), card('gauge', { entity: 'sensor.akku_stand', min: 0, max: 100, warn: 40, bad: 15 })]),
			column([card('logbook', { entities: ['lock.haustuer', 'binary_sensor.fenster_bad', 'binary_sensor.einfahrt_bewegung'], hours: 24 })]),
			column([card('alarm', { entity: 'alarm_control_panel.haus' })])
		]),
		row([
			column([card('picture', { image: 'energy/house.webp', points: [{ entity: 'light.wohnzimmer', x: 44, y: 33 }, { entity: 'light.kueche', x: 14, y: 53 }, { entity: 'lock.haustuer', x: 63, y: 58, show: 'both' }] })]),
			column([card('buttons', { columns: 2, buttons: [{ entity: 'light.stehlampe', effect: 'run', color: '#ffb347', color2: '#ff5e7e' }, { entity: 'light.wohnzimmer', effect: 'pulse' }] })])
		]),
		row([column([card('map', { entities: ['person.alex', 'person.sam'], height: 340 })])])
	]);
	const more = view('Haus', 'mdi:home-variant-outline', [
		row([column([card('floorplan', { title: 'Grundriss', floors: PLAN })], 1.4), column([card('floorplan', { view: 'tilt', tone: 'temp', floors: PLAN })])]),
		row([column([card('house', { rooms: AREAS.map(([area]) => ({ area })), door: 'lock.haustuer' })], 1.4), column([card('now', {}), card('maintenance', { todo: 'todo.einkauf' })])]),
		row([
			column([card('printer', { status: 'sensor.drucker_print_status', progress: 'sensor.drucker_print_progress', left: 'sensor.drucker_remaining_time', file: 'sensor.drucker_task_name', layer: 'sensor.drucker_current_layer', layers: 'sensor.drucker_total_layer_count', nozzle: 'sensor.drucker_nozzle_temperature', bed: 'sensor.drucker_bed_temperature', pause: 'button.drucker_pause', resume: 'button.drucker_resume', stop: 'button.drucker_stop' })]),
			column([card('garden', { mower: 'lawn_mower.rasenmaeher', error: 'sensor.rasenmaeher_error', next: 'sensor.rasenmaeher_next', progress: 'sensor.rasenmaeher_progress', area: 'sensor.rasenmaeher_area', blades: 'sensor.rasenmaeher_blades', bladeLife: 150, height: 'number.rasenmaeher_height', schedule: 'switch.rasenmaeher_schedule', water: ['valve.beete', 'valve.rasen'], soil: ['sensor.boden_tomaten', 'sensor.boden_hochbeet'] })]),
			column([card('multiroom', { players: ['kueche', 'bad', 'terrasse'].map((x) => ({ entity: `media_player.${x}` })) })])
		]),
		row([
			column([card('network', { load: ['cpu', 'memory', 'disk'].map((x) => ({ entity: `sensor.server_${x}_use_percent` })), values: ['sensor.internet_download', 'sensor.internet_upload'], reach: ['binary_sensor.router_verbindung', 'binary_sensor.nas_verbindung', 'binary_sensor.buerodrucker_verbindung'] })]),
			column([card('radar', { height: 340 })], 1.4)
		])
	]);
	start.rows = [
		row([
			column([card('weather', { entity: 'weather.zuhause', clock: true, forecast: 'daily', days: 5 })], 1.3),
			column([card('presence', { persons: [{ entity: 'person.alex' }, { entity: 'person.sam' }] })], 0.8),
			column([card('calendar', { view: 'today', calendars: [{ entity: 'calendar.familie', color: '#e874b4' }, { entity: 'calendar.arbeit', color: '#6aa8ff' }] })], 1.3)
		]),
		row([
			column([card('media', { sources: [{ entity: 'media_player.wohnzimmer' }, { entity: 'media_player.fernseher' }] })], 1.35),
			column([card('scenes', { title: 'Szenen', items: [{ entity: 'scene.guten_morgen', icon: 'mdi:weather-sunny', color: '#f69929' }, { entity: 'scene.entspannen', icon: 'mdi:music-note', color: '#e74b94' }, { entity: 'script.kino', icon: 'mdi:movie-open', color: '#ef4754' }, { entity: 'scene.gute_nacht', icon: 'mdi:weather-night', color: '#7664ee' }] }), card('buttons', { columns: 2, buttons: [{ entity: 'switch.kaffeemaschine' }, { entity: 'lock.haustuer' }] })])
		]),
		row(AREAS.map(([area, name, icon]) => column([card('room', { area, name, icon })])), 'Räume'),
		row([
			column([card('buttons', { columns: 4, buttons: [go('Licht', 'mdi:lightbulb', light.id, ['light.wohnzimmer', 'light.stehlampe', 'light.kueche']), go('Kameras', 'mdi:cctv', cams.id), go('Klima', 'mdi:snowflake', climate.id, ['climate.wohnzimmer']), go('Rollos', 'mdi:window-shutter', covers.id, ['cover.wohnzimmer']), go('Haushalt', 'mdi:washing-machine', home.id), go('Garage', 'mdi:garage', garage.id), go('Energie', 'mdi:lightning-bolt', energy.id)] })], 2.4),
			column([card('adguard', { switch: 'switch.adguard_schutz', queries: 'sensor.adguard_abfragen', blocked: 'sensor.adguard_blockiert', percent: 'sensor.adguard_anteil', speed: 'sensor.adguard_tempo', switches: ['switch.adguard_filter', 'switch.adguard_kinder'] })]),
			column([card('waste', { calendars: ['calendar.abfall'], effect: 'run', columns: 2 })])
		])
	];
	const demo = dashboard('demo', 'Vorschau', [start, light, tiles, bars, stacks, cams, climate, home, garage, covers, energy, air, daily, familyPage, small, sky, more]);
	return demoWords({ ...demo, hints: { camera: true, cameraMinutes: 60 }, panel: { popups: [{ entity: 'input_button.klingel', camera: 'camera.einfahrt', seconds: 20 }] }, weather: 'weather.zuhause', climate: 'climate.wohnzimmer' });
}
