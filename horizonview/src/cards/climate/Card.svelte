<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Climate from '$lib/entity/Climate.svelte';
	import { MODES, toneOf } from '$lib/entity/climate';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
	const e = $derived(ha.get(config.entity));
</script>

{#if !config.entity}
	<div class="empty"><Icon name="mdi:thermostat" />{t('Wähle eine Heizung oder Klimaanlage')}</div>
{:else}
	<div class="flex head">
		<span class="round" style:color={toneOf(e?.state, e?.attributes.hvac_action)}><Icon name={config.icon || 'mdi:thermostat'} /></span>
		<button class="grow" onclick={() => app.more('climate', config)}><h2 class="cut">{config.name || nameOf(e, config.entity)}</h2><small>{isGone(e) ? t('Nicht erreichbar') : t(MODES[e!.state]?.[0] ?? e!.state)}</small></button>
		<button class="round s" aria-label={t('Details')} onclick={() => app.more('climate', config)}><Icon name="mdi:dots-horizontal" /></button>
	</div>
	<Climate id={config.entity} {config} />
{/if}

<style>
	.head {
		margin-bottom: 8px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	.grow > * {
		display: block;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 4px;
	}
	:global([data-fit~='4']) .head {
		display: none;
	}
</style>
