<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, iconOf, nameOf, number, stateText } from '$lib/ha/format';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { soft } from '$lib/ui/soft';
	import { glide } from '$lib/ui/glide';
	import { press } from '$lib/ui/press';
	import Spark from '$lib/ui/Spark.svelte';
	import { levelOf, setLevel } from '$lib/entity/level';
	import { tintOf } from '$lib/entity/light';
	import { glow } from '$lib/frame';
	import { ruleColor } from '$lib/rules';
	import { appOf } from '../media/apps';
	import { theme } from '$lib/theme.svelte';
	import { launch } from './launch.svelte';
	import { active, APP_COLOR, backdrop, effectOf, tapAction, type Logo } from './logic';
	import Quick from './Quick.svelte';
	import { hasCurve, isPill, quickOf, shapeOf, slides } from './shape';

	/** `card`: Was für alle Knöpfe der Karte gilt */
	let { button, card }: { button: Config; card?: Config } = $props();
	const get = (id?: string) => ha.get(id);
	const e = $derived(ha.get(button.entity));
	const on = $derived(active(button, get));
	const tone = $derived(ruleColor(button.rules, get, button.entity) ?? (on ? button.color || (button.app ? APP_COLOR : undefined) : undefined));
	const halo = $derived(glow(tone || (on && effectOf(button)) ? effectOf(button) : '', tone ?? button.color, button.color2));
	const name = $derived(button.name || (button.entity ? nameOf(e, button.entity) : ''));
	const shape = $derived(button.image || button.app ? '' : shapeOf(button, card));
	const curve = $derived(!button.image && !button.app && hasCurve(button) ? (button.curve as string | undefined) : undefined);
	/** Stufenloser Wert, wenn die ganze Kachel der Regler ist */
	const level = $derived(slides(shape) ? levelOf(e) : undefined);
	const quick = $derived(isPill(shape) && !level ? quickOf(e) : undefined);
	/** Wert unter dem Finger. Er bleibt stehen, bis Home Assistant den neuen meldet. */
	let dragged = $state<number>();
	let release = 0;
	const value = $derived(dragged ?? level?.value ?? 0);
	const filled = $derived(level ? ((value - level.min) / (level.max - level.min)) * 100 : 0);
	const ink = $derived(tone ?? (button.color || undefined) ?? (domainOf(button.entity) === 'light' ? tintOf(e) : 'var(--accent)'));
	const status = $derived(button.state === false || !button.entity ? '' : level && (dragged !== undefined || on || !domainOf(button.entity).match(/light|fan/)) ? level.text(value) : quick === 'climate' && Number.isFinite(e?.attributes.current_temperature) ? `${number(e!.attributes.current_temperature)} °C` : quick === 'media' && e?.attributes.media_title ? String(e.attributes.media_title) : stateText(e));
	const cover = $derived(quick === 'media' && !button.icon ? ha.url(e?.attributes.entity_picture) : undefined);
	let lost = $state<string>();
	/** Bunte Symbole gehen auf farbigem Grund unter, sie behalten den neutralen */
	const colorful = $derived(/^([\w-]*moji[\w-]*|noto|unjs|logos|flat-color-icons|meteocons|devicon|vscode-icons|skill-icons):/.test(button.icon ?? ''));
	let broken = $state(false);
	/** Welchen Grund das Logo braucht, damit man es lesen kann */
	let look = $state.raw<Logo>({ ground: '', solid: false });
	/** App läuft nicht: Logo grau und ohne eigenen Grund. Dunkles wird auf dunklem Grund umgekehrt. */
	const quiet = $derived(Boolean(button.app) && !on);
	const waiting = $derived(launch.waits(button));
	$effect(() => {
		if (button.app && on) launch.opened(button);
	});
	const flip = $derived(quiet && !look.solid && look.ground === (theme.light ? 'dark' : 'light'));
	const classes = $derived(['tile glass', halo.class, { lit: on && !button.image, logo: button.image && !broken, quiet, flip, waiting, bright: !quiet && look.ground === 'light', deep: !quiet && look.ground === 'dark', toned: tone || (on && button.image) }]);
	const style = $derived(`--tone:${tone ?? 'var(--accent)'};${halo.style}`);

	function put(v: number) {
		if (app.editing) return void (dragged = undefined);
		dragged = v;
		void app.call(...setLevel(button.entity, v), { entity_id: button.entity });
		clearTimeout(release);
		release = window.setTimeout(() => (dragged = undefined), 1500);
	}
	const drag = {
		tap: () => start(),
		hold: () => more(),
		range: () => (level && !app.editing ? { ...level, value } : undefined),
		move: (v?: number) => {
			clearTimeout(release);
			dragged = v;
		},
		set: put
	};
	const more = () => (button.hold ? app.run(button.hold, button.entity) : button.entity && !app.editing ? app.details(button.entity) : undefined);
	async function start() {
		// Hat die Pille eigene Knöpfe, zeigt der Rest die Einzelheiten
		if (quick && !button.action?.type) return more();
		if (!button.app) return app.run(tapAction(button), button.entity);
		if (app.editing) return;
		await launch.start(button, name || appOf({ app_id: button.app })?.name || button.app);
	}
