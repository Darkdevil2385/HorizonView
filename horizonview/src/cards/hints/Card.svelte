<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { hints } from '$lib/hints/hints.svelte';
	import List from '$lib/hints/List.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { hintsOf } from './logic';

	let { config }: { config: Config } = $props();
	const all = $derived(hintsOf(hints.list, config));
	const list = $derived(config.limit ? all.slice(0, Number(config.limit)) : all);
	const notices = $derived(config.notices === false ? 0 : ha.notices.length);
	/** Was nicht mehr in die Karte passt, steht im Fenster */
	const more = $derived(all.length - list.length);
	const show = () => !app.editing && (app.panel = { kind: 'notices' });
</script>

<div class="between head"><h3 class="cut">{config.title || t('Hinweise')}</h3>{#if all.length + notices}<button class="chip" aria-label={t('Alle Meldungen öffnen')} onclick={show}>{all.length + notices}</button>{/if}</div>
{#if all.length}<List {list} />{/if}
{#if more > 0}<button class="line" onclick={show}>{t('{n} weitere', { n: more })}</button>{/if}
{#if notices}<button class="line" onclick={show}><Icon name="mdi:bell-outline" size={18} />{notices === 1 ? t('1 Meldung aus Home Assistant') : t('{n} Meldungen aus Home Assistant', { n: notices })}</button>{/if}
{#if !all.length && !notices}<div class="empty"><Icon name="mdi:check-circle-outline" />{t('Alles in Ordnung')}</div>{/if}

<style>
	.head {
		margin-bottom: 9px;
	}
	.chip {
		min-height: 26px;
		padding: 2px 11px;
		font-weight: 700;
	}
	.line {
		margin-top: 7px;
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 13px;
	}
</style>
