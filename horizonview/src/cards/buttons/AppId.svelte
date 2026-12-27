<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { appOf, isOff } from '../media/apps';

	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const player = $derived(ha.get(config.player));
	const open = $derived(isOff(player?.state) ? '' : String(player?.attributes.app_id ?? ''));
</script>

<input class="field" aria-label={t('App-Kennung')} placeholder="com.netflix.ninja" value={config.app ?? ''} oninput={(e) => { const v = e.currentTarget.value.trim(); change((c) => (c.app = v || undefined), 'app'); }} />
{#if open && open !== config.app}
	<button type="button" class="chip" onclick={() => change((c) => (c.app = open))}>{t('Offene App übernehmen: {name}', { name: appOf(player?.attributes)?.name ?? open })}</button>
{/if}

<style>
	.chip {
		margin-top: 8px;
		max-width: 100%;
		overflow-wrap: anywhere;
	}
</style>
