<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { isGone, nameOf } from '$lib/ha/format';
	import { untrack } from 'svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { canSetPosition, cover, position } from './cover';
	import { canTilt, lookOf } from './coverLook';

	interface Props {
		id: string;
		/** Ohne Angabe das Bild zum Ziehen */
		view?: string;
		/** Rollo, Vorhang oder Tor. Ohne Angabe nach der Art in Home Assistant. */
		look?: string;
		/** Feste Positionen in Prozent */
		stops?: string[];
		/** Vor dem Öffnen nachfragen */
		ask?: boolean;
	}
	let { id, view, look, stops = [], ask }: Props = $props();
	const kind = $derived(lookOf(ha.get(id), look));
	const fine = (opens: boolean) => !ask || !opens || sure(t('{name} wirklich öffnen?', { name: nameOf(ha.get(id), id) }));
	const go = (what: 'open' | 'close' | 'stop') => fine(what === 'open') && cover(id, what);
	const e = $derived(ha.get(id));
	let live = $state<number>();
	const shown = $derived(live ?? position(e));
	/** Gezogen wird das Rollo selbst. Erst beim Loslassen fährt es los. */
	let from = $state.raw<{ x: number; y: number; at: number; width: number; height: number }>();
	$effect(() => {
		void e;
		if (!untrack(() => from)) live = undefined;
	});
	const gone = $derived(isGone(e));
	const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v / 5) * 5));
	async function send(value: number) {
		const old = position(e);
		if (!fine(value > old)) return void (live = undefined);
		if (!canSetPosition(e)) {
			live = undefined;
			if (value !== old) cover(id, value > old ? 'open' : 'close');
			return;
		}
		live = value === old ? undefined : value;
		if (value !== old && !(await app.call('cover.set_cover_position', { position: value }, { entity_id: id }))) live = undefined;
	}
	function down(ev: PointerEvent) {
		if (gone || ev.button) return;
		const el = ev.currentTarget as HTMLElement;
		el.setPointerCapture(ev.pointerId);
		const box = el.getBoundingClientRect();
		from = { x: ev.clientX, y: ev.clientY, at: shown, width: box.width, height: box.height };
	}
	function drag(ev: PointerEvent) {
		if (!from) return;
		// Vorhänge gehen zur Seite auf, alles andere nach oben
		const [by, size] = kind === 'curtain' ? [ev.clientX - from.x, from.width] : [from.y - ev.clientY, from.height];
		if (live !== undefined || Math.abs(by) > 4) live = clamp(from.at + (by / size) * 100);
	}
	function drop(cancel = false) {
		const moved = from && live !== undefined && live !== from.at;
		from = undefined;
		if (cancel) live = undefined;
		else if (moved) send(live!);
	}
	function key(ev: KeyboardEvent) {
		const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, Home: -100, End: 100 }[ev.key];
		if (!by || gone) return;
		ev.preventDefault();
		send(clamp(shown + by));
	}
</script>

