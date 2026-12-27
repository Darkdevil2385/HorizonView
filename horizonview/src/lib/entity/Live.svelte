<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import Camera from './Camera.svelte';
	import { hls, live, waysOf, webrtc, WHY, type Player, type Way } from './live';

	/** Livebild. Bis es läuft, oder wenn die Kamera keines liefert, zeigen Standbilder das Geschehen. */
	let { id, fit = 'contain', on = true, every, controls = false }: { id: string; fit?: 'cover' | 'contain'; /** Aus: nur Standbilder */ on?: boolean; /** Abstand der Standbilder, solange nichts live ist */ every?: number; /** Ton und Vollbild */ controls?: boolean } = $props();
	let box = $state<HTMLElement>();
	/** Beide Wege haben ihr eigenes Bild: so wechselt es ohne Lücke */
	let direct = $state<HTMLVideoElement>();
	let film = $state<HTMLVideoElement>();
	let way = $state<Way>();
	let why = $state<string>();
	let explain = $state(false);
	let muted = $state(true);
	let heard = $state(false);
	const sound = $derived(way === 'hls' || heard);
	let near = $state(false);
	let shown = $state(document.visibilityState === 'visible');
	const streams = $derived(Boolean(Number(ha.get(id)?.attributes.supported_features) & 2) && ha.get(id)?.state !== 'unavailable' && !ha.demo);
	/** Nur wenn es jemand sieht: das schont Kamera, Netz und Akku */
	const wanted = $derived(on && streams && near && shown && !app.resting);

	$effect(() => {
		if (!box) return;
		// Kurz weggescrollt oder den Tab gewechselt: deshalb nicht gleich neu verbinden
		let away: ReturnType<typeof setTimeout>;
		const eye = new IntersectionObserver((list) => {
			clearTimeout(away);
			if (list.at(-1)!.isIntersecting) near = true;
			else away = setTimeout(() => (near = false), 4000);
		});
		eye.observe(box);
		let hidden: ReturnType<typeof setTimeout>;
		const change = () => {
			clearTimeout(hidden);
			if (document.visibilityState === 'visible') shown = true;
			else hidden = setTimeout(() => (shown = false), 20_000);
		};
		document.addEventListener('visibilitychange', change);
		return () => {
			clearTimeout(away);
			clearTimeout(hidden);
			eye.disconnect();
			document.removeEventListener('visibilitychange', change);
		};
	});

	function reset(el: HTMLVideoElement) {
		el.srcObject = null;
		el.removeAttribute('src');
		el.load();
	}
	/** Jeder Weg räumt nur sein eigenes Bild weg, der andere läuft vielleicht gerade an */
	const cleared = (player: Player, el: HTMLVideoElement): Player => ({
		...player,
		start(ended) {
			const stop = player.start(ended);
			return () => {
				stop();
				reset(el);
			};
		}
	});
	$effect(() => {
		const [rtc, hlsEl] = [direct, film];
		const camera = id;
		if (!rtc || !hlsEl || !wanted) return;
		return untrack(() => {
			let run: ReturnType<typeof live> | undefined;
			let stopped = false;
			// Älteres Home Assistant kennt die Frage noch nicht, den Film aber schon
			void ha
				.send<{ frontend_stream_types?: string[] }>({ type: 'camera/capabilities', entity_id: camera })
				.then((c) => c.frontend_stream_types ?? [], () => ['hls'])
				.then((types) => {
					if (stopped) return;
					const show = (stream: MediaStream) => {
						if (rtc.srcObject !== stream) rtc.srcObject = stream;
						heard = stream.getAudioTracks().length > 0;
						void rtc.play().catch(() => {});
					};
					run = live(camera, waysOf(types, 'RTCPeerConnection' in window), { web_rtc: cleared(webrtc(camera, ha, show), rtc), hls: cleared(hls(camera, ha, (path) => ha.url(path)!, hlsEl), hlsEl) }, (now, reason) => {
						way = now;
						why = reason;
					});
				});
			// Erst mit Bild zählt es: Manche Kameras schicken nur Ton
			const check = (e: Event) => { const el = e.currentTarget as HTMLVideoElement; if (el.videoWidth > 0 && !el.paused) run?.playing(el === rtc ? 'web_rtc' : 'hls'); };
			const events = ['playing', 'resize', 'timeupdate'];
			for (const el of [rtc, hlsEl]) for (const e of events) el.addEventListener(e, check);
			return () => {
				stopped = true;
				for (const el of [rtc, hlsEl]) for (const e of events) el.removeEventListener(e, check);
				run?.stop();
				way = why = undefined;
				heard = explain = false;
			};
		});
	});

	const canFill = document.fullscreenEnabled || 'webkitEnterFullscreen' in HTMLVideoElement.prototype;
	function fill() {
		if (document.fullscreenElement) void document.exitFullscreen();
		else if (document.fullscreenEnabled) void box?.requestFullscreen().catch(() => {});
		else ((way === 'hls' ? film : direct) as any)?.webkitEnterFullscreen?.();
	}
