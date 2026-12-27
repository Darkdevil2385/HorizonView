<script lang="ts">
	import { matesOf } from '$cards/device';
	import { app } from '$lib/app.svelte';
	import { isGone, nameOf, number } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { joins, leaderOf, members } from '../multiroom/logic';
	import { toneOf } from './tone';

	/** Klang, Gruppe und Schlaftimer eines Lautsprechers */
	let { id }: { id: string } = $props();
	const tones = $derived(toneOf(matesOf(id, ha.registry)).filter((x) => ha.get(x.id) && !isGone(ha.get(x.id))));
	const me = $derived(ha.get(id));
	const platform = (x: string) => ha.registry.get(x)?.platform;
	/** Lautsprecher desselben Systems, die mitspielen können */
	const others = $derived(platform(id) ? [...ha.registry.values()].filter((e) => e.platform === platform(id) && e.entity_id.startsWith('media_player.') && !e.hidden_by && !e.disabled_by).map((e) => ha.get(e.entity_id)).filter((e) => e && !isGone(e) && joins(me, e, platform)).map((e) => e!) : []);
	const leader = $derived(me && leaderOf([me, ...others], id));
	const group = $derived(members(me));
	const join = (x: string) => (group.includes(x) ? app.call('media_player.unjoin', {}, { entity_id: x }) : app.call('media_player.join', { group_members: [x] }, { entity_id: leader?.entity_id ?? id }));
	const MINUTES = [15, 30, 60, 90];
	async function sleep(minutes: number) {
		await app.call(minutes ? 'sonos.set_sleep_timer' : 'sonos.clear_sleep_timer', minutes ? { sleep_time: minutes * 60 } : {}, { entity_id: id });
		app.say(minutes ? t('Musik geht in {n} Minuten aus', { n: minutes }) : t('Schlaftimer aus'));
	}
</script>

{#if tones.length}
	<section class="glass sheet">
		<span class="label">{t('Klang')}</span>
		{#each tones as x (x.id)}
			{const e = $derived(ha.get(x.id))}
			{#if x.id.startsWith('switch.')}<div class="between"><span>{t(x.label)}</span><Switch on={e?.state === 'on'} label={t(x.label)} onchange={(on) => app.call(`switch.turn_${on ? 'on' : 'off'}`, {}, { entity_id: x.id })} /></div>
			{:else}<div class="tone"><span class="cut">{t(x.label)}</span><Slider value={Number(e?.state) || 0} min={Number(e?.attributes.min ?? 0)} max={Number(e?.attributes.max ?? 100)} step={Number(e?.attributes.step ?? 1)} label={t(x.label)} onset={(value) => app.call('number.set_value', { value }, { entity_id: x.id })} /><small>{number(Number(e?.state) || 0, 1)}</small></div>{/if}
		{/each}
	</section>
{/if}
{#if others.length}
	<section class="glass sheet">
		<span class="label">{t('Zusammen spielen')}</span>
		<div class="chips">{#each others as o (o.entity_id)}<button class={['chip', { on: group.includes(o.entity_id) }]} aria-pressed={group.includes(o.entity_id)} onclick={() => join(o.entity_id)}>{nameOf(o)}</button>{/each}</div>
	</section>
{/if}
{#if platform(id) === 'sonos'}
	<section class="glass sheet">
		<span class="label">{t('Schlaftimer')}</span>
		<div class="chips">{#each MINUTES as n (n)}<button class="chip" onclick={() => sleep(n)}>{t('{n} Min.', { n })}</button>{/each}<button class="chip" onclick={() => sleep(0)}>{t('Aus')}</button></div>
	</section>
{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.tone {
		display: grid;
		grid-template-columns: minmax(90px, 1fr) 2fr 34px;
		align-items: center;
		gap: 10px;
	}
	.tone small {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
</style>
