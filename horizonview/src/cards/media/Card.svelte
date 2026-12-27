<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, isGone, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Buttons from './Buttons.svelte';
	import Particles from '$lib/particles/Particles.svelte';
	import { DEFAULT_IMAGE, idleMode, imageUrl, media, shuffle } from './idle';
	import Pad from './Pad.svelte';
	import { SHOW } from './parts';
	import { watchPlayer } from './player.svelte';
	import Progress from './Progress.svelte';
	import Slides from './Slides.svelte';
	import Volume from './Volume.svelte';

	let { config }: { config: Config } = $props();
	const p = watchPlayer(() => config);
	const show = $derived((config.show ?? SHOW) as string[]);

	/** Ohne Titel kein altes Filmbild, sondern die Hintergründe */
	let pool = $state.raw<string[]>([]);
	const idle = $derived(idleMode(config));
	const rotate = $derived(idle === 'rotate');
	$effect(() => {
		if (!rotate) return;
		let stopped = false;
		void media().then((files) => !stopped && (pool = shuffle(files.map((f) => imageUrl(f.name)))));
		return () => (stopped = true);
	});
	const single = $derived([imageUrl(config.picture || DEFAULT_IMAGE)]);
	const artUrls = $derived(p.art ? [p.art] : undefined);
	const urls = $derived(artUrls ?? (rotate ? pool : idle === 'single' ? single : []));
	/** 0: kein Rand, 1: alles unscharf. Ein Cover steht vorn, dahinter liegen nur seine Farben. */
	const blur = $derived(p.cover ? 1 : Math.min(100, Math.max(0, Number(config.blur ?? 0))) / 100);

	const logo = $derived(p.program?.logo && config.icons !== false ? ha.url(`${String(config.logos || '/local/streamlogos/').replace(/\/?$/, '/')}${p.program.logo}`) : undefined);
	let broken = $state<string[]>([]);
	const usable = (url: string | undefined) => (url && !broken.includes(url) ? url : undefined);
	const filmLogo = $derived(usable(p.film.logo));
	const appLogo = $derived(usable(logo));
	const coverUrl = $derived(show.includes('cover') ? usable(p.cover) : undefined);
	const slider = $derived(config.volumeStyle === 'slider');
	/** Fernbedienung liegt über der Karte */
	let pad = $state(false);
	const LABELS: Record<string, string> = { playing: 'Wiedergabe', paused: 'Pausiert', buffering: 'Lädt', idle: 'Bereit' };
	const words = $derived(p.facts.filter((f) => !f.badge));
	const badges = $derived(p.facts.filter((f) => f.badge));
	const more = () => app.more('media', config);
	const VALUES = ['media_title', 'media_series_title', 'media_season', 'media_episode', 'media_artist', 'media_channel', 'media_content_type', 'media_year', 'year', 'client', 'device_name', 'app_name', 'app_id', 'source', 'dynamic_range', 'video_range_type', 'video_codec', 'supported_features'];
</script>

