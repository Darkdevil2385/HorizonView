<script lang="ts">
	import { t } from '$lib/i18n';
	import { shared } from '$lib/shared/shared.svelte';
	import { play } from '$lib/shared/sound';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	/** Klingeln auf diesem Gerät an oder aus */
	let { config }: { config: Config } = $props();
</script>

{#if config.sound !== 'none'}
	<section class="glass sheet">
		<div class="between"><span><b>{t('Auf diesem Gerät klingeln')}</b><br /><small>{t('Gilt nur hier. Der Hinweis erscheint trotzdem.')}</small></span><Switch on={!shared.muted} label={t('Auf diesem Gerät klingeln')} onchange={(on) => shared.setMuted(!on)} /></div>
		<button class="btn" onclick={() => play(config.sound ?? 'bell', Number(config.volume ?? 70))}><Icon name="mdi:volume-high" size={18} />{t('Ton ausprobieren')}</button>
	</section>
{/if}

<style>
	section {
		font-size: 13px;
	}
</style>
