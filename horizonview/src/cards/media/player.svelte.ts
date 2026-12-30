import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { domainOf, nameOf, number } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { activeSource, appOf, companion, isOff, receiverOf, receiverOff, titleOf, type AppInfo } from './apps';
import { artworkQuery, findArtwork, type Artwork } from './artwork.svelte';
import { can, CAN, factsOf, isLive, isMusic, lengthOf, lineOf, deviceOf } from './info';
import { matesOf } from '../device';
import { commandCall, extraKeys, keyCall, ownKey, targetOf, type Key, type OwnKey } from './remotes';
import { titleFrom, TITLE_COMMAND, twinOf } from './stick';
import { tintOf } from './tint';

/** Was das Gerät ist, falls es keine App meldet */
const KINDS: Record<string, AppInfo | undefined> = { spotify: appOf({ app_name: 'Spotify' }), jellyfin: appOf({ app_name: 'Jellyfin' }), playstation: { name: 'PlayStation', logo: '', icon: 'mdi:sony-playstation' }, skyq: { name: 'Sky Q', logo: '', icon: 'mdi:satellite-variant' } };

/** Von Hand gewähltes Gerät, für Karte und Fenster gemeinsam. Gilt, bis es ausgeht. */
const picked = new SvelteMap<string, string>();

