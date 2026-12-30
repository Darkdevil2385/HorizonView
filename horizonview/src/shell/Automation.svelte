<script lang="ts">
	/** Wandpanel-Automatik: Startseite nach Ruhe, Abdunkeln, Befehle aus HA und Kamera-Fenster */
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { assist } from '$lib/assist/assist.svelte';
	import Live from '$lib/entity/Live.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn, nameOf } from '$lib/ha/format';
	import { hints } from '$lib/hints/hints.svelte';
	import { t } from '$lib/i18n';
	import { lengthOf, play } from '$lib/shared/sound';
	import { shared } from '$lib/shared/shared.svelte';
	import { hasTriggered, inTimeRange, popupSeconds } from '$lib/panel';
	import type { Popup } from '$lib/types';
	import { wakeScreen } from '$lib/wake';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import Saver from './Saver.svelte';

	const panel = $derived(app.dash?.panel);
	let lastActivity = Date.now();
	/** Solange der Bewegungsmelder jemanden sieht */
	let lastSeen = 0;
	let dimmed = $state(false);
	let saving = $state(false);
	const saver = $derived(saving || app.saver);
	const night = $derived(inTimeRange(app.now, panel?.nightFrom, panel?.nightTo || '07:00'));
	/** Kurz nach dem Aufwecken: Der Tipp dafür soll nicht auch noch etwas schalten */
	let shield = $state(false);
	let shieldTimer = 0;
	let startedAt = 0;
	$effect(() => {
		if (saver) startedAt = Date.now();
	});
	$effect(() => void ((app.resting = saver || dimmed), (app.dark = dimmed || (saver && night))));
	let popup = $state.raw<Popup>();
	/** 0: bleibt offen */
	let until = $state(0);
	let now = $state(Date.now());
	/** Klingelt, bis es oft genug war oder jemand tippt */
	let ringer = 0;
	let ringing = 0;
	const hush = () => (ringing++, clearInterval(ringer));
	async function ring(p: Popup) {
		hush();
		if (!p.sound) return;
		const mine = ringing;
		await wakeScreen();
		if (mine !== ringing) return;
		let left = Math.min(10, Math.max(1, p.times ?? 2));
		const once = () => {
			play(p.sound!, p.volume ?? 70);
			if (!--left) clearInterval(ringer);
		};
		ringer = window.setInterval(once, lengthOf(p.sound) + 700);
		once();
	}
	$effect(() => hush);
	/** Von Hand geschlossen: dieselbe Kamera kurz nicht erneut öffnen */
	const dismissed = new Map<string, number>();

	/** Ist der Bildschirm am Wandgerät aus, schaltet ihn die Kiosk-App wieder ein */
	const wake = () => (void wakeScreen(), active());
	function active(e?: Event) {
		if (e?.type === 'pointerdown') hush();
		// Die Maus ruht nach dem Klick auf „Jetzt ansehen“ nie ganz
		if (e?.type === 'pointermove' && saver && Date.now() - startedAt < 1200) return;
		lastActivity = Date.now();
		if (!dimmed && !saver) return;
		dimmed = saving = app.saver = false;
		shield = true;
		clearTimeout(shieldTimer);
		shieldTimer = window.setTimeout(() => (shield = false), 450);
	}
	function tick() {
		now = Date.now();
		if (popup && until && now >= until) popup = undefined;
		const idle = (now - lastActivity) / 1000;
		// Wer gerade mit dem Assistenten redet, tippt nicht, ist aber da
		if (assist.phase !== 'idle') lastActivity = now;
		if (app.editing || popup) return;
		if (panel?.wake && isOn(ha.get(panel.wake))) lastSeen = now;
		const alone = (now - Math.max(lastActivity, lastSeen)) / 1000;
		if (panel?.saver && alone >= panel.saver) saving = true;
		if (panel?.dim && alone >= panel.dim) dimmed = true;
		if (panel?.home && idle >= panel.home) {
			const views = app.dash!.views;
			const home = views.find((v) => v.id === panel.homeView) ?? views[0];
			app.panel = undefined;
			if (home && home.id !== app.view?.id) app.go(home.id);
			// Nicht über `active`: das Abdunkeln zählt weiter ab der letzten Berührung
			else document.querySelector('main')?.scrollTo({ top: 0 });
		}
	}
	$effect(() => {
		if (!panel) return;
		lastActivity = Date.now();
		const options = { passive: true, capture: true };
		const inputs = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'];
		for (const type of inputs) window.addEventListener(type, active, options);
		const timer = setInterval(tick, 1000);
		return () => {
			for (const type of inputs) window.removeEventListener(type, active, options);
			clearInterval(timer);
		};
	});

	// Direkt nach (Wieder-)Verbindung kommen nachgeholte Stände, keine neuen Ereignisse
	let settledAt = Number.POSITIVE_INFINITY;
	$effect(() => {
		settledAt = ha.status === 'ready' ? Date.now() + 3000 : Number.POSITIVE_INFINITY;
	});
	$effect(() =>
		ha.onChange((id, before, after) => {
			if (!panel || app.editing || Date.now() < settledAt) return;
			if (id === panel.refresh && hasTriggered(id, before, after)) return location.reload();
			if (id === panel.wake && isOn(after) && !isOn(before)) wake();
			if (id === panel.close && hasTriggered(id, before, after)) {
				popup = undefined;
				app.panel = undefined;
			}
			const hit = panel.popups?.find((p) => p.entity === id && (p.camera || p.sound) && hasTriggered(id, before, after, p));
			if (hit && (dismissed.get(hit.camera ?? hit.entity!) ?? 0) < Date.now()) {
				ring(hit);
				if (!hit.camera) return wake();
				until = Date.now() + popupSeconds(hit.seconds) * 1000;
				now = Date.now();
				// Läuft dieselbe Kamera schon, verlängert sich nur die Zeit
				if (popup?.camera !== hit.camera) popup = hit;
				wake();
			}
		})
	);
	// Rauch, Wasser, Alarm: aufwecken und zeigen. Beim Einrichten nicht dazwischenfunken.
	$effect(() => {
		if (hints.alarm === hints.opened) return;
		hints.opened = hints.alarm;
		untrack(() => {
			if (app.editing) return;
			app.panel = { kind: 'notices' };
			wake();
		});
	});
	// Ein Timer ist abgelaufen: Bildschirmschoner beenden
	const rings = $derived(shared.ringing.length);
	$effect(() => {
		if (rings) untrack(wake);
	});
	// Durchsagen auch über dem Bildschirmschoner lesbar zeigen
	const spoken = $derived(announce.showing.length);
	$effect(() => {
		if (spoken) untrack(wake);
	});
	// Geht nur über https, der Browser gibt die Sperre beim Wegschalten zurück
	$effect(() => {
		if (!panel?.awake || !navigator.wakeLock) return;
		let lock: WakeLockSentinel | undefined;
		let gone = false;
		const hold = async () => {
			if (document.visibilityState !== 'visible') return;
			const next = await navigator.wakeLock.request('screen').catch(() => undefined);
			if (gone) void next?.release();
			else lock = next;
		};
		void hold();
		document.addEventListener('visibilitychange', hold);
		return () => {
			gone = true;
			document.removeEventListener('visibilitychange', hold);
			void lock?.release();
		};
	});
	function dismiss() {
		hush();
		if (popup?.camera) dismissed.set(popup.camera, Date.now() + 30_000);
		popup = undefined;
		active();
	}
