<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn, nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { untrack } from 'svelte';
	import { airNow, outdoorNow } from './air.svelte';
	import { SAY } from './logic';
	import { amount, levelOf, LEVELS, NAMES, type Shown } from './words';

	let { config }: { config: Config } = $props();
	const all = $derived(airNow(config));
	let key = $state(untrack(() => String(config.room ?? '')));
	const a = $derived(all.find((x) => x.room.key === key) ?? all[0]);
	const outdoor = $derived(outdoorNow(config));
	const KEYS: Shown[] = ['temperature', 'humidity', 'co2', 'pm', 'voc', 'wall'];
	const facts = $derived(a ? KEYS.map((k) => ({ key: k, value: amount(a, k), level: levelOf(a, k) })).filter((f) => f.value) : []);
	let span = $state('24');
	const lines = $derived(a ? (['temperature', 'humidity', 'co2', 'pm', 'voc'] as const).filter((k) => a.room[k]?.startsWith('sensor.')).map((k) => ({ id: a.room[k]!, name: t(NAMES[k][0]) })) : []);
</script>

{#if !a}<div class="empty"><Icon name="mdi:home-thermometer-outline" />{t('Keine Fühler für Feuchte oder CO₂ gefunden')}</div>
{:else}
	{const [title, why, icon] = $derived(SAY[a.say])}
	{#if all.length > 1}<Tabs tabs={all.map((x) => [x.room.key, x.room.name])} bind:value={() => a.room.key, (v) => (key = v)} />{/if}
	<div class="cols"><div class="stack">
		<section class={['glass sheet', `l${a.level}`]}>
			<div class="flex say"><span class="round"><Icon name={icon} /></span><span><b>{t(title)}</b><small>{t(why)}</small></span></div>
		</section>
		<section class="glass sheet facts">
			{#each facts as f (f.key)}<div class={['flex', `l${f.level ?? ''}`]}><Icon name={NAMES[f.key][1]} size={20} /><span><b>{f.value}</b><small>{t(NAMES[f.key][0])}{#if f.level !== undefined} · {t(LEVELS[f.level])}{/if}</small></span></div>{/each}
		</section>
		{#if a.room.windows.length}<section class="glass sheet">{#each a.room.windows as id (id)}{const e = $derived(ha.get(id))}<div class="between"><span class="flex"><Icon name={isOn(e) || e?.state === 'open' ? 'mdi:window-open-variant' : 'mdi:window-closed-variant'} size={20} />{nameOf(e, id)}</span><b>{isOn(e) || e?.state === 'open' ? t('Offen') : t('Zu')}</b></div>{/each}</section>{/if}
		<small class="dim">
			{#if outdoor.temperature !== undefined}{t('Draußen')}: {number(outdoor.temperature, 0)}°{#if outdoor.humidity !== undefined}, {number(outdoor.humidity, 0)} %{/if}. {/if}
			{#if a.wall !== undefined}{t('Die Feuchte an der Außenwand ist aus Raumluft und Außentemperatur geschätzt. Bleibt sie über 80 %, kann dort Schimmel wachsen.')}{/if}
		</small>
	</div><div class="stack">
		{#if lines.length}
			<section class="glass sheet">
				<Tabs tabs={[['24', t('24 Stunden')], ['168', t('7 Tage')], ['720', t('30 Tage')]]} bind:value={span} />
				{#each lines as line (line.id)}<div><span class="label">{line.name}</span><Graph lines={[line]} hours={Number(span)} height={84} legend={false} /></div>{/each}
			</section>
		{/if}
	</div></div>
{/if}

<style>
	.say span:last-child,
	.facts span {
		display: grid;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 14px 10px;
	}
	.l1 .round,
	.l1 > :global(svg) {
		color: var(--warn);
	}
	.l2 .round,
	.l2 > :global(svg) {
		color: var(--bad);
	}
</style>