/** Was gerade läuft und wie man es steuert. Karte und Fenster benutzen dasselbe. */
export function watchPlayer(config: () => Config) {
	const c = $derived(config());
	const sources = $derived(((c.sources ?? []) as Config[]).filter((s) => s.entity).map((s) => {
		const { state, attributes, last_changed } = ha.get(s.entity) ?? {};
		return { entity: s.entity as string, audio: s.audio as string | undefined, kind: s.kind as string | undefined, status: s.status as string | undefined, remote: s.remote as string | undefined, brand: s.brand as string | undefined, keys: s.keys as OwnKey[] | undefined, name: (s.name as string) || nameOf(ha.get(s.entity), s.entity), state, attributes, last_changed };
	}));
	const key = $derived(sources.map((s) => s.entity).join());
	const usual = $derived(c.fixed ? (sources.find((s) => s.entity === c.source) ?? sources[0]) : activeSource(sources, c.source));
	const chosen = $derived(sources.find((s) => s.entity === picked.get(key)));
	/** Nach einem Tastendruck zwei Minuten beim Gerät bleiben, sonst wäre nach „Pause“ oft ein anderes da */
	let held = $state<string>();
	let letGo = 0;
	const kept = $derived(c.fixed ? undefined : sources.find((s) => s.entity === held && !isOff(s.state)));
	const now = $derived(chosen && !isOff(chosen.state) ? chosen : (kept ?? usual));
	// Ausgegangen: Beim nächsten Einschalten wählt die Karte wieder selbst
	$effect(() => {
		if (chosen && isOff(chosen.state)) picked.delete(key);
	});
	const player = $derived(ha.get(now?.entity));
	/** Läuft Skyfin oder Jellyfin, weiß der Medienserver mehr als der Fernseher: Titel, Laufzeit, Bild */
	const server = $derived(companion(player, now?.name, () => ha.ids().filter((id) => id.startsWith('media_player.')).map((id) => ha.get(id))));
	const e = $derived(server ?? player);
	/** Derselbe Stick über ADB, der kennt im Gegensatz zu „Android TV Remote“ Wiedergabe und Pause */
	const twin = $derived(twinOf(player, ha.get(now?.status), () => ha.ids().filter((id) => id.startsWith('media_player.')).map((id) => ha.get(id))));
	const own = $derived<Record<string, any>>(server ? { ...player?.attributes, ...server.attributes } : (player?.attributes ?? {}));
	const read = $derived(titleOf(own) || c.titles === false ? '' : titleFrom(twin?.attributes.adb_response, own.app_id));
	const a = $derived(read ? { ...own, media_title: read } : own);
	const volumeId = $derived((c.volume || now?.audio || now?.entity) as string | undefined);
	const receiver = $derived(receiverOf(c.receiver, volumeId, (id) => Boolean(ha.get(id))));
	const off = $derived(isOff(player?.state) || Boolean(receiver && receiver !== now?.entity && receiverOff(ha.get(receiver)?.state)));

	const program = $derived(appOf(a) ?? KINDS[now?.kind ?? '']);
	const title = $derived(off ? '' : titleOf(a));
	const music = $derived(isMusic(a));

	/** Filmbild, Schriftzug und Angaben zum Film */
	const query = $derived(title ? artworkQuery(a, now?.kind === 'playstation' ? 'playstation' : now?.entity) : undefined);
	const wanted = $derived(query ? [query.kind, query.title, query.year].join('|') : '');
	let film = $state.raw<Artwork>({});
	$effect(() => {
		film = {};
		const q = untrack(() => query);
		if (!wanted || !q) return;
		let stopped = false;
		void findArtwork(q).then((found) => !stopped && (film = found));
		return () => (stopped = true);
	});
	/** Schriftzug zum Film: der gefundene, sonst der von Skyfin */
	const lettering = $derived(film.logo ?? (title && !music && c.art !== false ? ha.url(a.logo_url) : undefined));
	const wide = $derived(title && !music && c.art !== false ? (ha.url(a.backdrop_url) ?? film.picture) : undefined);
	const cover = $derived(title && !wide && c.art !== false ? ha.url(a.entity_picture_local ?? a.entity_picture ?? a.media_image_url ?? a.image_url) : undefined);
	const art = $derived(wide ?? cover);

	let tint = $state<string>();
	$effect(() => {
		tint = undefined;
		if (!art || !c.tint) return;
		let stopped = false;
		void tintOf(art).then((color) => !stopped && (tint = color));
		return () => (stopped = true);
	});

	/** Laufzeit: HA meldet die Stelle nur bei Änderungen, dazwischen zählt die Karte selbst */
	let at = $state(Date.now());
	const length = $derived(title ? lengthOf(a) : 0);
	const PLAYS = ['playing', 'paused', 'buffering'];
	const status = $derived(server?.state ?? (PLAYS.includes(player?.state ?? '') ? player!.state : (twin?.state ?? player?.state)));
	/** Der Stick antwortet oft erst nach 10 Sekunden. Bis dahin gilt, was gedrückt wurde. */
	let wish = $state<string>();
	/** Als Text, sonst zählte jede Meldung irgendeines Geräts als Antwort */
	const settled = $derived([now?.entity, own.app_id, status].join());
	$effect(() => {
		if (settled) wish = undefined;
	});
	const mood = $derived(wish ?? status);
	const playing = $derived(mood === 'playing');
	$effect(() => {
		if (!playing || !length) return;
		at = Date.now();
		const timer = setInterval(() => (at = Date.now()), 1000);
		return () => clearInterval(timer);
	});
	const position = $derived.by(() => {
		if (!length) return undefined;
		const passed = status === 'playing' ? (at - Date.parse(a.media_position_updated_at ?? e!.last_updated)) / 1000 : 0;
		return Math.min(length, Math.max(0, (a.media_position ?? (a.position_ticks ?? 0) / 1e7) + (passed || 0)));
	});

	/** Der Medienserver kann oft spulen und mischen, der Fernseher nicht */
	const who = (what: keyof typeof CAN) => [server, player].find((x) => x && can(x.attributes, what) && x.attributes.supports_remote_control !== false)?.entity_id;
	const call = (name: string, data = {}, id = now?.entity) => app.call(`media_player.${name}`, data, { entity_id: id });

	/** Lautstärke über das Gerät, den Verstärker oder einen eigenen Regler */
	const sound = $derived(ha.get(volumeId));
	const dial = $derived(Boolean(volumeId && !volumeId.startsWith('media_player.')));
	const level = $derived(dial ? Number(sound?.state) : (sound?.attributes.volume_level ?? NaN) * 100);
	const range = $derived(dial ? { min: Number(sound?.attributes.min ?? 0), max: Number(sound?.attributes.max ?? 100), step: Number(sound?.attributes.step ?? 1) } : { min: 0, max: 100, step: 1 });
	/** Manche Fernseher verraten ihre Lautstärke nicht, lauter und leiser geht trotzdem */
	const steps = $derived(!dial && Number.isNaN(level) && sound?.attributes.supported_features !== undefined && can(sound.attributes, 'step'));
	let pending = $state<number>();
	let release = 0;
	const loud = $derived(pending ?? level);
	/** Stumm schaltet der Verstärker, auch wenn seine Lautstärke über einen eigenen Regler geht */
	const mutes = $derived(dial ? (receiver && ha.get(receiver)?.attributes.is_volume_muted !== undefined ? receiver : undefined) : can(sound?.attributes, 'mute') ? volumeId : undefined);
	const muted = $derived(Boolean(ha.get(mutes)?.attributes.is_volume_muted));
	async function setVolume(value: number) {
		pending = value;
		clearTimeout(release);
		if (dial) await app.call(`${domainOf(volumeId!)}.set_value`, { value }, { entity_id: volumeId });
		else await call('volume_set', { volume_level: value / 100 }, volumeId);
		release = window.setTimeout(() => (pending = undefined), 1500);
	}
	function turn(by: number) {
		if (steps) return void call(by > 0 ? 'volume_up' : 'volume_down', {}, volumeId);
		if (!sound || Number.isNaN(loud)) return;
		pending = Math.min(range.max, Math.max(range.min, Number((loud + by * (dial ? range.step : 3)).toFixed(2))));
		clearTimeout(release);
		// Mehrfaches Tippen ergibt einen Befehl
		release = window.setTimeout(() => void setVolume(pending!), 300);
	}

	/** Eigenes Skript, eigene Szene oder ein Schalter statt des Geräts */
	function run(id: string, on: boolean) {
		if (['script', 'scene', 'button', 'input_button'].includes(domainOf(id))) return app.toggle(id);
		return app.call(`homeassistant.turn_${on ? 'on' : 'off'}`, {}, { entity_id: id });
	}
	const canOn = $derived(Boolean(c.turnOn || (player && player.state !== 'unavailable' && can(a, 'on'))));
	const canOff = $derived(Boolean(c.turnOff || can(a, 'off')));
	function power(on: boolean) {
		const own = on ? c.turnOn : c.turnOff;
		if (own) return void run(own, on);
		if (on && receiver && receiver !== now?.entity && receiverOff(ha.get(receiver)?.state)) void call('turn_on', {}, receiver);
		if (isOff(player?.state) === on) void call(on ? 'turn_on' : 'turn_off');
	}

	/** Fernbedienung: selbst gewählt oder am Gerät gefunden */
	const target = $derived(targetOf(player, twin, now ?? {}, { entry: (id) => ha.registry.get(id), mates: (id) => matesOf(id, ha.registry), has: (id) => Boolean(ha.get(id)) }));
	const ownKeys = $derived(now?.keys ?? []);
	const has = (key: Key) => Boolean(ownKey(ownKeys, key) || keyCall(target, key));
	function pressOwn(own: OwnKey) {
		if (own.entity) return void run(own.entity, ha.get(own.entity)?.state !== 'on');
		const to = own.command ? commandCall(target, own.command, own.device) : undefined;
		if (to) void app.call(to[0], to[1], { entity_id: to[2] });
	}
	function press(key: Key) {
		const own = ownKey(ownKeys, key);
		if (own) return pressOwn(own);
		const to = keyCall(target, key);
		if (to) void app.call(to[0], to[1], { entity_id: to[2] });
	}
	/** Nach einem Tastendruck nicht auf die nächste Abfrage von Home Assistant warten */
	let asks: number[] = [];
	function ask() {
		asks.forEach(clearTimeout);
		if (twin) asks = [1500, 5000, 12_000].map((ms) => window.setTimeout(() => (ms > 9000 ? (wish = undefined) : twin && void ha.quiet('homeassistant.update_entity', {}, { entity_id: twin.entity_id }).catch(() => {})), ms));
		else asks = [window.setTimeout(() => (wish = undefined), 12_000)];
	}
	/** Manche Apps, z. B. waipu, geben ihren Titel nur dem Stick selbst preis */
	const reads = $derived(c.titles !== false && !off && !server && !titleOf(player?.attributes) && twin && PLAYS.includes(twin.state) ? `${twin.entity_id} ${own.app_id}` : '');
	$effect(() => {
		if (!reads) return;
		const [id] = reads.split(' ');
		const look = () => !document.hidden && void ha.quiet('androidtv.adb_command', { command: TITLE_COMMAND }, { entity_id: id }).catch(() => {});
		const first = setTimeout(look, 1500);
		const timer = setInterval(look, 30_000);
		return () => (clearTimeout(first), clearInterval(timer));
	});

	return {
		get sources() { return sources; },
		get now() { return now; },
		get entity() { return e; },
		get a() { return a; },
		get off() { return off; },
		get program() { return program; },
		get title() { return title; },
		get line() { return title ? lineOf(a, Boolean(lettering && a.media_series_title)) : ''; },
		get device() {
			const place = deviceOf(a, now?.name ?? '', title);
			return place.toLowerCase() === program?.name.toLowerCase() ? '' : place;
		},
		/** Von hier kommt „läuft“ und „Pause“, wenn es das Gerät selbst nicht weiß */
		get source() { return twin === player ? undefined : twin; },
		get facts() { return factsOf(a, film.info, (n) => number(n, 1)); },
		get film() { return { ...film, logo: lettering }; },
		get wide() { return wide; },
		get cover() { return cover; },
		get art() { return art; },
		get tint() { return tint; },
		get music() { return music; },
		get playing() { return playing; },
		/** Zustand für die Anzeige */
		get mood() { return mood; },
		/** Das Gerät verrät nicht, ob es läuft oder pausiert */
		get unsure() { return !PLAYS.includes(mood ?? ''); },
		get live() { return !off && isLive(a); },
		get length() { return length; },
		get position() { return position; },
		get ends() { return playing && !music && position !== undefined ? new Date(at + (length - position) * 1000) : undefined; },
		get receiver() { return receiver; },
		get sound() { return sound; },
		get dial() { return dial; },
		get range() { return range; },
		get loud() { return loud; },
		get steps() { return steps; },
		get unit() { return dial ? (sound?.attributes.unit_of_measurement ?? '') : '%'; },
		get mutes() { return mutes; },
		get muted() { return muted; },
		get canOn() { return canOn; },
		get canOff() { return canOff; },
		can: (what: keyof typeof CAN) => Boolean(who(what)),
		/** Knöpfe gehen ans Gerät selbst, der Medienserver springt nur ein */
		transport: (what: 'previous' | 'pause' | 'next') => {
			if (what === 'pause' && PLAYS.includes(mood ?? '')) wish = playing ? 'paused' : 'playing';
			held = now?.entity;
			if (what === 'pause') ask();
			clearTimeout(letGo);
			letGo = window.setTimeout(() => (held = undefined), 120_000);
			return call({ previous: 'media_previous_track', pause: 'media_play_pause', next: 'media_next_track' }[what], {}, [player, server].find((x) => x && can(x.attributes, what))?.entity_id);
		},
		call,
		/** Das Gerät, das die Karte sowieso zeigen würde, hebt die Wahl wieder auf */
		pick: (entity: string) => {
			held = undefined;
			void (entity !== usual?.entity ? picked.set(key, entity) : picked.delete(key));
		},
		get remote() { return !off && (has('ok') || has('up') || has('back') || extraKeys(ownKeys).length > 0); },
		/** Eigene Tasten, die zusätzlich da sind */
		get extras() { return extraKeys(ownKeys); },
		ownFor: (key: Key) => ownKey(ownKeys, key),
		has,
		press,
		pressOwn,
		jump: (seconds: number) => (length ? call('media_seek', { seek_position: Math.min(length, Math.max(0, (position ?? 0) + seconds)) }, who('seek')) : press(seconds < 0 ? 'rewind' : 'forward')),
		seek: (seconds: number) => call('media_seek', { seek_position: seconds }, who('seek')),
		shuffle: () => call('shuffle_set', { shuffle: !a.shuffle }, who('shuffle')),
		repeat: () => call('repeat_set', { repeat: { off: 'all', all: 'one' }[String(a.repeat ?? 'off')] ?? 'off' }, who('repeat')),
		mute: () => call('volume_mute', { is_volume_muted: !muted }, mutes),
		setVolume,
		turn,
		power
	};
}
export type Watched = ReturnType<typeof watchPlayer>;
