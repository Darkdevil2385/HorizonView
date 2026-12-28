import { sure } from '$lib/guard/sure';
import { untrack } from 'svelte';
import { find } from '$cards/find';
import { airNow } from '$cards/air/air.svelte';
import { watchEvents } from '$cards/calendar/events';
import { DEFAULT_TYPES, nextPickups, WASTE, type WasteType } from '$cards/waste/logic';
import type { CalEvent } from '$cards/calendar/events';
import type { Sight } from '$cards/cameras/logic';
import { app, server } from '$lib/app.svelte';
import { domainOf, isGone, startOfDay } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { outside } from '$lib/outside/outside.svelte';
import type { Config } from '$lib/types';
import { allCards } from '$lib/layout/tree';
import { SEES, step, take, watchedCameras, type Sighted } from './cameras';
import { findHints, SEEN, type Done, type Hint, type HintConfig } from './find';

/** Nur hier kann ein Hinweis entstehen. Alles andere, etwa Leistungswerte im Sekundentakt, löst keine Suche aus. */
const WATCH = new Set(['binary_sensor', 'cover', 'lock', 'climate', 'sensor', 'vacuum', 'lawn_mower', 'alarm_control_panel', 'weather', 'update']);

class Hints {
	list = $state.raw<Hint[]>([]);
	done = $state.raw<Done[]>([]);
	/** zählt hoch, wenn etwas Dringendes neu dazukommt */
	alarm = $state(0);
	/** davon schon geöffnet */
	opened = 0;
	private events = $state.raw<CalEvent[]>([]);
	private urgent = new Set<string>();
	/** Wichtige Geräte aus eigenen Hinweisen */
	private own = new Set<string>();

	/** Letzte Erkennung je Sensor einer Kamera */
	private sights = new Map<string, Sighted>();

	/** In der Kopfzeile: eigene Hinweise und Meldungen aus Home Assistant */
	count = $derived(this.list.length + ha.notices.length);

	/** Einmal beim Aufbau der Seite aufrufen */
	start() {
		const config = $derived((app.dash?.hints ?? {}) as HintConfig);
		const cards = $derived(app.dash?.views.flatMap(allCards) ?? []);
		/** Kalender, Tonnen und Uhrzeit aus den Müll-Karten, sonst aus gefundenen Kalendern */
		const bins = $derived.by(() => {
			if (config.show === false || config.waste === false || !ha.loaded) return '';
			const own = cards.filter((c) => c.type === 'waste').map((c) => c.config);
			const calendars = own.flatMap((c) => (c.calendars ?? []) as string[]).filter(Boolean);
			const list = calendars.length ? calendars : untrack(() => find('calendar', WASTE));
			return list.length ? JSON.stringify({ calendars: [...new Set(list)], types: own.find((c) => c.types?.length)?.types ?? DEFAULT_TYPES, until: own.find((c) => c.until)?.until }) : '';
		});
		const today = $derived(startOfDay(app.now).getTime());
		$effect(() => {
			if (!bins) return void (this.events = []);
			return watchEvents(JSON.parse(bins).calendars, new Date(today), 3, (e) => (this.events = e), () => {});
		});

		/** Den Wetterdienst nur fragen, wenn jemand Warnungen möchte */
		const storm = $derived(config.show !== false && config.storm === true);
		$effect(() => (storm ? outside.watch() : undefined));

		/** Kameras nur beobachten, wenn sie gemeldet werden sollen */
		const eyes = $derived.by(() => {
			if (config.show === false || config.camera !== true || !ha.loaded) return '';
			const own = cards.filter((c) => c.type === 'cameras').map((c) => c.config);
			const [registry, devices, only] = [ha.registry, ha.devices, config.cameraOnly];
			return JSON.stringify(untrack(() => watchedCameras(own, ha.ids().filter((id) => domainOf(id) === 'camera'), (id) => ha.get(id), registry, devices, only)));
		});
		const cameras = $derived((eyes ? JSON.parse(eyes) : []) as ReturnType<typeof watchedCameras>);
		const parts = $derived(new Map(cameras.flatMap((c) => c.parts.map(([kind, id]) => [id, { kind, name: c.name }] as [string, { kind: Sight; name: string }]))));
		$effect(() => {
			if (!parts.size || (!ha.demo && ha.status !== 'ready')) return;
			const minutes = Math.max(1, Number(config.cameraMinutes ?? 30) || 30);
			let alive = true;
			void untrack(() => this.recall(parts, minutes)).then(() => alive && look());
			return () => (alive = false);
		});

		let timer = 0;
		const look = () => {
			timer = 0;
			if (!ha.loaded || !app.dash) return;
			const plan = bins && (JSON.parse(bins) as { types: WasteType[]; until?: string });
			const pickups = plan ? nextPickups(this.events, plan.types, plan.until || '10:00', app.now).flatMap((p) => (p.days === undefined ? [] : [{ name: p.type.name, icon: p.type.icon, days: p.days }])) : [];
			const names = new Map(cards.filter((c) => c.config.name).flatMap((c) => [c.config.entity, c.config.state].filter((id): id is string => typeof id === 'string' && id !== '').map((id) => [id, String(c.config.name)] as [string, string])));
			this.own = new Set((config.own ?? []).map((r) => r.entity ?? ''));
			const next = findHints({ all: ha.all(), entry: (id) => ha.registry.get(id), now: new Date(), done: this.done, weather: app.dash.weather, pickups, admin: ha.isAdmin, names, sights: cameras.flatMap((c) => c.parts.flatMap(([, id]) => { const s = this.sights.get(id); return s ? [{ ...s, camera: c.camera, name: c.name }] : []; })), warnings: storm ? outside.data?.warnings : undefined, air: config.air === true ? airNow(cards.find((c) => c.type === 'air')?.config ?? {}) : undefined }, config);
			if (JSON.stringify(next) !== JSON.stringify(this.list)) this.list = next;
			const bad = next.filter((h) => h.level === 'bad').map((h) => h.id + h.stamp);
			if (config.urgent !== false && bad.some((id) => !this.urgent.has(id))) this.alarm++;
			this.urgent = new Set(bad);
			this.cleanPauses();
		};
		$effect(() => {
			// Beim Tippen in den Einstellungen und jede Minute neu
			void [JSON.stringify(config), app.now, this.done, this.events, ha.registry, ha.loaded, ha.isAdmin, bins, eyes, app.language, storm && outside.data];
			untrack(look);
		});
		$effect(() => {
			const stop = ha.onChange((id, before, after) => {
				const part = parts.get(id);
				if (part) {
					const old = this.sights.get(id);
					const next = take(old, part.kind, after);
					if (next) this.sights.set(id, next);
					// Nach dem Verbinden kommen alte Stände, die blinken nicht noch einmal auf
					if (next && next.start !== old?.start && before && !isGone(before) && Date.now() - next.start < 15_000 && config.cameraPop !== false && !app.editing && !(config.hide ?? []).includes(cameras.find((c) => c.parts.some((p) => p[1] === id))?.camera ?? '') && (config.cameraSees ?? SEES).includes(next.kind)) app.say(`${t(SEEN[next.kind])} · ${part.name}`, false, 6000);
				}
				if (timer || !(WATCH.has(domainOf(id)) || part || this.own.has(id)) || before?.state === after.state) return;
				timer = window.setTimeout(look, 1200);
			});
			return () => (stop(), clearTimeout(timer), (timer = 0));
		});
		$effect(() => {
			if (ha.demo || ha.status !== 'ready') return;
			void this.refresh();
			const every = setInterval(() => document.visibilityState === 'visible' && void this.refresh(), 5 * 60_000);
			return () => clearInterval(every);
		});
	}

