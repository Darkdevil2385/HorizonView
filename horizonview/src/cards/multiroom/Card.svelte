<script lang="ts">
	import type { HassEntity } from 'home-assistant-js-websocket';
	import { app } from '$lib/app.svelte';
	import { isGone, nameOf, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { titleOf } from '../media/apps';
	import { can } from '../media/info';
	import { joins, leaderOf, members, plays, together } from './logic';

	let { config }: { config: Config } = $props();
	const all = $derived(((config.players ?? []) as Config[]).filter((p) => p.entity).map((p) => ({ name: p.name as string | undefined, icon: p.icon as string | undefined, id: p.entity as string, max: Number(p.max) || 100, e: ha.get(p.entity) })));
	const known = $derived(all.map((p) => p.e).filter((e): e is HassEntity => Boolean(e)));
	/** Von Hand gewählter Raum, dessen Musik die anderen übernehmen */
	let chosen = $state<string>();
	const leader = $derived(leaderOf(known, chosen));
	const group = $derived(members(leader));
	const platform = (id: string) => ha.registry.get(id)?.platform;
	const asleep = (e: HassEntity | undefined) => !e || isGone(e) || e.state === 'off' || e.state === 'standby';
	const rows = $derived(all.filter((p) => config.off !== false || !asleep(p.e)));
	const loud = $derived(all.filter((p) => plays(p.e) && p.e!.attributes.volume_level !== undefined && can(p.e!.attributes, 'volume')).map((p) => ({ id: p.id, level: Number(p.e!.attributes.volume_level) })));
	const peak = $derived(Math.max(0, ...loud.map((l) => l.level)) * 100);
	const active = $derived(all.filter((p) => plays(p.e)));
	const nameFor = (id: string) => all.find((p) => p.id === id)?.name || nameOf(ha.get(id), id);
	const song = $derived(leader && !asleep(leader) ? [titleOf(leader.attributes), leader.attributes.media_artist].filter(Boolean).join(' · ') : '');
	const art = $derived(asleep(leader) ? undefined : ha.url(leader?.attributes.entity_picture));
	let broken = $state<string>();
	const setLevel = (id: string, level: number) => {
		const max = (all.find((p) => p.id === id)?.max ?? 100) / 100;
		void app.call('media_player.volume_set', { volume_level: Math.min(max, level) }, { entity_id: id });
	};
	const join = (id: string) => (group.includes(id) ? app.call('media_player.unjoin', {}, { entity_id: id }) : app.call('media_player.join', { group_members: [id] }, { entity_id: leader!.entity_id }));
	const stop = () => app.call('media_player.media_pause', {}, { entity_id: active.map((p) => p.id) });
</script>

{#if !all.length}<div class="empty"><Icon name="mdi:speaker-multiple" />{t('Wähle deine Lautsprecher')}</div>
{:else}
	<div class="head">
		{#if art && broken !== art}<img src={art} alt="" onerror={() => (broken = art)} />{:else}<span class="round"><Icon name="mdi:speaker-multiple" /></span>{/if}
		<button class="grow" onclick={() => leader && app.details(leader.entity_id)}><b class="cut">{song || config.title || t('Musik')}</b><small class="cut">{active.length ? t('Spielt in {names}', { names: active.map((p) => nameFor(p.id)).join(', ') }) : t('Gerade spielt nichts')}</small></button>
		{#if leader && !asleep(leader)}<button class="round s" aria-label={plays(leader) ? t('Pause') : t('Abspielen')} onclick={() => app.call('media_player.media_play_pause', {}, { entity_id: leader.entity_id })}><Icon name={plays(leader) ? 'mdi:pause' : 'mdi:play'} /></button>{/if}
		{#if active.length > 1}<button class="round s" aria-label={t('Überall Pause')} title={t('Überall Pause')} onclick={stop}><Icon name="mdi:stop" /></button>{/if}
	</div>
	{#if config.main !== false && loud.length > 1}<div class="row all"><span class="grow"><b>{t('Alle zusammen')}</b></span><Slider value={peak} label={t('Alle zusammen')} onset={(n) => together(loud, n / 100).forEach((l) => setLevel(l.id, l.level))} /><span class="level">{Math.round(peak)} %</span></div>{/if}
	{#each rows as p (p.id)}
		{const a = $derived(p.e?.attributes)}
		{const level = $derived(a?.volume_level === undefined ? undefined : Number(a.volume_level) * 100)}
		{const with_ = $derived(p.id === leader?.entity_id || group.includes(p.id))}
		<div class={['row', { sleeps: asleep(p.e) }]}>
			<button class="grow" aria-pressed={p.id === leader?.entity_id} onclick={() => (chosen = p.id)}><b class="cut"><Icon name={p.icon || (plays(p.e) ? 'mdi:speaker-play' : 'mdi:speaker')} size={18} />{nameFor(p.id)}</b><small class="cut">{plays(p.e) ? titleOf(a ?? {}) || stateText(p.e) : stateText(p.e)}</small></button>
			{#if level !== undefined && !asleep(p.e) && can(a, 'volume')}<Slider value={level} max={p.max} label={t('Lautstärke {name}', { name: nameFor(p.id) })} onset={(n) => setLevel(p.id, n / 100)} /><span class="level">{Math.round(level)} %</span>{/if}
			{#if config.join !== false && joins(leader, p.e, platform)}<button class={['round s', { on: with_ }]} aria-pressed={with_} aria-label={t('{name} mitspielen lassen', { name: nameFor(p.id) })} title={with_ ? t('Aus der Gruppe nehmen') : t('Mitspielen lassen')} onclick={() => join(p.id)}><Icon name={with_ ? 'mdi:link-variant' : 'mdi:link-variant-plus'} /></button>{/if}
		</div>
	{/each}
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		gap: 11px;
		margin-bottom: 11px;
	}
	.head img {
		width: 52px;
		height: 52px;
		border-radius: 13px;
		object-fit: cover;
	}
	.grow {
		text-align: left;
	}
	.grow > * {
		display: block;
	}
	.grow :global(svg) {
		margin-right: 6px;
		vertical-align: -4px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 11px;
		min-height: 54px;
		margin-top: 8px;
		padding: 7px 11px;
		border-radius: 17px;
		background: var(--box);
	}
	.row .grow {
		flex: 1 1 90px;
		min-width: 0;
	}
	.row :global(input) {
		flex: 1.4 1 90px;
		width: 0;
		min-width: 70px;
	}
	.all {
		background: var(--hover);
	}
	.sleeps {
		opacity: 0.65;
	}
	.level {
		min-width: 42px;
		text-align: right;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
</style>
