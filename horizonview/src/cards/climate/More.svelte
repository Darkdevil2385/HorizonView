<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Climate from '$lib/entity/Climate.svelte';
	import ClimatePower from '$lib/entity/ClimatePower.svelte';
	import { MODES, roomSensor, toneOf } from '$lib/entity/climate';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Week from '../week/Section.svelte';

	let { config }: { config: Config } = $props();
	const id = $derived(String(config.entity ?? ''));
	const linked = $derived(((config.linked ?? []) as string[]).filter((l) => l && l !== id));
	const lines = $derived([config.sensor || roomSensor(id), config.humidity, config.outdoor].filter((s, i, all) => all.indexOf(s) === i && s && ha.num(s) !== undefined) as string[]);
</script>

<div class="cols"><div class="stack">
<section class="glass sheet"><Climate {id} config={{ ...config, linked }} full /></section>
</div><div class="stack">
{#if linked.length}
	<section class="glass sheet">
		<span class="label">{t('Am selben Außengerät')}</span>
		{#each linked as l (l)}
			{const e = $derived(ha.get(l))}
			<button class="line" onclick={() => app.details(l)}>
				<span class="round s" style:color={toneOf(e?.state, e?.attributes.hvac_action)}><Icon name={MODES[e?.state ?? '']?.[1] ?? 'mdi:thermostat'} /></span>
				<span class="grow cut">{nameOf(e, l)}</span>
				<b>{isGone(e) ? '–' : e!.state === 'off' ? t('Aus') : `${number(Number(e!.attributes.temperature ?? e!.attributes.current_temperature ?? 0))}°`}</b>
			</button>
		{/each}
	</section>
{/if}
<Week {id} />
<ClimatePower {id} />
{#each lines as s (s)}<section class="glass sheet"><span class="label">{nameOf(ha.get(s), s)} · {t('Letzte 24 Stunden')}</span><Graph lines={[{ id: s }]} /></section>{/each}
</div></div>
