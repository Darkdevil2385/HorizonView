<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import Live from '$lib/entity/Live.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { companions, endOf, modeName, runsLive, SIGHTS, sightings } from './logic';
	let { config }: { config: Config } = $props();
	const list = $derived(((config.cameras ?? []) as Config[]).filter((c) => c.entity).map((c): Config => ({ ...companions(c.entity, ha.registry), ...Object.fromEntries(Object.entries(c).filter(([, v]) => v)) })));
	const hold = $derived(Number(config.hold) || 30);
	let now = $state(Date.now());
	/** Klingel und Bewegung als Ereignis gehen von selbst wieder aus */
	$effect(() => {
		const ends = list.flatMap((c) => SIGHTS.map(([key]) => endOf(ha.get(c[key]), hold) ?? 0)).filter((end) => end > now);
		if (!ends.length) return;
		const timer = setTimeout(() => (now = Date.now()), Math.max(200, Math.min(...ends) - Date.now() + 50));
		return () => clearTimeout(timer);
	});
	const events = (c: Config) => { const seen = sightings(c, (id) => ha.get(id), now, hold); return SIGHTS.filter(([key]) => seen.includes(key)); };
	const weak = (c: Config) => { const n = ha.num(c.battery); return n !== undefined && n <= 20 ? n : undefined; };
	const facts = $derived(((config.facts ?? []) as string[]).filter((id) => ha.get(id)));
</script>

{#if config.title || facts.length}
	<div class="between top">
		<h2>{config.title ?? ''}</h2>
		<div class="flex facts">{#each facts as id (id)}<button class="chip" onclick={() => app.details(id)}>{nameOf(ha.get(id), id)} <b>{stateText(ha.get(id))}</b></button>{/each}</div>
	</div>
{/if}
<div class="cams" style:--n={Number(config.columns) || Math.min(3, Math.max(1, list.length))}>
	{#each list as c (c.entity)}
		{const e = $derived(ha.get(c.entity))}
		{const hidden = $derived(ha.get(c.privacy)?.state === 'on')}
		{const mode = $derived(ha.get(c.recording))}
		<div class={['cam', { alert: events(c).length, rings: events(c)[0]?.[0] === 'bell' }]}>
			{#if hidden}<div class="private"><Icon name="mdi:eye-off-outline" size={30} />{t('Privatsphäre an')}</div>
			{:else}<Live id={c.entity} on={runsLive(c.live || config.live, events(c).length > 0)} every={Number(config.interval) || 15} fit={c.fit === 'contain' ? 'contain' : 'cover'} />{/if}
			<span class="chip state"><i class={{ ok: !isGone(e) }}></i>{isGone(e) ? t('Offline') : e?.state === 'recording' ? t('Aufnahme') : t('Online')}</span>
			<span class="foot between"><b>{c.name || nameOf(e, c.entity)}</b><span class="flex">{#if weak(c) !== undefined}<span class="weak" title={t('Akku der Kamera')}><Icon name="mdi:battery-alert" size={16} />{number(weak(c)!, 0)} %</span>{/if}{#each events(c) as [key, icon, label] (key)}<span class="round s" title={t(label)}><Icon name={icon} /></span>{/each}</span></span>
			<button class="open" aria-label={c.name || nameOf(e, c.entity)} onclick={() => app.details(c.entity)}></button>
			{#if mode}<div class="mode"><Select class="chip" label={t('Aufnahmemodus')} value={mode.state} disabled={isGone(mode)} options={(mode.attributes.options ?? []).map((o: string) => [o, t(modeName(o))] as const)} onchange={(option) => app.call('select.select_option', { option }, { entity_id: mode.entity_id })} /></div>{/if}
		</div>
	{:else}<div class="glass empty"><Icon name="mdi:cctv" />{t('Noch keine Kamera gewählt')}</div>{/each}
</div>

<style>
	.top {
		margin: 0 4px 12px;
		flex-wrap: wrap;
	}
	.facts {
		flex-wrap: wrap;
	}
	.cams {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: var(--gap);
		flex: 1;
	}
	.cam {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		aspect-ratio: 16/10;
		min-height: 150px;
		width: 100%;
		border-radius: 21px;
		border: 1px solid var(--line);
		color: #fff;
	}
	.open {
		position: absolute;
		inset: 0;
	}
	.mode {
		position: absolute;
		top: 12px;
		right: 12px;
		max-width: 50%;
		color: #fff;
	}
	.mode :global(.select.chip) {
		max-width: 100%;
		background: #121822b8;
		font-size: 11px;
	}
	.alert {
		outline: 2px solid var(--warn);
	}
	.rings {
		outline: 3px solid var(--good);
	}
	.weak {
		display: flex;
		align-items: center;
		gap: 3px;
		font-size: 12px;
		color: #ffc45c;
	}
	.state {
		position: absolute;
		top: 12px;
		left: 12px;
		background: #121822b8;
		font-size: 11px;
	}
	.state i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #ff8080;
	}
	.state .ok {
		background: #62e3a1;
	}
	.foot {
		position: absolute;
		inset: auto 0 0;
		padding: 30px 14px 12px;
		background: linear-gradient(0deg, #000b, transparent);
	}
	.foot .round {
		background: var(--amber);
		color: #453514;
	}
	.private {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 8px;
		background: #1b2233;
	}
	@container (max-width: 620px) {
		.cams {
			grid-template-columns: 1fr;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .cams {
		min-height: min-content;
		grid-auto-rows: 1fr;
	}
	:global([data-fit]) .cam {
		aspect-ratio: auto;
		min-height: 90px;
	}
	:global([data-fit~='1']) .top {
		margin-bottom: 7px;
	}
	:global([data-fit~='1']) .cam {
		min-height: 62px;
	}
	:global([data-fit~='2']) .mode {
		display: none;
	}
	:global([data-fit~='2']) .top {
		display: none;
	}
	:global([data-fit~='2']) .foot {
		padding: 12px 11px 6px;
	}
	:global([data-fit~='2']) .state {
		top: 7px;
		left: 7px;
	}
	:global([data-fit~='3']) .cam {
		min-height: 40px;
	}
	:global([data-fit~='3']) .state {
		display: none;
	}
</style>
