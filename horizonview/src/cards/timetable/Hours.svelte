<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { HOURS, nextHour, type Hour } from './lessons';
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const hours = $derived((config.hours ?? HOURS) as Hour[]);
	const edit = (fn: (list: Hour[]) => void) => change((c) => {
		c.hours ??= HOURS.map((h) => ({ ...h }));
		fn(c.hours);
	});
</script>

<div class="hours">
	{#each hours as h, i (i)}
		<div class="flex">
			<b>{i + 1}.</b>
			<input class="field" type="time" aria-label={t('{n}. Stunde beginnt', { n: i + 1 })} value={h.from} onchange={(e) => { const v = e.currentTarget.value; if (v) edit((l) => (l[i].from = v)); }} />
			<input class="field" type="time" aria-label={t('{n}. Stunde endet', { n: i + 1 })} value={h.to} onchange={(e) => { const v = e.currentTarget.value; if (v) edit((l) => (l[i].to = v)); }} />
			<button type="button" class="round s" aria-label={t('{n}. Stunde entfernen', { n: i + 1 })} disabled={i < hours.length - 1 || hours.length < 2} onclick={() => edit((l) => l.pop())}><Icon name="mdi:close" /></button>
		</div>
	{/each}
	{#if hours.length < 14}<button type="button" class="btn" onclick={() => edit((l) => l.push(nextHour(l)))}><Icon name="mdi:plus" size={18} />{t('Stunde hinzufügen')}</button>{/if}
</div>

<style>
	.hours {
		display: grid;
		gap: 7px;
	}
	b {
		width: 24px;
		flex: none;
		font-size: 13px;
	}
	.field {
		padding-inline: 9px;
	}
</style>