	/** Beim Öffnen: Was haben die Kameras gerade erst gesehen? Der Zeitpunkt am Sensor genügt nicht, nach einem Neustart von Home Assistant ist er bei allen neu. */
	private async recall(parts: Map<string, { kind: Sight }>, minutes: number) {
		const now = Date.now();
		const sensors = [...parts.keys()].filter((id) => domainOf(id) === 'binary_sensor');
		type Row = { s: string; lu: number };
		const past: Record<string, Row[]> = ha.demo || !sensors.length ? {} : await ha.send<Record<string, Row[]>>({
			type: 'history/history_during_period',
			start_time: new Date(now - minutes * 60_000).toISOString(),
			end_time: new Date(now).toISOString(),
			entity_ids: sensors,
			minimal_response: true,
			no_attributes: true,
			significant_changes_only: false
		}).catch(() => ({}));
		for (const [id, { kind }] of parts) {
			let s: Sighted | undefined;
			for (const row of past[id] ?? []) s = step(s, row.s === 'on', row.lu * 1000, kind);
			const e = ha.get(id);
			if (ha.demo && e?.state === 'off') s = step(undefined, true, Date.parse(e.last_changed), kind);
			if (e) s = take(s, kind, e);
			// Was inzwischen live dazukam, ist neuer
			if (s && s.last >= (this.sights.get(id)?.last ?? 0)) this.sights.set(id, s);
		}
	}

	/** Was andere Geräte schon erledigt haben */
	refresh = async () => {
		if (ha.demo) return;
		const list = await server.done().catch(() => undefined);
		if (list && JSON.stringify(list) !== JSON.stringify(this.done)) this.done = list;
	};
	/** Leerer Stempel: Eintrag entfernen */
	private async note(id: string, stamp: string) {
		const rest = this.done.filter((d) => d.id !== id);
		this.done = stamp ? [{ id, stamp, at: Date.now() }, ...rest] : rest;
		if (ha.demo) return;
		try {
			this.done = await server.markDone(id, stamp);
		} catch (error) {
			app.say((error as Error).message, true);
		}
	}
	finish = (hint: Hint) => this.note(hint.id, hint.stamp);

	/** Läuft die pausierte Heizung wieder, ist die Erinnerung hinfällig */
	private cleanPauses() {
		for (const d of this.done) {
			const state = d.id.startsWith('pause:') ? ha.get(d.id.slice(6))?.state : undefined;
			if (state && !['off', 'unavailable', 'unknown'].includes(state) && Date.now() - d.at > 60_000) void this.note(d.id, '');
		}
	}

	async run(hint: Hint) {
		const b = hint.button;
		if (!b || (b.confirm && !sure(b.confirm))) return;
		if (b.action) return app.run(b.action, hint.ids[0]);
		for (const [service, data, target] of b.call ?? []) if (!(await app.call(service, data, target))) return;
		if (b.pause) {
			await this.note(`pause:${b.pause[0]}`, b.pause[1]);
			app.say(t('Pausiert. Ist das Fenster wieder zu, erinnert HorizonView ans Einschalten.'));
		} else app.say(b.done ? t('Steht auf der Liste') : t('Ausgeführt'));
		if (b.done) await this.finish(hint);
	}

	/** Gerät dauerhaft stumm schalten. Außerhalb des Bearbeitens wird gleich gespeichert. */
	async mute(id: string) {
		app.change((d) => {
			const hints = (d.hints ??= {}) as Config;
			hints.hide = [...new Set([...(hints.hide ?? []), id])];
		});
		if (!app.editing && !(await app.save())) return app.discard();
		app.say(t('Wird nicht mehr gemeldet. Ändern kannst du das in den Einstellungen unter „Hinweise“.'));
	}
}
export const hints = new Hints();