</script>

{#snippet face()}
	{#if button.image && !broken}
		<img src={ha.url(button.image)} alt={name} onload={(ev) => (look = backdrop(ev.currentTarget as HTMLImageElement))} onerror={() => (broken = true)} />
	{:else if cover && cover !== lost}
		<img class="cover" src={cover} alt="" onerror={() => (lost = cover)} />
		<span class="grow"><b>{soft(name)}</b>{#if status}<small class="cut">{status}</small>{/if}</span>
	{:else}
		<span class={['round', { amber: on && !colorful, colorful }]}><Icon name={button.icon || iconOf(e, button.entity)} /></span>
		<span class="grow"><b>{soft(name)}</b>{#if status}<small class="cut">{status}</small>{/if}</span>
	{/if}
{/snippet}
{#if !shape && !curve}
	<button
		class={classes}
		{style}
		aria-label={name}
		aria-pressed={button.app ? on : undefined}
		aria-busy={waiting || undefined}
		{@attach press(start, button.hold ? () => app.run(button.hold, button.entity) : button.entity ? () => !app.editing && app.details(button.entity) : undefined)}
	>
		{@render face()}
	</button>
{:else}
	<!-- Regler und Knöpfe dürfen nicht in einem Knopf stecken: hier ist die Kachel nur der Rahmen -->
	<div class={[classes, 'shaped', { pill: isPill(shape), big: shape === 'value', slides: level, curved: curve }]} style="{style}--ink:{ink};">
		{#if curve}<Spark id={button.entity} hours={Number(button.hours) || 24} fill={curve !== 'line'} color={ink} />{/if}
		{#if level}<i class={['fill', { drags: dragged !== undefined }]} style:--v={filled / 100}></i>{/if}
		<button class="hit" aria-label={status ? `${name}, ${status}` : name} {@attach glide(drag)}>{@render face()}</button>
		{#if level}<input class="keys" type="range" min={level.min} max={level.max} step={level.step} {value} aria-label="{level.label}, {name}" aria-valuetext={level.text(value)} onchange={(ev) => put(Number(ev.currentTarget.value))} />{/if}
		{#if quick && e}<Quick {e} kind={quick} />{/if}
	</div>
{/if}

<style>
	.tile {
		position: relative;
		display: flex;
		align-items: center;
		gap: 11px;
		width: 100%;
		min-width: 0;
		min-height: 66px;
		padding: 11px 13px;
		border-radius: var(--tile-round, 18px);
		transition: transform 0.15s, border-color 0.2s;
		user-select: none;
		-webkit-touch-callout: none;
	}
	.tile:hover {
		border-color: #ffffff69;
	}
	.tile:active {
		transform: scale(0.975);
	}
	.grow > * {
		display: block;
	}
	.grow b {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		line-height: 1.25;
		hyphens: manual;
		overflow-wrap: anywhere;
	}
	.amber {
		background: var(--amber);
		color: #453514;
	}
	.toned {
		border-color: color-mix(in srgb, var(--tone) 70%, transparent);
		box-shadow: 0 0 18px color-mix(in srgb, var(--tone) 32%, transparent);
	}
	.toned .round:not(.colorful) {
		background: var(--tone);
		color: #1c2330;
	}
	.logo {
		justify-content: center;
	}
	.logo.toned::after {
		content: '';
		position: absolute;
		right: 10px;
		top: 10px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--tone);
	}
	.logo.bright {
		background: #f1f3f8;
	}
	.logo.deep {
		background: #2b3245;
	}
	img {
		max-width: min(92px, 100%);
		height: 30px;
		object-fit: contain;
		pointer-events: none;
	}
	.quiet img {
		filter: grayscale(1);
		opacity: 0.5;
	}
	.quiet.flip img {
		filter: grayscale(1) invert(1);
	}
	.waiting {
		border-color: var(--accent);
	}
	.waiting img {
		opacity: 1;
	}
	.waiting > :global(*) {
		animation: waiting 1.1s ease-in-out infinite alternate;
	}
	@keyframes waiting {
		to {
			opacity: 0.35;
		}
	}
	/* Andere Formen: Der Rahmen trägt Füllung, Kurve und Knöpfe, gedrückt wird innen */
	.shaped {
		/* Füllt die Karte, nur Pillen bleiben schmal */
		flex: 1 1 auto;
		padding: 0 13px 0 0;
		overflow: hidden;
		isolation: isolate;
	}
	.shaped:active {
		transform: none;
	}
	.hit {
		position: relative;
		display: flex;
		align-items: center;
		gap: 11px;
		flex: 1;
		align-self: stretch;
		min-width: 0;
		padding: 11px 0 11px 13px;
		text-align: left;
		border-radius: inherit;
	}
	.slides .hit {
		touch-action: pan-y;
		cursor: ew-resize;
	}
	.pill {
		--tile-round: 999px;
		container-type: inline-size;
		flex: none;
		align-self: center;
		min-height: 56px;
		padding-right: 9px;
	}
	.pill .hit {
		padding: 7px 0 7px 8px;
	}
	.pill .grow b {
		display: block;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.cover {
		width: 40px;
		max-width: none;
		height: 40px;
		border-radius: 50%;
		object-fit: cover;
		flex: none;
	}
	.fill {
		position: absolute;
		inset: 0;
		z-index: -1;
		transform: scaleX(var(--v));
		transform-origin: left;
		background: linear-gradient(90deg, color-mix(in srgb, var(--ink) 22%, transparent), color-mix(in srgb, var(--ink) 48%, transparent));
		transition: transform 0.3s ease-out;
	}
	.fill.drags {
		transition: none;
	}
	.slides .round {
		background: color-mix(in srgb, var(--fg) 14%, transparent);
		color: inherit;
	}
	/* Nur für Tastatur und Vorlesen, mit dem Finger zieht man die Kachel */
	.keys {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}
	.shaped:has(.keys:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.big .round {
		order: 1;
		align-self: flex-start;
		margin-left: auto;
	}
	.big .grow b {
		font-size: 12.5px;
		font-weight: 600;
		color: var(--dim);
	}
	.big small {
		font-size: 24px;
		font-weight: 700;
		letter-spacing: -0.03em;
		line-height: 1.2;
		color: var(--fg);
	}
	.curved {
		min-height: 104px;
	}
	.curved .hit {
		align-items: flex-start;
	}
	@media (max-width: 820px) {
		.tile:where(:not(.shaped)) {
			padding: 10px;
			gap: 9px;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .tile {
		min-height: 48px;
		padding: 6px 11px;
	}
	:global([data-fit~='2']) .tile {
		min-height: 38px;
		padding: 4px 10px;
		gap: 8px;
		border-radius: var(--tile-round, 14px);
	}
	:global([data-fit~='3']) .tile {
		min-height: 30px;
		padding: 2px 9px;
		font-size: 12.5px;
	}
	:global([data-fit~='1']) .grow b {
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}
	:global([data-fit~='3']) .tile:not(.big) small {
		display: none;
	}
	:global([data-fit~='1']) .shaped {
		padding: 0 9px 0 0;
	}
	:global([data-fit~='1']) .hit {
		padding: 4px 0 4px 10px;
	}
	:global([data-fit~='1']) .curved {
		min-height: 66px;
	}
	:global([data-fit~='2']) .big small {
		font-size: 18px;
	}
	:global([data-fit~='2']) .cover {
		width: 30px;
		height: 30px;
	}
	:global([data-fit~='2']) img {
		height: 24px;
	}
	:global([data-fit~='3']) img {
		height: 20px;
	}
</style>