</script>

{#if popup?.camera}
	<div class="popup" role="dialog" aria-label={popup.name || nameOf(ha.get(popup.camera), popup.camera)}>
		<div class="between">
			<h2 class="cut">{popup.name || nameOf(ha.get(popup.camera), popup.camera)}</h2>
			<span class="flex">
				{#if until}<button class="btn" onclick={() => (until = 0)}>{t('Offen lassen')} ({Math.max(0, Math.ceil((until - now) / 1000))})</button>{/if}
				<button class="round" aria-label={t('Schließen')} onclick={dismiss}><Icon name="mdi:close" /></button>
			</span>
		</div>
		<div class="picture">{#key popup.camera}<Live id={popup.camera} controls />{/key}</div>
	</div>
{/if}
{#if dimmed || saver || shield}<div class={['cover', { dim: dimmed }]} role="presentation" onpointerdown={(e) => (e.stopPropagation(), e.preventDefault(), active())} onclick={(e) => e.stopPropagation()}>{#if saver && panel}<Saver {panel} {night} />{/if}</div>{/if}

<style>
	.popup {
		position: fixed;
		z-index: 70;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: clamp(14px, calc(var(--vw, 1vw) * 2), 28px);
		background: var(--rail);
	}
	.picture {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		border-radius: var(--round);
	}
	.cover {
		position: fixed;
		inset: 0;
		z-index: 80;
		cursor: none;
	}
	.dim::after {
		content: '';
		position: absolute;
		inset: 0;
		background: #000c;
	}
</style>