{#if !p.now}
	<div class="media"><div class="empty"><Icon name="mdi:speaker" />{t('Wähle einen Fernseher oder Lautsprecher')}</div></div>
{:else}
	<div class={['media', { covered: p.cover, off: p.off }]} style:--accent={p.tint}>
		<div class="back">{#if !p.art && idle === 'eye'}<Particles fx={config.fx} />{:else}<Slides {urls} {blur} />{/if}</div>
		<div class="shade"></div>
		{#if p.off}
			<div class="row idle">
				<button class="text grow" onclick={more}><h2>{t('Aus')}</h2><small class="cut">{p.now.name}</small></button>
				{#if show.includes('on') && p.canOn}<button class="round" aria-label={t('Einschalten')} title={t('Einschalten')} onclick={() => p.power(true)}><Icon name="mdi:power" /></button>{/if}
			</div>
		{:else}
			<div class="top">
				<button class="origin" onclick={more}>
					{#if appLogo}<img class="brand" src={appLogo} alt={p.program?.name} onerror={() => broken.push(appLogo)} />{:else if p.program}<b class="cut">{p.program.name}</b>{/if}
					{#if p.device}<span class={['cut', { second: p.program }]}>{p.device}</span>{/if}
				</button>
				<span class="grow"></span>
				{#if show.includes('remote') && p.remote}<button class="origin remote" aria-label={t('Fernbedienung')} title={t('Fernbedienung')} onclick={() => (pad = true)}><Icon name="mdi:remote" size={17} /><span class="wide-only">{t('Fernbedienung')}</span></button>{/if}
				{#if show.includes('off') && p.canOff}<button class="round s power" aria-label={t('Ausschalten')} title={t('Ausschalten')} onclick={() => p.power(false)}><Icon name="mdi:power" /></button>{/if}
			</div>
			<button class="row main" onclick={more}>
				{#if coverUrl}<img class="cover" src={coverUrl} alt="" onerror={() => broken.push(coverUrl)} />{/if}
				<span class="text grow">
					<span class={['mood', { playing: p.playing }]}><span class="beat" aria-hidden="true"><i></i><i></i><i></i><i></i></span>{t(LABELS[p.mood ?? ''] ?? 'Aktiv')}</span>
					{#if p.title && filmLogo}<img class="film" src={filmLogo} alt={p.a.media_series_title || p.title} onerror={() => broken.push(filmLogo)} /><span class="name cut">{p.a.media_series_title || p.title}</span>
					{:else}<h2 class={['title', { long: (p.title || '').length > 19 }]}>{p.title || p.program?.name || p.now.name}</h2>{/if}
					{#if p.line}<span class="cut line-two">{p.line}</span>{/if}
					{#if !p.title}<span class="state cut">{p.now.last_changed && !isGone(p.entity) ? t('{state} seit {time}', { state: t('An'), time: clock(new Date(p.now.last_changed)) }) : stateText(p.entity)}{#if p.program} · {t('Kein Titel übermittelt')}{/if}</span>{/if}
					{#if show.includes('facts') && (p.live || p.facts.length)}<span class="facts">{#if words.length}<span>{#each words as f, i (f.text)}{i ? ' · ' : ''}{#if f.icon}<Icon name={f.icon} size={14} />&#8202;{/if}{f.text}{/each}</span>{/if}{#if p.live}<b class="live">{t('Live')}</b>{/if}{#each badges as f (f.text)}<b>{f.text}</b>{/each}</span>{/if}
				</span>
			</button>
			{#if show.includes('progress')}<div class="time"><Progress {p} above ends={show.includes('ends')} /></div>{/if}
			<div class="controls">
				<Buttons {p} modes={show.includes('modes')} jump={show.includes('jump')} />
				{#if show.includes('volume')}<div class={['sound', { wide: slider }]}><Volume {p} {slider} /></div>{/if}
			</div>
			{#if pad && p.remote}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="pad" onkeydown={(e) => e.key === 'Escape' && (pad = false)}><Pad {p} /><button class="round s close" aria-label={t('Schließen')} onclick={() => (pad = false)}><Icon name="mdi:close" /></button></div>
			{/if}
		{/if}
		{#if config.attributes}<dl><dt>entity</dt><dd>{p.now.entity} · {p.entity?.state}{#if p.source} · {p.source.entity_id} · {p.source.state}{/if}</dd>{#each VALUES.filter((k) => p.a[k] !== undefined && p.a[k] !== null && p.a[k] !== '') as k (k)}<dt>{k}</dt><dd>{p.a[k]}</dd>{/each}</dl>{/if}
	</div>
{/if}

<style>
	.media {
		--fg: #fff;
		--dim: #dfe6ef;
		--box: #edf8ff17;
		--hover: #ffffff33;
		--accent: var(--bright, #87ffe1);
		--on-accent: #04211e;
		--rail: #252b3a;
		--glow: #1c3a4d;
		--edge: clamp(14px, 3.6cqw, 40px);
		--key: clamp(38px, 5.6cqw, 54px);
		color: #fff;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-height: 240px;
		flex: 1;
		padding: clamp(14px, 2.7cqw, 32px) var(--edge) clamp(14px, 3cqw, 36px);
		border-radius: var(--round);
		background: radial-gradient(ellipse at 78% 20%, var(--glow), transparent 60%), #091119;
	}
	:global(.world) .media {
		--glow: color-mix(in srgb, var(--bright) 25%, #081325);
	}
	.back,
	.shade {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		overflow: hidden;
	}
	.shade {
		background:
			linear-gradient(90deg, #030912ed, transparent 71%),
			linear-gradient(0deg, #060b14 1%, #050a12b8 24%, transparent 68%);
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px #ffffff20;
	}
	/* Das Auge rückt neben den Text */
	.media:not(.off) .back > :global(.stage) {
		transform: translateX(17%);
	}
	.covered .shade {
		background: linear-gradient(90deg, #030912d9, #0309127a);
	}
	.off .shade {
		background: linear-gradient(0deg, #05070fcc, transparent 60%);
	}
	.media :global(:is(.round, .origin)) {
		border: 1px solid #ffffff1f;
	}
	.media :global(.round.on) {
		border: 0;
		box-shadow: 0 0 30px color-mix(in srgb, var(--accent) 22%, transparent);
	}
	.media .controls :global(.round) {
		width: var(--key);
		height: var(--key);
	}
	.media .controls :global(.round.on) {
		width: calc(var(--key) * 1.32);
		height: calc(var(--key) * 1.32);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.origin,
	.power {
		height: clamp(34px, 4.7cqw, 46px);
		background: #060d19a3;
	}
	.power {
		width: clamp(34px, 4.7cqw, 46px);
	}
	.origin {
		display: flex;
		align-items: center;
		gap: 11px;
		min-width: 0;
		padding: 0 15px;
		border-radius: 40px;
		font-size: clamp(12px, 1.5cqw, 15px);
		font-weight: 650;
	}
	.origin b {
		font-size: 1.2em;
		font-weight: 800;
		letter-spacing: -0.03em;
	}
	.remote {
		flex: none;
		gap: 8px;
	}
	.remote:hover,
	.origin:hover {
		background: #1b2636c9;
	}
	.second {
		padding-left: 11px;
		border-left: 1px solid #ffffff40;
		color: #e3e7ed;
	}
	/* Die Logos sind mal bunt, mal schwarz. Weiß ist auf jedem Bild lesbar. */
	.brand {
		max-width: 84px;
		height: 1.5em;
		object-fit: contain;
		filter: brightness(0) invert(1);
	}
	.mood {
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--accent);
		font-size: clamp(10px, 1.25cqw, 13px);
		font-weight: 800;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	/* Tanzende Balken, solange etwas läuft */
	.beat {
		display: flex;
		align-items: center;
		gap: 3px;
		height: 15px;
	}
	.beat i {
		width: 3px;
		height: 100%;
		border-radius: 3px;
		background: currentColor;
		transform: scaleY(0.35);
	}
	.beat i:nth-child(2) {
		transform: scaleY(0.9);
	}
	.beat i:nth-child(3) {
		transform: scaleY(0.6);
	}
	.playing i {
		animation: beat 0.86s ease-in-out infinite alternate;
	}
	.playing i:nth-child(2) {
		animation-delay: -0.4s;
	}
	.playing i:nth-child(3) {
		animation-delay: -0.6s;
	}
	.playing i:nth-child(4) {
		animation-delay: -0.25s;
	}
	@keyframes beat {
		from {
			transform: scaleY(0.25);
		}
		to {
			transform: scaleY(1);
		}
	}
	:global(.low) .playing i {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.playing i {
			animation: none;
		}
	}
	.row {
		display: flex;
		align-items: center;
		gap: clamp(14px, 3cqw, 28px);
		min-width: 0;
	}
	.main {
		flex: 1;
	}
	.idle {
		margin-top: auto;
	}
	.text {
		display: grid;
		gap: clamp(4px, 0.9cqw, 9px);
		justify-items: start;
		min-width: 0;
	}
	.text > * {
		max-width: 100%;
	}
	h2 {
		font-size: clamp(26px, 6cqw, 76px);
		font-weight: 800;
		line-height: 1.09;
		letter-spacing: -0.045em;
		text-shadow: 0 3px 22px #0006;
	}
	.idle h2 {
		font-size: 26px;
	}
	.title {
		max-width: 82%;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		overflow-wrap: anywhere;
		padding-bottom: 0.08em;
	}
	.title.long {
		font-size: clamp(20px, 3.7cqw, 48px);
	}
	.covered .title {
		max-width: 100%;
	}
	.line-two,
	.state,
	.facts {
		font-size: clamp(12.5px, 1.6cqw, 17px);
		font-weight: 600;
		color: var(--dim);
	}
	.cover {
		flex: none;
		width: clamp(84px, 19cqw, 210px);
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 16px;
		box-shadow: 0 10px 34px #000a;
	}
	.film {
		max-width: min(46cqw, 78%);
		max-height: clamp(60px, 14cqw, 170px);
		object-fit: contain;
		object-position: left center;
		filter: drop-shadow(0 2px 10px #000a);
	}
	/* Der Name steht nur da, wenn für den Schriftzug kein Platz ist */
	.name {
		display: none;
		font-size: 15px;
		font-weight: 750;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px 9px;
	}
	.facts :global(svg) {
		display: inline;
		vertical-align: -2px;
	}
	.facts b {
		padding: 1px 6px;
		border: 1px solid #ffffff55;
		border-radius: 5px;
		font-size: 0.82em;
		white-space: nowrap;
	}
	.facts .live {
		border-color: transparent;
		background: #d3263a;
	}
	.controls {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 9px 18px;
	}
	.sound {
		display: flex;
		align-items: center;
		margin-left: auto;
		min-width: 0;
		padding: 4px;
		border: 1px solid #ffffff21;
		border-radius: 40px;
		background: #0a121d8c;
	}
	.media .sound :global(.round) {
		width: calc(var(--key) * 0.82);
		height: calc(var(--key) * 0.82);
		border: 0;
	}
	.sound.wide {
		flex: 1 1 170px;
		max-width: 290px;
		padding-right: 14px;
	}
	.sound:not(:has(*)) {
		display: none;
	}
	.pad {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: grid;
		place-items: center;
		background: #050d19e6;
		backdrop-filter: blur(20px);
		border-radius: inherit;
	}
	.close {
		position: absolute;
		top: 14px;
		right: 14px;
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 1px 12px;
		font-size: 11px;
		max-height: 110px;
		overflow: auto;
	}
	dt {
		color: var(--dim);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	@container (max-width: 520px) {
		.wide-only {
			display: none;
		}
		.remote {
			padding: 0 11px;
		}
	}
	@container (max-width: 430px) {
		.shade {
			background:
				linear-gradient(0deg, #040b15 10%, #040914c7 38%, transparent 78%),
				linear-gradient(90deg, #040a15ac, transparent 95%);
		}
		.title {
			max-width: 100%;
		}
		.media :global(.mode) {
			display: none;
		}
		.controls :global(.buttons) {
			flex: 1;
			justify-content: space-between;
			max-width: 330px;
		}
		.sound,
		.sound.wide {
			flex: 1 1 100%;
			max-width: none;
			margin: 0;
		}
		.sound :global(.volume),
		.sound :global(.level) {
			flex: 1;
		}
		.sound.wide :global(.level) {
			flex: none;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	/* `clip` statt `hidden`: sonst merkt die Karte nicht, dass etwas nicht passt */
	:global([data-fit]) .media {
		overflow: clip;
		min-height: auto;
	}
	:global([data-fit~='1']) .media {
		--key: 36px;
		gap: 5px;
		padding: 12px clamp(14px, 3cqw, 24px);
	}
	:global([data-fit~='1']) h2,
	:global([data-fit~='1']) .title.long {
		font-size: clamp(19px, 3.6cqw, 27px);
	}
	:global([data-fit~='1']) .title {
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}
	:global([data-fit~='1']) .text {
		gap: 2px;
	}
	:global([data-fit~='1']) .film {
		max-height: 46px;
	}
	:global([data-fit~='1']) .cover {
		width: 74px;
	}
	:global([data-fit~='1']) :is(.origin, .power) {
		height: 32px;
	}
	:global([data-fit~='2']) .media {
		--key: 30px;
		gap: 3px;
		padding: 8px 14px;
	}
	:global([data-fit~='2']) :is(.facts, .state, .mood) {
		display: none;
	}
	:global([data-fit~='2']) h2,
	:global([data-fit~='2']) .title.long {
		font-size: 16px;
	}
	:global([data-fit~='2']) .film {
		max-height: 30px;
	}
	:global([data-fit~='2']) .cover {
		width: 44px;
		border-radius: 10px;
	}
	:global([data-fit~='2']) :is(.origin, .power) {
		height: 26px;
	}
	:global([data-fit~='2']) .power {
		width: 26px;
	}
	:global([data-fit~='2']) .sound {
		padding: 1px;
	}
	:global([data-fit~='2']) .pad :global(.keys) {
		grid-template-columns: repeat(3, 38px);
		gap: 5px;
	}
	:global([data-fit~='2']) .pad :global(.keys .round) {
		width: 38px;
		height: 38px;
	}
	@container (max-width: 430px) {
		:global([data-fit~='1']) .media :global(.jump) {
			display: none;
		}
		:global([data-fit~='1']) .controls {
			flex-wrap: nowrap;
		}
		:global([data-fit~='1']) .controls :global(.buttons) {
			flex: none;
			gap: 6px;
		}
		:global([data-fit~='1']) .sound {
			flex: 0 1 auto;
			margin-left: auto;
		}
	}
	@container (max-width: 350px) {
		:global([data-fit~='1']) .controls {
			flex-wrap: wrap;
		}
	}
	/* Nur noch eine Zeile: Titel und Knöpfe nebeneinander */
	:global([data-fit~='3']) .media {
		flex-direction: row;
		align-items: center;
		gap: 12px;
	}
	:global([data-fit~='3']) .row {
		flex: 1;
		margin: 0;
		gap: 10px;
	}
	:global([data-fit~='3']) .controls :global(.buttons) {
		flex: none;
	}
	:global([data-fit~='3']) .name {
		display: block;
	}
	:global([data-fit~='3']) .cover {
		width: 38px;
		border-radius: 8px;
	}
	:global([data-fit~='3']) :is(.top, .time, .sound, .film, dl),
	:global([data-fit~='3']) .media :global(:is(.mode, .jump)) {
		display: none;
	}
	:global([data-fit~='4']) :is(.cover, .line-two) {
		display: none;
	}
</style>
