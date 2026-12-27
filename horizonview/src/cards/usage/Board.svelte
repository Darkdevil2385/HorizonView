<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { kindOf, KINDS, periodOf, SPANS, type Span } from './logic';
	import Meter from './Meter.svelte';

	/** Umschalter und Zähler, gemeinsam für Karte und Fenster */
	let { config, full }: { config: Config; full?: boolean } = $props();
	const meters = $derived(((config.meters ?? []) as Config[]).filter((m) => m.entity));
	const spans = $derived(SPANS.filter(([key]) => !config.spans?.length || config.spans.includes(key)));
	let picked = $state<Span | undefined>(untrack(() => config.at));
	const span = $derived<Span>(picked && spans.some(([key]) => key === picked) ? picked : spans.some(([key]) => key === config.span) ? config.span : spans.some(([key]) => key === 'month') ? 'month' : spans[0][0]);
	let back = $state(0);
	let at = $state(untrack(() => Number(config.which) || 0));
	const meter = $derived(meters[Math.min(at, meters.length - 1)]);
	const all = $derived(!full && config.view === 'all');
	const oldest = $derived(span === 'day' ? 60 : span === 'week' ? 104 : span === 'month' ? 35 : 2);
	const [start, end] = $derived(periodOf(span, app.now.getTime(), back));
	const title = $derived.by(() => {
		if (!back) return t({ day: 'Heute', week: 'Diese Woche', month: 'Dieser Monat', year: 'Dieses Jahr' }[span]);
		const d = new Date(start);
		if (span === 'year') return String(d.getFullYear());
		if (span === 'month') return d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
		const day = { day: 'numeric', month: 'short' } as const;
		return span === 'day' ? d.toLocaleDateString(locale(), { weekday: 'short', ...day }) : `${d.toLocaleDateString(locale(), day)} – ${new Date(end - 1).toLocaleDateString(locale(), day)}`;
	});
	const open = (which: number) => app.more('usage', { ...config, name: config.title || t('Verbrauch'), which, at: span });
</script>

{#if !full}<div class="between"><h3 class="cut">{config.title || t('Verbrauch')}</h3>{#if meters.length}<button class="round s" aria-label={t('Alle Werte zeigen')} title={t('Alle Werte zeigen')} onclick={() => open(at)}><Icon name="mdi:table" /></button>{/if}</div>{/if}
{#if !meters.length}<div class="empty"><Icon name="mdi:counter" />{t('Wähle einen Zähler für Wasser, Gas oder Strom')}</div>
{:else}
	{#if !all && meters.length > 1}<div class="seg kinds">{#each meters as m, i (i)}<button class={{ on: m === meter }} aria-pressed={m === meter} onclick={() => (at = i)}><Icon name={m.icon || KINDS[kindOf(m)].icon} size={16} /><span class="cut">{m.name || t(KINDS[kindOf(m)].name)}</span></button>{/each}</div>{/if}
	{#if spans.length > 1}<div class="seg spans">{#each spans as [key, label] (key)}<button class={{ on: span === key }} aria-pressed={span === key} onclick={() => ((picked = key), (back = 0))}>{t(label)}</button>{/each}</div>{/if}
	<div class="between walk"><button class="round s" aria-label={t('Früher')} disabled={back >= oldest} onclick={() => back++}><Icon name="mdi:chevron-left" /></button><b class="cut">{title}</b><button class="round s" aria-label={t('Später')} disabled={!back} onclick={() => back--}><Icon name="mdi:chevron-right" /></button></div>
	{#if all}<div class="all">{#each meters as m, i (i)}<button onclick={() => open(i)}><Meter meter={m} {config} {span} {back} small /></button>{/each}</div>
	{:else}{#key meter.entity}<Meter {meter} {config} {span} {back} {full} />{/key}{/if}
{/if}

<style>
	.seg button {
		gap: 5px;
	}
	.kinds button {
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
	}
	.walk b {
		text-align: center;
	}
	.all button {
		display: block;
		width: 100%;
		text-align: left;
	}
	.all button + button {
		border-top: 1px solid var(--line);
	}
	:global([data-fit~='1']) .walk,
	:global([data-fit~='3']) .spans {
		display: none;
	}
</style>