</script>

<div class="live" bind:this={box}>
	<Camera {id} every={wanted ? Math.min(every ?? 4, 4) : (every ?? 2)} {fit} rest={Boolean(way)} />
	{#if streams}
		<video class={{ playing: way === 'hls' }} bind:this={film} bind:muted style:object-fit={fit} autoplay playsinline></video>
		<video class={{ playing: way === 'web_rtc' }} bind:this={direct} bind:muted style:object-fit={fit} autoplay playsinline></video>
	{/if}
	{#if controls && (way || why)}
		{#if way === 'web_rtc'}<span class="chip now" title={t('Fast ohne Verzögerung')}><i></i>{t('Live')}</span>
		{:else}<button class="chip now" title={way ? t('Einige Sekunden verzögert') : t('Noch kein laufendes Bild')} aria-expanded={explain} onclick={() => (explain = !explain)}>{#if way}<i></i>{t('Live')}<small>{t('leicht verzögert')}</small>{:else}{t('Standbild')}{/if}<Icon name="mdi:information-outline" size={15} /></button>{/if}
		{#if explain && way !== 'web_rtc'}<p class="why">{why ? (WHY[why] ? t(WHY[why]) : t('Der direkte Weg zur Kamera geht nicht: {why}', { why })) : t('Der direkte Weg zur Kamera wird noch versucht. Klappt es, wechselt das Bild von selbst.')}</p>{/if}
		{#if way}<span class="tools">
			{#if sound}<button class="round" aria-label={muted ? t('Ton einschalten') : t('Ton ausschalten')} title={muted ? t('Ton einschalten') : t('Ton ausschalten')} onclick={() => (muted = !muted)}><Icon name={muted ? 'mdi:volume-off' : 'mdi:volume-high'} /></button>{/if}
			{#if canFill}<button class="round" aria-label={t('Vollbild')} title={t('Vollbild')} onclick={fill}><Icon name="mdi:fullscreen" /></button>{/if}
		</span>{/if}
	{/if}
</div>

<style>
	.live {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	video {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		pointer-events: none;
	}
	.playing {
		opacity: 1;
		background: #10151f;
	}
	.now {
		position: absolute;
		top: 12px;
		left: 12px;
		background: #121822b8;
		color: #fff;
		font-size: 11px;
	}
	.now i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #ff5a5a;
	}
	.why {
		position: absolute;
		top: 48px;
		left: 12px;
		max-width: min(340px, calc(100% - 24px));
		padding: 10px 13px;
		border-radius: 14px;
		background: #121822e6;
		color: #fff;
		font-size: 12.5px;
		line-height: 1.4;
	}
	.now small {
		color: #ccd3e0;
	}
	.tools {
		position: absolute;
		right: 12px;
		bottom: 12px;
		display: flex;
		gap: 8px;
	}
	.tools .round {
		background: #121822b8;
		color: #fff;
	}
</style>
