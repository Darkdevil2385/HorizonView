<script lang="ts">
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Watched } from './player.svelte';

	/** `modes`: Zufall und Wiederholen, wenn das Gerät es kann. `jump`: 10 Sekunden springen oder spulen. */
	let { p, modes = false, jump = false }: { p: Watched; modes?: boolean; jump?: boolean } = $props();
	const mixes = $derived(modes && p.music && !p.live);
	const jumps = $derived(jump && !p.music && (p.length ? p.can('seek') : Boolean(!p.off && p.has('rewind') && p.has('forward'))));
	const back = $derived(p.length ? t('10 Sekunden zurück') : t('Zurückspulen'));
	const ahead = $derived(p.length ? t('10 Sekunden vor') : t('Vorspulen'));
</script>

<div class="buttons">
	{#if mixes && p.can('shuffle')}<button class={['round mode', { active: p.a.shuffle }]} aria-label={t('Zufällige Reihenfolge')} aria-pressed={Boolean(p.a.shuffle)} onclick={p.shuffle}><Icon name="mdi:shuffle-variant" /></button>{/if}
	{#if p.can('previous')}<button class="round" aria-label={t('Zurück')} onclick={() => p.transport('previous')}><Icon name="mdi:skip-previous" /></button>{/if}
	{#if jumps}<button class="round jump" aria-label={back} title={back} onclick={() => p.jump(-10)}><Icon name={p.length ? 'mdi:rewind-10' : 'mdi:rewind'} /></button>{/if}
	{#if p.can('pause') || p.can('play')}<button class="round on" aria-label={p.playing ? t('Pause') : p.unsure ? t('Abspielen oder Pause') : t('Abspielen')} onclick={() => p.transport('pause')}><Icon name={p.playing ? 'mdi:pause' : p.unsure ? 'mdi:play-pause' : 'mdi:play'} size={27} /></button>{/if}
	{#if jumps}<button class="round jump" aria-label={ahead} title={ahead} onclick={() => p.jump(10)}><Icon name={p.length ? 'mdi:fast-forward-10' : 'mdi:fast-forward'} /></button>{/if}
	{#if p.can('next')}<button class="round" aria-label={t('Weiter')} onclick={() => p.transport('next')}><Icon name="mdi:skip-next" /></button>{/if}
	{#if mixes && p.can('repeat')}<button class={['round mode', { active: p.a.repeat && p.a.repeat !== 'off' }]} aria-label={t('Wiederholen')} aria-pressed={Boolean(p.a.repeat && p.a.repeat !== 'off')} onclick={p.repeat}><Icon name={p.a.repeat === 'one' ? 'mdi:repeat-once' : 'mdi:repeat'} /></button>{/if}
</div>

<style>
	.buttons {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.on {
		width: 52px;
		height: 52px;
	}
	.active {
		color: var(--accent);
	}
</style>