<div class={['cover', view]}>
	{#if view === 'slider'}
		<div class="bar"><Slider value={position(e)} step={5} disabled={gone || !canSetPosition(e)} label={t('Öffnung in Prozent')} onset={send} /></div>
	{:else if view !== 'buttons'}
	<div class={['window', kind, { dragging: from, gone }]} role="slider" tabindex="0" aria-label={t('Öffnung in Prozent')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={shown} onpointerdown={down} onpointermove={drag} onpointerup={() => drop()} onpointercancel={() => drop(true)} onkeydown={key}>
		{#if kind === 'curtain'}<div class="cloth" style:width="{50 - shown * 0.4}%"></div><div class="cloth right" style:width="{50 - shown * 0.4}%"></div>
		{:else}<div class="blind" style:height="{100 - shown * 0.92}%"><i></i></div>{/if}
		{#if from && live !== undefined}<b>{live} %</b>{/if}
	</div>
	{/if}
	<div class="buttons">
		<button class="round" aria-label={t('Öffnen')} disabled={gone} onclick={() => go('open')}><Icon name={kind === 'curtain' ? 'mdi:arrow-expand-horizontal' : 'mdi:arrow-up'} /></button>
		<button class="round" aria-label={t('Anhalten')} disabled={gone} onclick={() => go('stop')}><Icon name="mdi:stop" /></button>
		<button class="round" aria-label={t('Schließen')} disabled={gone} onclick={() => go('close')}><Icon name={kind === 'curtain' ? 'mdi:arrow-collapse-horizontal' : 'mdi:arrow-down'} /></button>
	</div>
	{#if stops.length && canSetPosition(e)}<div class="stops">{#each stops as p (p)}<button class={['chip', { on: position(e) === Number(p) }]} disabled={gone} onclick={() => send(Number(p))}>{p} %</button>{/each}</div>{/if}
	{#if canTilt(e)}<div class="tilt"><small>{t('Lamellen')}</small><Slider value={e?.attributes.current_tilt_position} disabled={gone} label={t('Neigung der Lamellen')} onset={(v) => app.call('cover.set_cover_tilt_position', { tilt_position: v }, { entity_id: id })} /></div>{/if}
</div>

<style>
	.cover {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 12px 16px;
		align-items: center;
	}
	.window {
		position: relative;
		justify-self: center;
		width: min(100%, 300px);
		height: 176px;
		border: 1px solid var(--line);
		border-radius: 18px;
		overflow: hidden;
		background:
			radial-gradient(75% 60% at 18% 112%, #86a99a, #7d9f90 98%, transparent),
			radial-gradient(85% 58% at 88% 116%, #a4bfae, #98b5a4 98%, transparent),
			radial-gradient(circle at 74% 34%, #fffbe8 0 5%, #fff3c866 6% 13%, transparent 30%),
			linear-gradient(#9cc4ea, #e9f3fb 78%);
		box-shadow: inset 0 0 0 5px #ffffff38;
		cursor: ns-resize;
		/* Der Finger zieht das Rollo, nicht die Seite */
		touch-action: none;
		user-select: none;
	}
	.gone {
		opacity: 0.45;
		cursor: default;
	}
	.blind {
		position: relative;
		background: repeating-linear-gradient(#f6f7fa, #e3e7ee 9px, #c3cad6 10px);
		border-radius: 0 0 9px 9px;
		box-shadow: 0 5px 14px #1a203040;
		transition: height 0.4s;
	}
	:global(:root:not(.light)) .window {
		filter: brightness(0.86);
	}
	:global(:root:not(.light)) .blind {
		background: repeating-linear-gradient(#a3adbd, #8792a5 9px, #5d687c 10px);
	}
	/* Vorhang: zwei Bahnen, die zur Seite gleiten */
	.window.curtain {
		cursor: ew-resize;
	}
	.cloth {
		position: absolute;
		inset: 0 auto 0 0;
		background: repeating-linear-gradient(90deg, #f3eee6, #ded5c8 9px, #c9bdac 15px, #f3eee6 18px);
		box-shadow: 4px 0 12px #1a203038;
		transition: width 0.4s;
	}
	.cloth.right {
		inset: 0 0 0 auto;
		box-shadow: -4px 0 12px #1a203038;
	}
	.gate .blind {
		background: repeating-linear-gradient(#eef0f4, #dfe3ea 25px, #aab2c0 27px);
		border-radius: 0 0 4px 4px;
	}
	/* Griff an der Unterkante */
	.blind i {
		position: absolute;
		left: 50%;
		bottom: 4px;
		translate: -50% 0;
		width: 46px;
		height: 5px;
		border-radius: 5px;
		background: var(--accent);
	}
	.dragging :is(.blind, .cloth) {
		transition: none;
	}
	.window b {
		position: absolute;
		inset: 50% auto auto 50%;
		translate: -50% -50%;
		padding: 5px 13px;
		border-radius: 20px;
		background: var(--sheet);
		color: var(--fg);
		font-size: 16px;
	}
	.buttons {
		display: grid;
		gap: 9px;
	}

	:is(.slider, .buttons) .buttons {
		grid-auto-flow: column;
	}
	.cover.buttons {
		display: grid;
		grid-template-columns: 1fr;
		gap: 12px;
	}
	.cover.buttons > .buttons {
		justify-content: space-between;
	}
	.stops,
	.tilt {
		grid-column: 1 / -1;
	}
	.stops {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.tilt {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 12px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .window {
		height: 112px;
	}
	:global([data-fit~='1']) .buttons {
		gap: 5px;
	}
	:global([data-fit~='2']) .window {
		height: 64px;
		border-radius: 12px;
	}
	:global([data-fit~='2']) .buttons {
		grid-auto-flow: column;
	}
	:global([data-fit~='2']) :is(.tilt, .stops),
	:global([data-fit~='3']) :is(.window, .bar) {
		display: none;
	}
	:global([data-fit~='3']) .cover {
		display: block;
	}
</style>
