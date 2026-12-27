import { load } from 'js-yaml';
import { card, column, dashboard, row, slug, view } from '$lib/layout/tree';
import type { Rule } from '$lib/rules';
import { lightButtons, toSkyfin } from '$lib/migrate';
import { clean, findView, fromHa } from './action';
import type { Action, Card, Config, Dashboard, Row, View } from '$lib/types';

/**
 * Übernahme aus dem alten Horizon: YAML hinein, neues Dashboard heraus.
 * Karten ohne Gegenstück werden zu Platzhaltern, die ihre alte Einstellung behalten.
 */

export interface ImportResult {
	dashboard: Dashboard;
	/** Was nicht oder nur teilweise übernommen wurde, in Worten für den Nutzer */
	notes: string[];
}

type Old = Record<string, any>;
const list = (v: unknown): any[] => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);
const idOf = (v: any): string => (typeof v === 'string' ? v : (v?.entity ?? v?.entity_id ?? ''));

/** Alte Namen der Leuchteffekte, alles Unbekannte atmet */
const EFFECT = (name?: string) => (name === 'running' || name === 'verlauf' || name === 'aura' ? 'run' : 'pulse');
const BUTTONS = new Set(['action_button', 'button', 'streaming_buttons', 'horizon_lock', 'horizon_scene', 'navigate']);
const TONES: Record<string, string> = { good: '#4ade80', warn: '#fbbf24', bad: '#f87171' };

const VIEW_ICONS: [RegExp, string][] = [
	[/home|start/, 'mdi:home-outline'], [/kalender|calendar|termin/, 'mdi:calendar-month-outline'], [/licht|light|beleucht/, 'mdi:lightbulb-outline'], [/kamera|camera/, 'mdi:cctv'],
	[/klima|climate|heiz/, 'mdi:snowflake'], [/tuer|door/, 'mdi:door'], [/haushalt|wasch/, 'mdi:washing-machine'], [/garage|auto/, 'mdi:car-outline'], [/rollo|roll|cover/, 'mdi:window-shutter'], [/energ|strom/, 'mdi:lightning-bolt-outline'], [/medi|musik/, 'mdi:play-box-outline']
];

