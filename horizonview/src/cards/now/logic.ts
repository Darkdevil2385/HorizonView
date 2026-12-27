import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf, duration, isGone, isOn, nameOf, number, power, stateText } from '$lib/ha/format';
import { works } from '$lib/hints/find';
import { t } from '$lib/i18n';
import { isSet, matches, type Rule } from '$lib/rules';
import type { Action, Config } from '$lib/types';
import { applianceKind, minutesLeft, running } from '../appliance/logic';
import { findPrinters, percent, printState } from '../printer/logic';

export type NowKind = 'appliance' | 'printer' | 'media' | 'charging' | 'robot' | 'timer' | 'climate' | 'alarm';
export const NOW_KINDS: [NowKind, string][] = [
	['appliance', 'Waschmaschine und Co.'], ['printer', '3D-Drucker'], ['media', 'Musik und TV'], ['charging', 'Auto lädt'], ['robot', 'Saug- und Mähroboter'],
	['timer', 'Timer'], ['climate', 'Heizung und Klima'], ['alarm', 'Alarm scharf']
];
export const NOW_START: NowKind[] = ['appliance', 'printer', 'media', 'charging', 'robot', 'timer'];

export interface OwnNow extends Rule {
	name?: string;
	icon?: string;
	action?: Action;
}
export interface NowButton {
	icon: string;
	label: string;
	call: [service: string, id: string];
	/** ersetzt `call` */
	stop?: string;
	confirm?: string;
}
export interface Running {
	id: string;
	kind: NowKind | 'own';
	icon: string;
	title: string;
	text: string;
	percent?: number;
	image?: string;
	/** Gerät, dessen Einzelheiten sich öffnen */
	open: string;
	/** Ende als Zeitpunkt, damit die Restzeit weiterläuft */
	buttons: NowButton[];
	action?: Action;
}
export interface Around {
	all: HassEntity[];
	entry: (id: string) => EntityEntry | undefined;
	now: number;
	/** Autos aus den Auto-Karten des Dashboards */
	cars?: Config[];
	/** Timer von HorizonView */
	timers?: { id: string; name: string; icon?: string; left: number; total: number; paused?: boolean }[];
	/** eigene Namen aus den Karten */
	names?: Map<string, string>;
}

const left = (minutes: number | undefined) => (minutes === undefined ? '' : t('noch {time}', { time: duration(minutes) }));
const CHARGING = /^(charging|connected_charging|charging_reduced|boosting|lädt|laden|laedt|charge)$/i;
/** Handys und Tablets laden ständig, das ist nicht wichtig */
const PHONE = /(phone|iphone|ipad|tablet|pixel|galaxy|handy|watch|laptop|notebook)/;

