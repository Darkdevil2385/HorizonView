<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { spanName } from './lines';
	let { config }: { config: Config } = $props();
	const own = (id: string) => ((config.lines ?? []) as Config[]).find((l) => l.entity === id);
	const ids = $derived([...new Set(((config.entities ?? []) as string[]).filter(Boolean))].slice(0, 4));
	const lines = $derived(ids.map((id) => ({ id, name: own(id)?.name || nameOf(ha.get(id), id), color: own(id)?.color, style: own(id)?.view || config.view || undefined })));
	const num = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));

	const hours = $derived(Number(config.hours) || 24);
	/** Der eingestellte Zeitraum steht immer mit zur Wahl, sonst kommt man nicht zurück */
	const spans = $derived(config.spans?.length ? [...new Set([...(config.spans as number[]), hours])].sort((a, b) => a - b) : []);
	let picked = $state<number>();
	const span = $derived(picked && spans.includes(picked) ? picked : hours);

	const together = $derived(config.scale !== 'own');
	const look = $derived({
		shape: config.shape || undefined,
		stroke: num(config.stroke),
		min: together ? num(config.min) : undefined,
		max: together ? num(config.max) : undefined,
		limits: ((config.limits ?? []) as Config[]).filter((l) => num(l.value) !== undefined).map((l) => ({ value: Number(l.value), name: l.name, color: l.color })),
		scale: config.numbers === true,
		info: config.info === 'values' || config.info === 'stats' ? config.info : undefined,
		unit: config.unit,
		calc: config.calc || undefined
	});
</script>

<div class="between"><h3 class="cut">{config.title || (ids[0] ? nameOf(ha.get(ids[0]), ids[0]) : t('Verlauf'))}</h3>{#if ids.length === 1 && config.now !== false}<button onclick={() => app.details(ids[0])}><b>{stateText(ha.get(ids[0]))}</b></button>{/if}</div>
{#if spans.length > 1}<div class="seg spans">{#each spans as n (n)}<button class={{ on: n === span }} aria-pressed={n === span} onclick={() => (picked = n)}>{spanName(n)}</button>{/each}</div>{/if}
{#if ids.length}<Graph {lines} {look} hours={span} height={Number(config.height) || 120} split={!together && ids.length > 1} axis={config.axis !== false} legend={config.info !== 'none'} grow />{:else}<div class="empty"><Icon name="mdi:chart-line" />{t('Wähle einen Sensor')}</div>{/if}

<style>
	.spans {
		margin: 6px 0;
	}
	:global([data-fit~='2']) .spans {
		display: none;
	}
</style>