export function importLegacy(text: string, id: string, name: string): ImportResult {
	const old = load(text) as Old;
	if (!old || typeof old !== 'object' || !Array.isArray(old.views)) throw new Error('Das ist keine Dashboard-Datei aus Horizon');
	const notes = new Set<string>();
	const views: View[] = old.views.map((v: Old) => {
		const title = String(v.name ?? v.title ?? 'Seite');
		const icon = typeof v.icon === 'string' && v.icon.includes(':') ? v.icon : (VIEW_ICONS.find(([test]) => test.test(slug(title)))?.[1] ?? 'mdi:view-dashboard-outline');
		return view(title, icon);
	});

	function action(a: Old | undefined, entity?: string): Action | undefined {
		const out = fromHa(a, views, entity);
		if (a?.action === 'navigate' && !out) notes.add(`Ein Knopf führte zu „${a.navigation_path}“. Diese Seite gibt es nicht.`);
		return out;
	}

	/** Ein alter Knopf: Angaben am einzelnen Eintrag gehen denen der Karte vor */
	function button(card: Old, entry: Old = {}): Config {
		const b = { ...card, ...entry };
		const entity = b.entity || (b.app_id ? '' : b.entity_id) || '';
		const breathe = b.breathe ?? {};
		const rules = list(breathe.rules)
			.map((r: Old) => {
				const when = r.when ?? r;
				return clean({ entity: when.entity !== entity ? when.entity : undefined, below: when.below, above: when.above, is: when.state, color: breathe.colors?.[r.then] ?? TONES[r.then] ?? r.color });
			})
			.filter((r) => r.color);
		if (!rules.length && b.price_color && entity)
			rules.push({ below: 0.2, color: TONES.good }, { below: 0.39, color: TONES.warn }, { above: 0.389, color: TONES.bad });
		const tap = action(b.tap_action ?? b.action_config, entity) ?? (b.navigation_path ? action({ action: 'navigate', navigation_path: b.navigation_path }) : undefined);
		return toSkyfin(clean({
			name: b.name, icon: b.image ? undefined : b.icon, image: b.image, entity,
			on: [...list(b.cover_entities), ...list(b.camera_entities), ...(breathe.source === 'cameras' ? list(breathe.entities) : [])].map(idOf).filter((x, i, all) => x && all.indexOf(x) === i),
			effect: breathe.enabled ? EFFECT(breathe.effect) : undefined, color2: breathe.enabled ? Object.values(breathe.colors2 ?? {})[0] : undefined,
			app: b.app_id, player: b.app_id ? b.entity_id || b.media_entity : undefined, script: b.app_id ? b.script_entity : undefined,
			color: breathe.app_active ? breathe.colors?.good : undefined,
			// Bei Seiten-Knöpfen zeigte Horizon nur den Namen
			state: tap?.type === 'view' || tap?.type === 'service' ? false : undefined,
			action: tap, hold: action(b.hold_action, entity), rules
		}));
	}
	const buttonsOf = (o: Old): Config[] => {
		const entries = list(o.buttons);
		return entries.length ? entries.map((e) => button({ ...o, buttons: undefined }, e)) : [button(o)];
	};

	/** Werte und Knöpfe des alten Energie-Fensters */
	const FACTS: [string, string, string][] = [
		['entity_solar_dc', 'solar', 'Erzeugung gesamt'], ['entity_grid_export_today', 'grid', 'Einspeisung heute'], ['entity_max_power', 'grid', 'Höchste Leistung heute'], ['entity_avg_power', 'grid', 'Durchschnitt heute'], ['entity_month_net', 'grid', 'Verbrauch im Monat'],
		['entity_meter_import', 'grid', 'Zählerstand Bezug'], ['entity_meter_export', 'grid', 'Zählerstand Einspeisung'], ['entity_battery_charge_today', 'battery', 'Geladen heute'], ['entity_battery_discharge_today', 'battery', 'Entladen heute'], ['entity_battery_temperature', 'battery', 'Temperatur'],
		['entity_battery_capacity', 'battery', 'Kapazität'], ['entity_battery_discharge_lifetime', 'battery', 'Entladen gesamt'], ['entity_wallbox_mode', 'wallbox', 'Lademodus'], ['entity_wallbox_charged_total', 'wallbox', 'Geladen gesamt'], ['entity_wallbox_switch', 'wallbox', 'Laden'], ['entity_wallbox_select', 'wallbox', 'Modus'],
		['entity_wallbox_btn_start', 'wallbox', 'Laden starten'], ['entity_wallbox_btn_stop', 'wallbox', 'Laden stoppen'], ['entity_wallbox_btn_eco', 'wallbox', 'Eco'], ['entity_wallbox_btn_solar', 'wallbox', 'Solar'], ['entity_wallbox_btn_smart', 'wallbox', 'Smart'], ['entity_wallbox_btn_full', 'wallbox', 'Voll'],
		['entity_price', 'cost', 'Strompreis'], ['entity_cost_today', 'cost', 'Kosten heute'], ['entity_cost_month', 'cost', 'Kosten im Monat']
	];
	const factsFrom = (s: Old) => FACTS.filter(([key]) => idOf(s[key])).map(([key, group, name]) => ({ group, entity: idOf(s[key]), name }));

	const energyMap = (o: Old): Card[] => {
		const e = o.entities ?? {};
		const s = o.stats ?? {};
		const grid = e.grid?.entity ?? {};
		const wallbox = (s.entity_wallbox_power ?? (idOf(list(e.individual).find((x: Old) => /wallbox|ladestation/i.test(x?.name ?? idOf(x)))) || undefined));
		const single = typeof grid === 'string';
		const flow = o.type === 'horizon_modern_flow' || o.view === 'flow';
		/** Tageswerte. Die letzte Angabe: steht bei den Gerätebildern schon im Bild */
		const DAY: [string, string, string, boolean][] = [
			['entity_solar_production', 'Erzeugung heute', 'mdi:solar-power', true], ['entity_consumption_today', 'Verbrauch heute', 'mdi:home-lightning-bolt-outline', true], ['entity_grid_import_today', 'Netzbezug heute', 'mdi:transmission-tower-import', true],
			['entity_grid_export_today', 'Einspeisung heute', 'mdi:transmission-tower-export', false], ['entity_battery_charge_today', 'Akku geladen heute', 'mdi:battery-arrow-up-outline', false], ['entity_battery_discharge_today', 'Akku entladen heute', 'mdi:battery-arrow-down-outline', false]
		];
		const out = [
			card('energy', clean({
				title: o.title, solar: idOf(e.solar), battery: idOf(e.battery), batterySign: idOf(e.battery) ? (e.battery?.invert_state ? 'charge' : 'discharge') : undefined,
				soc: e.battery?.state_of_charge ?? s.entity_battery_soc, gridIn: single ? grid : grid.consumption, gridOut: single ? undefined : grid.production, home: idOf(e.home),
				// Bilder zeigte das alte Horizon nur in der Flussansicht, ohne Angabe die Kacheln
				view: flow ? ({ icons: 'tiles', classic: 'classic' }[o.flow_design as string] ?? 'panels') : undefined,
				solarToday: s.entity_solar_production, homeToday: s.entity_consumption_today, gridToday: s.entity_grid_import_today, wallboxStatus: s.entity_wallbox_status, inverter: o.inverter_entity ?? s.entity_inverter_power,
				facts: factsFrom(s), capacity: Number(s.battery_capacity_nominal) || undefined,
				wallbox: wallbox, heatpump: o.heatpump_entity || idOf(e.heatpump) || s.entity_heatpump_power,
				extras: [
					...list(e.individual).filter((x) => idOf(x) && idOf(x) !== wallbox).map((x: Old) => clean({ entity: idOf(x), name: x.name, icon: x.icon })),
					...DAY.filter(([key, , , inside]) => s[key] && !(flow && inside)).map(([key, name, icon]) => ({ entity: s[key], name, icon }))
				]
			}))
		];
		return out;
	};
	/** Was die alte Energie-Karte darüber hinaus zeigte: Kosten und Wallbox-Steuerung */
	const energyExtras = (o: Old): Card[] => {
		const s = o.stats ?? {};
		const items = [['entity_price', 'Strompreis'], ['entity_cost_today', 'Kosten heute'], ['entity_cost_month', 'Kosten im Monat'], ['entity_max_power', 'Höchste Leistung'], ['entity_battery_temperature', 'Akku-Temperatur']].filter(([k]) => s[k]).map(([k, name]) => ({ entity: s[k], name }));
		const box = [['entity_wallbox_status', 'Status'], ['entity_wallbox_select', 'Modus'], ['entity_wallbox_mode', 'Lademodus'], ['entity_wallbox_switch', 'Laden']].filter(([k]) => s[k]).map(([k, name]) => ({ entity: s[k], name }));
		const keys = [['entity_wallbox_btn_start', 'Laden starten', 'mdi:play'], ['entity_wallbox_btn_stop', 'Laden stoppen', 'mdi:stop'], ['entity_wallbox_btn_eco', 'Eco', 'mdi:leaf'], ['entity_wallbox_btn_solar', 'Solar', 'mdi:white-balance-sunny'], ['entity_wallbox_btn_full', 'Voll', 'mdi:battery-high'], ['entity_wallbox_btn_smart', 'Smart', 'mdi:brain']].filter(([k]) => s[k]).map(([k, name, icon]) => ({ entity: s[k], name, icon, state: false }));
		return [
			...(items.length ? [card('list', { title: 'Kosten und Werte', items })] : []),
			...(box.length ? [card('list', { title: 'Wallbox', items: box })] : []),
			...(keys.length ? [card('buttons', { columns: 2, buttons: keys })] : [])
		];
	};

	/** Fahrzeug: alte Schlüssel, soweit sie von Hand gesetzt waren. Der Rest wird über die Marke erkannt. */
	const vehicle = (o: Old, profile?: string): Card => {
		const e = o.entities ?? {};
		return card('vehicle', clean({
			name: o.name ?? o.title, image: o.image_url ?? o.image, profile, tracker: e.tracker ?? o.map_entity, map: o.show_map ? true : undefined, outside: o.outside_temp_entity,
			lock: e.lock ?? e.door_lock, soc: e.soc ?? e.battery, fuel: e.fuel, range: e.range, odometer: e.odometer, plug: e.plug, charging: e.charging_state
		}));
	};

	function convert(o: Old): Card[] {
		const entity = o.entity_id ?? idOf(o.entity);
		switch (o.type) {
			case 'horizon_weather':
			case 'weather':
				return [card('weather', clean({ entity, clock: o.show_clock === false ? false : undefined, forecast: o.show_forecast === false ? 'none' : o.forecast_type === 'hourly' ? 'hourly' : 'daily', days: Math.min(8, Math.max(3, Number(o.forecast_days) || 5)) }))];
			case 'presence':
				return [card('presence', clean({ title: o.title, zone: o.zone_entity_id === 'zone.home' ? undefined : o.zone_entity_id, speed: o.avg_speed_kmh, persons: list(o.persons).map((p) => clean({ entity: idOf(p), name: p.name, image: p.avatar_image ?? p.image, route: p.travel_time_entity ?? p.route_entity })) }))];
			case 'horizon_calendar': {
				const calendars = [{ entity: entity }, ...list(o.family).map((f) => clean({ entity: f.calendar_entity_id, color: f.color }))].filter((c) => c.entity);
				const month = o.defaultView === 'month' || o.days === 'month';
				return [card('calendar', clean({ title: month ? undefined : o.title, view: month ? 'month' : o.defaultView === 'today' ? 'today' : 'agenda', calendars, days: Number(o.days) > 1 ? Math.min(31, Number(o.days)) : undefined }))];
			}
			case 'universal_media':
				return [card('media', clean({
					sources: list(o.sources).filter(idOf).map((s) => clean({ entity: idOf(s), name: s.name, kind: s.type === 'generic' ? undefined : s.type, audio: s.audio_source })),
					source: o.default_source, volume: o.volume_entity, receiver: o.receiver_entity,
					idle: o.idle_background_mode === 'rotate' ? 'rotate' : 'single',
					// Bilder aus dem alten Ordner heißen hier nur noch beim Namen
					picture: o.idle_background_url ? decodeURIComponent(String(o.idle_background_url).replace(/^\/_api\/idle_background\//, '')) : undefined,
					blur: o.backdrop_blur === undefined || Number(o.backdrop_blur) === 55 ? undefined : Number(o.backdrop_blur),
					attributes: o.show_attributes || undefined
				}))];
			case 'spotify':
			case 'jellyfin':
			case 'android_tv':
			case 'conditional_media':
				return [card('media', clean({ sources: [entity, ...list(o.media_players ?? o.players).map(idOf)].filter(Boolean).map((e) => ({ entity: e })) }))];
			case 'horizon_adguard':
			case 'adguard': {
				const m = o.entity_map ?? {};
				return [card('adguard', clean({ title: o.title, view: o.show_stats_chart ? 'graph' : undefined, switch: m.protection ?? o.server_entity, queries: m.queries, blocked: m.blocked, percent: m.blockedPct, speed: m.speed, switches: [m.filtering, m.safeBrowsing, m.safeSearch, m.parental, m.queryLog].filter(Boolean) }))];
			}
			case 'horizon_muell':
			case 'muell_buttons':
				return [card('waste', clean({ title: o.title, calendars: list(o.entities ?? entity).map(idOf).filter(Boolean), until: String(o.drop_today_after ?? '').slice(0, 5), columns: Math.min(4, Number(o.columns) || 2), effect: o.reminder?.enabled ? EFFECT(o.reminder.effect) : undefined, types: list(o.pattern).map((p) => clean({ name: p.label, match: p.pattern, icon: p.icon, color: p.color })) }))];
			case 'horizon_lights': {
				const m = o.master ?? {};
				const group = (g: Old | undefined, main?: string) => clean({ name: g?.title, main, entities: list(g?.entities).map(idOf).filter(Boolean) });
				const b = o.balcony ?? {};
				const keys = [['on_script', 'An', 'mdi:lightbulb-on-outline'], ['off_script', 'Aus', 'mdi:lightbulb-off-outline'], ['brighter_script', 'Heller', 'mdi:brightness-7'], ['dimmer_script', 'Dunkler', 'mdi:brightness-5']].filter(([k]) => b[k]).map(([k, name, icon]) => ({ name, icon, entity: b[k] }));
				const groups = [group(o.spots_front, m.front_group), group(o.spots_rear, m.rear_group), group(o.extras), clean({ ...group({ title: b.title, entities: b.plugs }), buttons: keys })];
				return [card('lights', clean({ title: o.title, groups: groups.filter((g) => g.main || g.entities || g.buttons) }))];
			}
			case 'horizon_nvr':
				return [card('cameras', clean({
					title: o.title, interval: o.preview_interval, facts: [o.show_storage === false ? '' : o.storage_entity, o.capacity_entity, o.alarm_entity, ...list(o.disk_health_entities)].filter(Boolean),
					cameras: list(o.cameras).map((c) => clean({ entity: idOf(c), name: c.name, motion: c.motion_entity, person: c.person_entity, vehicle: c.vehicle_entity, animal: c.animal_entity, privacy: c.privacy_entity, recording: c.recording_mode_entity, fit: (c.preview_fit ?? o.preview_fit) === 'contain' ? 'contain' : undefined }))
				}))];
			case 'camera':
				return [card('cameras', clean({ cameras: [clean({ entity, name: o.name })] }))];
			case 'horizon_climate':
				return [card('climate', clean({ entity, name: o.name, icon: o.icon, humidity: o.humidity_sensor, outdoor: o.outdoor_sensor, window: o.window_sensor, linked: o.split_mode === 'multi' ? list(o.linked_entities) : undefined }))];
			case 'horizon_washer':
				return list(o.appliances).map((a) => {
					const hints = [a.i_dos_1_entity, a.i_dos_2_entity, a.child_lock_entity].filter(Boolean);
					return card('appliance', clean({
						name: a.name, image: a.image_url, icon: a.type === 'dryer' ? 'mdi:tumble-dryer' : a.type === 'dishwasher' ? 'mdi:dishwasher' : undefined, state: a.state_entity, end: a.end_time_entity, endAlt: a.end_time_number_entity,
						program: a.program_select_entity ?? a.program_entity, power: a.switch_entity, options: [a.temperature_entity, a.spin_entity].filter(Boolean), pause: a.pause_button_entity, stop: a.stop_button_entity, hints
					}));
				});
			case 'horizon_vacuum':
				return [card('vacuum', clean({ entity, name: o.title, map: o.map_entity }))];
			case 'horizon_cupra':
				return [vehicle(o, 'weconnect')];
			case 'horizon_audi':
				return [vehicle(o, 'audi')];
			case 'horizon_vehicle':
				return [vehicle(o, o.brand === 'audi' ? 'audi' : ['cupra', 'seat', 'vw', 'skoda'].includes(o.brand) ? 'weconnect' : undefined)];
			case 'horizon_shutters':
				return [card('covers', clean({ title: o.title, schedule: o.integration_sensor === 'sensor.horizon_shutters' ? undefined : o.integration_sensor, covers: list(o.entities).map((c) => (typeof c === 'string' ? { entity: c } : clean({ entity: idOf(c), name: c.name, temperature: c.temperature_entity }))) }))];
			case 'horizon_energy':
			case 'horizon_modern_flow':
				return energyMap(o);
			case 'horizon_energy_stats':
				return energyExtras(o);
			case 'horizon_price':
				return [card('price', clean({ title: o.title, source: entity ? 'sensor' : 'tibber', entity, home: o.home, hours: o.window_hours ?? o.hours }))];
			case 'horizon_device':
				return convert({ ...o, type: `horizon_${['washer', 'vacuum', 'vehicle', 'adguard'].includes(o.kind) ? o.kind : 'washer'}` });
			case 'horizon_light':
			case 'horizon_tile':
			case 'horizon_fan':
			case 'horizon_humidifier':
				return [card('device', clean({ entity, name: o.name, icon: o.icon }))];
			case 'horizon_entities':
				return [card('list', clean({ title: o.title, items: list(o.entities).map((e) => clean({ entity: idOf(e), name: e?.name, icon: e?.icon })) }))];
			case 'horizon_history_graph':
			case 'graph':
				return [card('graph', clean({ title: o.title ?? o.name, entities: [entity, ...list(o.entities).map(idOf)].filter(Boolean), hours: { hour: 24, day: 24, week: 168 }[o.period as string] ?? 24 }))];
			case 'horizon_gauge': {
				const limits = [o.severity?.yellow, o.severity?.red].map((n) => (n === undefined ? undefined : Number(n)));
				return [card('gauge', clean({ entity, name: o.name ?? o.title, min: Number(o.min ?? 0), max: Number(o.max ?? 100), warn: limits[0], bad: limits[1] }))];
			}
			case 'horizon_alarm':
				return [card('alarm', clean({ entity, title: o.name }))];
			case 'horizon_todo':
				return [card('todo', clean({ entity, title: o.name ?? o.title }))];
			case 'horizon_logbook':
				return [card('logbook', clean({ title: o.title, entities: [entity, ...list(o.entities).map(idOf)].filter(Boolean), hours: o.hours }))];
			case 'horizon_map': {
				const height = String(o.height ?? '');
				return [card('map', clean({ title: o.title, entities: [entity, ...list(o.entities).map(idOf)].filter((x, i, all) => x && all.indexOf(x) === i), height: Math.round((Number.parseFloat(height) || 300) * (/r?em$/.test(height) ? 16 : 1)), zoom: o.default_zoom }))];
			}
			case 'horizon_lovelace':
				return [card('lovelace', clean({ card: o.card }))];
			case 'horizon_stack':
				return cardsOf(list(o.cards), o.layout === 'column' ? 1 : Number(o.columns) || undefined);
			case 'horizon_conditional': {
				const type = { markdown: 'horizon_markdown', button: 'button', gauge: 'horizon_gauge' }[o.card_type as string] ?? 'horizon_entities';
				const inner = { ...o, type, entity_id: entity || idOf(list(o.entities)[0]), name: o.name ?? o.title };
				return withConditions(cardsOf([inner]), o.conditions);
			}
			case 'horizon_picture_glance': {
				const ids = [entity, ...list(o.entities).map(idOf)].filter(Boolean);
				return [card('picture', clean({ image: o.image, title: o.title, points: ids.map((id, i) => ({ entity: id, x: Math.round(((i + 1) / (ids.length + 1)) * 100), y: 80 })) }))];
			}
			case 'picture_elements': {
				const points = list(o.elements).filter((x) => x?.entity_id).map((x: Old, i) => clean({ entity: x.entity_id, show: x.type === 'state-label' ? 'text' : undefined, x: 15 + (i % 5) * 17, y: 20 + Math.floor(i / 5) * 18 }));
				if (points.length) notes.add('Bei einem Bild mit Geräten stimmen die Plätze nicht mehr. Zieh die Punkte beim Bearbeiten an ihre Stelle.');
				return [card('picture', clean({ image: o.image, title: o.title, points }))];
			}
			case 'sensor':
				return [card('list', clean({ items: [clean({ entity, name: o.name, icon: o.icon })] }))];
			case 'horizon_markdown':
			case 'horizon_template':
				return [card('text', clean({ title: o.title, text: String(o.content ?? o.template ?? '').replace(/^#+\s*/gm, '').replace(/\*\*/g, '') }))];
			case 'horizon_iframe':
			case 'iframe':
				return [card('web', clean({ url: o.url, height: Number.parseInt(o.height) || 320 }))];
			case 'horizon_picture':
			case 'horizon_picture_entity':
				return [card('picture', clean({ image: o.image, title: o.name ?? o.title, action: action(o.tap_action) }))];
			case 'horizon_area':
				return [card('room', clean({ area: o.area_id ?? o.area, name: o.name, icon: o.icon }))];
			case 'configure':
			case 'empty':
			case 'divider':
				return [];
			default:
				if (String(o.type).startsWith('custom:')) {
					const { type, id: _, ...rest } = o;
					return [card('custom', { ...rest, kind: type.slice(7) })];
				}
				notes.add(`Die Karte „${o.title || o.name || o.type}“ gibt es noch nicht. An ihrer Stelle steht ein Platzhalter.`);
				return [card('legacy', { kind: String(o.type), name: o.title || o.name || String(o.type), original: o })];
		}
	}

	/** Bedingungen von Home Assistant in die Sichtbarkeit der Karten übersetzen */
	function withConditions(cards: Card[], conditions: unknown): Card[] {
		const visible: Rule[] = [];
		let screen: 'phone' | 'wide' | undefined;
		for (const c of list(conditions).flatMap((x) => (x?.condition === 'and' ? list(x.conditions) : [x]))) {
			if (c?.condition === 'screen') screen = /max-width/.test(c.media_query ?? '') ? 'phone' : 'wide';
			else if (c?.entity && c.condition !== 'or') visible.push(clean({ entity: c.entity, is: c.state ?? c.state_not, above: c.above, below: c.below, not: c.state_not ? true : undefined }) as Rule);
			else notes.add('Eine Sichtbarkeits-Regel mit „oder“ ließ sich nicht übernehmen. Diese Karten sind jetzt immer zu sehen.');
		}
		if (visible.length || screen) for (const c of cards) c.frame = { ...c.frame, ...(visible.length ? { visible: [...(c.frame?.visible ?? []), ...visible] } : {}), ...(screen ? { screen } : {}) };
		return cards;
	}

	/** Karten eines Abschnitts. Knöpfe hintereinander werden zu einer Karte mit Raster. */
	function cardsOf(items: Old[], columns?: number): Card[] {
		const out: Card[] = [];
		let run: Card | undefined;
		for (const item of items) {
			if (!item || item.hidden) continue;
			if (BUTTONS.has(item.type)) {
				const buttons = buttonsOf(item);
				if (run) run.config.buttons.push(...buttons);
				else out.push((run = card('buttons', { columns: Number(columns) || Number(item.columns) || 2, buttons })));
			} else {
				run = undefined;
				out.push(...convert(item));
			}
		}
		return out;
	}
	/** Alle Karten in einem beliebig tiefen Stapel, untereinander */
	const flat = (s: Old): Card[] => withConditions(s.sections ? s.sections.flatMap(flat) : cardsOf(list(s.items), s.columns), s.visibility);
	const hasEnergy = (s: Old): Old | undefined => list(s.items).find((i) => i?.stats && /horizon_(energy|modern_flow)$/.test(i.type));

	function rowsOf(s: Old): Row[] {
		const rows = split(s);
		if (s.visibility) withConditions(rows.flatMap((r) => r.columns).flatMap((c) => c.cards), s.visibility);
		return rows;
	}
	function split(s: Old): Row[] {
		if (s.type === 'horizontal-stack') {
			const columns = list(s.sections).map((c) => ({ width: Math.min(3, Math.max(0.5, Number(c.flex) || 1)), cards: flat(c), title: c.name as string }));
			return [row(columns.filter((c) => c.cards.length).map((c) => column(c.cards, c.width)), s.name || undefined)];
		}
		if (s.type === 'vertical-stack') return list(s.sections).flatMap(rowsOf);
		const energy = hasEnergy(s);
		const cards = cardsOf(list(s.items), s.columns);
		if (energy) {
			const extras = energyExtras(energy);
			return [row(extras.length ? [column(cards, 1.6), column(extras)] : [column(cards)], s.name || undefined)];
		}
		const n = Number(s.columns) || 1;
		// Raster mit verschiedenen Karten: auf Spalten verteilen wie zuvor
		if (n > 1 && cards.length > 1) return [row(Array.from({ length: Math.min(n, cards.length) }, (_, i) => column(cards.filter((_, x) => x % n === i))), s.name || undefined)];
		// Karten mit eigener Überschrift tragen den Namen des Abschnitts selbst
		if (cards.length === 1 && ['lights', 'covers', 'cameras'].includes(cards[0].type)) {
			cards[0].config = { ...cards[0].config, title: cards[0].config.title || s.name };
			return [row([column(cards)])];
		}
		return [row([column(cards)], s.name || undefined)];
	}

	old.views.forEach((v: Old, i: number) => {
		views[i].rows = list(v.sections).flatMap(rowsOf).filter((r) => r.columns.some((c) => c.cards.length));
	});
	for (const item of list(old.sidebar))
		if (!['notifications', 'time', 'date', 'configure', 'navigate', 'divider', 'weather'].includes(item?.type)) notes.add(`„${item?.name || item?.type}“ aus der alten Seitenleiste wurde nicht übernommen.`);

	const result = dashboard(id, name, views);
	result.look.mode = /hell|light/.test(old.theme ?? '') ? 'light' : /dunkel|dark/.test(old.theme ?? '') ? 'dark' : 'auto';
	const p = old.panel ?? {};
	if (p.auto_theme === 'sun') result.look.mode = 'auto';
	else if (p.auto_theme === 'time') Object.assign(result.look, { mode: 'time', darkFrom: p.dark_from ?? '20:00', darkTo: p.dark_to ?? '07:00' });
	else if (p.auto_theme === 'system') result.look.mode = 'system';
	const panel = clean({
		home: Number(p.return_home_seconds) || undefined, homeView: p.return_home_view ? findView(String(p.return_home_view), views) : undefined, dim: Number(old.idle_dim_seconds) || undefined,
		refresh: p.refresh_entity, close: p.close_entity, popups: list(p.popups).filter((x) => x?.entity && x?.camera).map((x) => clean({ entity: x.entity, is: x.state, camera: x.camera, name: x.name, seconds: x.seconds }))
	});
	if (Object.keys(panel).length) result.panel = panel;
	const all = views.flatMap((v) => v.rows).flatMap((r) => r.columns).flatMap((c) => c.cards);
	result.weather = all.find((c) => c.type === 'weather')?.config.entity;
	result.climate = all.find((c) => c.type === 'climate')?.config.entity;
	lightButtons(result);
	return { dashboard: result, notes: [...notes] };
}