export function findRunning(home: Around, c: Config = {}): Running[] {
	const only = ((c.only as string[] | undefined) ?? NOW_START) as string[];
	const hide = new Set((c.hide ?? []) as string[]);
	const all = home.all.filter((e) => !hide.has(e.entity_id) && !home.entry(e.entity_id)?.hidden_by && !isGone(e));
	const byId = new Map(all.map((e) => [e.entity_id, e]));
	const name = (e: HassEntity) => home.names?.get(e.entity_id) || nameOf(e, e.entity_id);
	const of = (...domains: string[]) => all.filter((e) => domains.includes(domainOf(e.entity_id)));
	const out: Running[] = [];

	const kinds: Record<NowKind, () => void> = {
		appliance() {
			const seen = new Set<string>();
			for (const e of of('sensor')) {
				const kind = applianceKind(e.entity_id);
				if (!kind || seen.has(kind.stem) || e.state === 'on' || !(running(e.state) || /^paus/i.test(e.state))) continue;
				seen.add(kind.stem);
				const mates = all.filter((x) => x.entity_id.includes(`.${kind.stem}_`));
				const end = mates.find((x) => /_(ende|end|endzeit|fertig|finish|remaining|rest|verbleib|completion|program_finish_time)/.test(x.entity_id) && minutesLeft(x, home.now) !== undefined);
				const bar = percent(mates.find((x) => /_(progress|fortschritt|programmfortschritt|program_progress)$/.test(x.entity_id)));
				out.push({ id: `appliance:${kind.stem}`, kind: 'appliance', icon: kind.icon, title: home.names?.get(e.entity_id) || t(kind.name), text: [stateText(e), left(minutesLeft(end, home.now))].filter(Boolean).join(' · '), percent: bar, open: e.entity_id, buttons: [] });
			}
		},
		printer() {
			for (const p of findPrinters(all.map((e) => e.entity_id), (id) => home.entry(id)?.device_id, (id) => home.entry(id)?.translation_key)) {
				const e = byId.get(p.status)!;
				const state = printState(e);
				if (state !== 'print' && state !== 'pause') continue;
				const buttons: NowButton[] = [];
				if (state === 'print' && p.pause) buttons.push({ icon: 'mdi:pause', label: t('Pausieren'), call: ['button.press', p.pause] });
				if (state === 'pause' && p.resume) buttons.push({ icon: 'mdi:play', label: t('Fortsetzen'), call: ['button.press', p.resume] });
				const done = percent(byId.get(p.progress));
				out.push({ id: `printer:${e.entity_id}`, kind: 'printer', icon: 'mdi:printer-3d-nozzle', title: home.names?.get(e.entity_id) || t('3D-Drucker'), text: [state === 'pause' ? t('Pausiert') : done === undefined ? t('Druckt') : `${number(done, 0)} %`, left(minutesLeft(byId.get(p.left), home.now))].filter(Boolean).join(' · '), percent: done, image: byId.get(p.picture)?.attributes.entity_picture, open: e.entity_id, buttons });
			}
		},
		media() {
			const seen = new Set<string>();
			const list = of('media_player').filter((e) => e.state === 'playing' || e.state === 'buffering' || (e.state === 'on' && e.attributes.device_class === 'tv'));
			// Wer Titel und Bild kennt, steht vor dem Gerät, das dasselbe nur weitergibt
			const worth = (e: HassEntity) => (e.attributes.media_title ? 2 : 0) + (e.attributes.entity_picture ? 1 : 0);
			for (const e of [...list].sort((a, b) => worth(b) - worth(a))) {
				const { media_title: title, media_artist: artist, media_series_title: series, app_name: app, group_members: group } = e.attributes;
				const key = String(title || e.entity_id);
				// Lautsprecher einer Gruppe nur einmal, der erste führt sie an
				if (seen.has(key) || (Array.isArray(group) && group.length > 1 && group[0] !== e.entity_id && byId.has(group[0]))) continue;
				seen.add(key);
				const can = Number(e.attributes.supported_features ?? 0);
				out.push({
					id: `media:${e.entity_id}`, kind: 'media', icon: e.attributes.device_class === 'tv' ? 'mdi:television-play' : 'mdi:music-note', title: String(series || title || app || name(e)), text: [title && (artist || (series && title)), title || app ? name(e) : stateText(e)].filter(Boolean).join(' · '),
					image: e.attributes.entity_picture, open: e.entity_id, buttons: can & 1 && e.state === 'playing' ? [{ icon: 'mdi:pause', label: t('Pause'), call: ['media_player.media_play_pause', e.entity_id] }] : []
				});
			}
		},
		charging() {
			const seen = new Set<string>();
			for (const car of home.cars ?? []) {
				const state = byId.get(car.charging);
				const watts = Number(byId.get(car.power)?.state);
				const loads = state ? CHARGING.test(state.state) || state.state === 'on' : watts > 0;
				if (!loads) continue;
				const soc = percent(byId.get(car.soc));
				const id = String((state ?? byId.get(car.power))!.entity_id);
				seen.add(id);
				if (car.power) seen.add(car.power);
				const unit = byId.get(car.power)?.attributes.unit_of_measurement;
				out.push({ id: `charging:${id}`, kind: 'charging', icon: 'mdi:ev-station', title: t('{name} lädt', { name: car.name || t('Auto') }), text: [soc !== undefined && `${number(soc, 0)} %`, watts > 0 && power(unit === 'kW' ? watts * 1000 : watts), left(minutesLeft(byId.get(car.chargeLeft), home.now))].filter(Boolean).join(' · '), percent: soc, open: id, buttons: car.chargeStop ? [{ icon: 'mdi:stop', label: t('Laden beenden'), call: [`${domainOf(car.chargeStop)}.${domainOf(car.chargeStop) === 'button' ? 'press' : 'turn_on'}`, car.chargeStop], confirm: t('Laden wirklich beenden?') }] : [] });
			}
			if (out.some((x) => x.kind === 'charging')) return;
			for (const e of of('sensor', 'binary_sensor')) {
				const id = e.entity_id;
				if (seen.has(id) || PHONE.test(id) || home.entry(id)?.platform === 'mobile_app') continue;
				const binary = domainOf(id) === 'binary_sensor';
				const hit = binary ? e.attributes.device_class === 'battery_charging' && e.state === 'on' && /(auto|car|vehicle|fahrzeug|wallbox|ev_|charger)/.test(id) : /(charg|lade|wallbox|vehicle|fahrzeug)/.test(id) && CHARGING.test(e.state);
				const mate = home.entry(id)?.device_id ?? id;
				if (!hit || seen.has(mate)) continue;
				seen.add(mate);
				out.push({ id: `charging:${id}`, kind: 'charging', icon: 'mdi:ev-station', title: t('Auto lädt'), text: name(e), open: id, buttons: [] });
			}
		},
		robot() {
			for (const e of of('vacuum', 'lawn_mower')) {
				if (!['cleaning', 'returning', 'mowing', 'paused'].includes(e.state)) continue;
				const mower = domainOf(e.entity_id) === 'lawn_mower';
				const own = home.entry(e.entity_id)?.device_id;
				const stem = e.entity_id.split('.')[1];
				const bar = percent(all.find((x) => /_(cleaning_progress|progress|fortschritt)$/.test(x.entity_id) && (own ? home.entry(x.entity_id)?.device_id === own : x.entity_id.includes(`.${stem}_`))));
				const service = domainOf(e.entity_id);
				const buttons: NowButton[] = [];
				if (e.state === 'cleaning' || e.state === 'mowing') buttons.push({ icon: 'mdi:pause', label: t('Pausieren'), call: [`${service}.pause`, e.entity_id] });
				if (e.state === 'paused') buttons.push({ icon: 'mdi:play', label: t('Fortsetzen'), call: [mower ? 'lawn_mower.start_mowing' : 'vacuum.start', e.entity_id] });
				if (e.state !== 'returning') buttons.push({ icon: 'mdi:home-import-outline', label: t('Zurück zur Station'), call: [mower ? 'lawn_mower.dock' : 'vacuum.return_to_base', e.entity_id] });
				out.push({ id: `robot:${e.entity_id}`, kind: 'robot', icon: mower ? 'mdi:robot-mower' : 'mdi:robot-vacuum', title: name(e), text: [e.state === 'mowing' ? t('Mäht') : stateText(e), bar !== undefined && e.state !== 'returning' && `${number(bar, 0)} %`].filter(Boolean).join(' · '), percent: e.state === 'returning' ? undefined : bar, open: e.entity_id, buttons });
			}
		},
		timer() {
			for (const x of home.timers ?? []) out.push({ id: `own-timer:${x.id}`, kind: 'timer', icon: x.icon || 'mdi:timer-sand', title: x.name || t('Timer'), text: x.left > 0 ? [x.paused && t('Pause'), left(Math.max(1, x.left / 60_000))].filter(Boolean).join(' · ') : t('Abgelaufen'), percent: x.total ? 100 - (x.left / x.total) * 100 : undefined, open: '', buttons: [{ icon: 'mdi:stop', label: t('Beenden'), call: ['', ''], stop: x.id }] });
			for (const e of of('timer')) {
				if (e.state !== 'active') continue;
				const minutes = (Date.parse(e.attributes.finishes_at) - home.now) / 60_000;
				out.push({ id: `timer:${e.entity_id}`, kind: 'timer', icon: 'mdi:timer-sand', title: name(e), text: Number.isFinite(minutes) ? left(Math.max(0, minutes)) : t('Läuft'), open: e.entity_id, buttons: [{ icon: 'mdi:stop', label: t('Abbrechen'), call: ['timer.cancel', e.entity_id] }] });
			}
		},
		climate() {
			for (const e of of('climate')) {
				const mode = works(e);
				if (mode) out.push({ id: `climate:${e.entity_id}`, kind: 'climate', icon: mode === 'heat' ? 'mdi:radiator' : 'mdi:snowflake', title: name(e), text: [mode === 'heat' ? t('Heizt') : t('Kühlt'), typeof e.attributes.temperature === 'number' && t('auf {n}°', { n: number(e.attributes.temperature) })].filter(Boolean).join(' '), open: e.entity_id, buttons: [] });
			}
		},
		alarm() {
			for (const e of of('alarm_control_panel')) if (/^armed/.test(e.state)) out.push({ id: `alarm:${e.entity_id}`, kind: 'alarm', icon: 'mdi:shield-lock', title: name(e), text: stateText(e), open: e.entity_id, buttons: [] });
		}
	};
	for (const key of only) kinds[key as NowKind]?.();
	for (const r of (c.own ?? []) as OwnNow[]) {
		const e = byId.get(r.entity ?? '');
		if (!e || !(isSet(r) ? matches(r, (id) => byId.get(id ?? '')) : isOn(e) !== Boolean(r.not))) continue;
		out.push({ id: `own:${e.entity_id}`, kind: 'own', icon: r.icon || 'mdi:information-outline', title: r.name || name(e), text: stateText(e), open: e.entity_id, buttons: [], action: r.action });
	}
	return out;
}
