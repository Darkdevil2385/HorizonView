<script lang="ts">
	import type { HassEntity } from 'home-assistant-js-websocket';
	import { app } from '$lib/app.svelte';
	import { cover } from '$lib/entity/cover';
	import { number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { can } from '../media/info';
	import { warmer } from './shape';

	/** Knöpfe rechts in der Pille */
	let { e, kind }: { e: HassEntity; kind: 'climate' | 'cover' | 'media' } = $props();
	const id = $derived(e.entity_id);
	/** Mehrmals tippen, einmal senden */
	let wish = $state<number>();
	let timer = 0;
	function turn(by: 1 | -1) {
		wish = warmer(e, wish ?? Number(e.attributes.temperature), by);
		clearTimeout(timer);
		timer = window.setTimeout(async () => {
			const [target, temperature] = [id, wish];
			await app.call('climate.set_temperature', { temperature }, { entity_id: target });
			timer = window.setTimeout(() => (wish = undefined), 1500);
		}, 700);
	}
	const media = (service: string) => () => app.call(`media_player.${service}`, {}, { entity_id: id });
</script>

{#snippet key(icon: string, label: string, click: () => void, off = false, spare = false)}<button class={['round', { spare }]} aria-label={label} title={label} disabled={off} onclick={click}><Icon name={icon} /></button>{/snippet}
<span class={['quick', kind]}>
	{#if kind === 'climate'}
		{@render key('mdi:minus', t('Kälter'), () => turn(-1))}
		<b aria-live="polite">{number(wish ?? Number(e.attributes.temperature))}°</b>
		{@render key('mdi:plus', t('Wärmer'), () => turn(1))}
	{:else if kind === 'cover'}
		{@render key('mdi:chevron-up', t('Öffnen'), () => cover(id, 'open'), e.attributes.current_position === 100)}
		{@render key('mdi:stop', t('Stopp'), () => cover(id, 'stop'), false, true)}
		{@render key('mdi:chevron-down', t('Schließen'), () => cover(id, 'close'), e.state === 'closed')}
	{:else}
		{@render key(e.state === 'playing' ? 'mdi:pause' : 'mdi:play', e.state === 'playing' ? t('Pause') : t('Abspielen'), media('media_play_pause'))}
		{#if can(e.attributes, 'next')}{@render key('mdi:skip-next', t('Weiter'), media('media_next_track'), false, true)}{/if}
	{/if}
</span>

<style>
	.quick {
		position: relative;
		display: flex;
		align-items: center;
		gap: 5px;
		flex: none;
	}
	b {
		min-width: 40px;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.round {
		width: 38px;
		height: 38px;
	}
	.round:disabled {
		opacity: 0.4;
	}
	/* Schmale Pille: lieber den Namen lesen */
	@container (max-width: 250px) {
		.spare {
			display: none;
		}
	}
	/* Halbe Handybreite: Tippen auf die Pille öffnet alle Tasten im Fenster */
	@container (max-width: 190px) {
		.climate,
		.cover {
			display: none;
		}
	}
	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='2']) .round {
		width: 30px;
		height: 30px;
		font-size: 17px;
	}
</style>
