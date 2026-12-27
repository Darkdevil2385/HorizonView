<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Face from '$lib/family/Face.svelte';
	import { family } from '$lib/family/family.svelte';
	import { kidsOf } from '$lib/family/kids';
	import { pointsPerDay } from '$lib/family/tasks';
	import { relative } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	/** Punkte eines Kindes, `tab` ist seine Kennung */
	let { config, tab }: { config: Config; tab?: string } = $props();
	$effect(family.watch);
	const kids = $derived(kidsOf(config));
	let picked = $state(untrack(() => tab));
	const kid = $derived(kids.find((k) => k.key === picked) ?? kids[0]);
	const score = $derived(kid ? (family.state.scores[kid.key] ?? 0) : 0);
	const rewards = $derived(((config.rewards ?? []) as Config[]).filter((r) => r.name).map((r) => ({ name: String(r.name), icon: r.icon || 'mdi:gift', points: Math.max(1, Math.round(Number(r.points) || 20)) })).sort((a, b) => a.points - b.points));
	const week = $derived(kid ? pointsPerDay(family.state.ticks, kid.key, app.now) : []);
	const most = $derived(Math.max(1, ...week.map((d) => d.points)));
	const history = $derived(family.state.entries.filter((e) => e.who === kid?.key).slice(0, 12));
	const may = $derived(!config.adult || ha.isAdmin);
	let busy = $state(false);
	async function give(name: string, points: number) {
		if (busy || !kid) return;
		busy = true;
		await family.change({ do: 'points', who: kid.key, name, points });
		busy = false;
	}
	const redeem = (r: { name: string; points: number }) => confirm(t('„{name}“ für {n} Punkte einlösen?', { name: r.name, n: r.points })) && give(r.name, -r.points);
</script>

{#if kids.length > 1}<div class="seg">{#each kids as k (k.key)}<button class={{ on: k.key === kid?.key }} aria-pressed={k.key === kid?.key} onclick={() => (picked = k.key)}>{k.name}</button>{/each}</div>{/if}
{#if kid}
	<section class="glass sheet" style:--kid={kid.color}>
		<div class="flex"><Face {kid} size={58} /><span class="grow"><b class="score"><Icon name="mdi:star" size={26} />{score}</b><small>{t('Punkte')}</small></span>
			{#if may}<span class="flex"><button class="round s" aria-label={t('Einen Punkt abziehen')} disabled={busy || score < 1} onclick={() => give(t('Abzug'), -1)}><Icon name="mdi:minus" /></button><button class="round s" aria-label={t('Einen Punkt schenken')} disabled={busy} onclick={() => give(t('Extra'), 1)}><Icon name="mdi:plus" /></button><button class="chip" disabled={busy} aria-label={t('Fünf Punkte schenken')} onclick={() => give(t('Extra'), 5)}>+5</button></span>{/if}
		</div>
		<div class="bars">{#each week as d (d.date.getTime())}<span title="{d.date.toLocaleDateString(locale(), { weekday: 'long' })}: {d.points}"><b>{d.points || ''}</b><i style:height="{(d.points / most) * 46 + 3}px"></i><small>{d.date.toLocaleDateString(locale(), { weekday: 'short' })}</small></span>{/each}</div>
	</section>
	<section class="glass sheet" style:--kid={kid.color}>
		<span class="label">{t('Belohnungen')}</span>
		{#each rewards as r (r.name)}
			{const enough = $derived(score >= r.points)}
			<div class="reward">
				<span class={['pic', { enough }]}><Icon name={r.icon} /></span>
				<span class="grow"><b class="cut">{r.name}</b><small>{enough ? t('{n} Punkte', { n: r.points }) : t('Noch {n} von {all} Punkten', { n: r.points - Math.max(0, score), all: r.points })}</small><i class="bar"><i style:width="{Math.min(100, Math.max(0, score / r.points) * 100)}%"></i></i></span>
				{#if may}<button class={['btn', { primary: enough }]} disabled={!enough || busy} onclick={() => redeem(r)}>{t('Einlösen')}</button>{/if}
			</div>
		{:else}<small>{t('Belohnungen trägst du in den Einstellungen der Karte ein.')}</small>{/each}
	</section>
	{#if history.length}
		<section class="glass sheet">
			<span class="label">{t('Zuletzt')}</span>
			<div>{#each history as e (e.id)}<div class="line"><span class="grow"><b class="cut">{e.name || t('Extra')}</b><br /><small>{relative(new Date(e.at), app.now)}</small></span><b>{e.points > 0 ? '+' : '−'}{Math.abs(e.points)}</b>{#if may}<button class="round s" aria-label={t('{name} zurücknehmen', { name: e.name })} title={t('Rückgängig')} onclick={() => family.change({ do: 'undo', id: e.id })}><Icon name="mdi:undo" /></button>{/if}</div>{/each}</div>
		</section>
	{/if}
{/if}

<style>
	.score {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 30px;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.score > :global(svg) {
		color: #ffc94d;
	}
	.bars {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		align-items: end;
		gap: 6px;
		min-height: 86px;
	}
	.bars span {
		display: grid;
		justify-items: center;
		gap: 3px;
		font-size: 11px;
	}
	.bars i {
		width: 100%;
		max-width: 30px;
		border-radius: 6px 6px 3px 3px;
		background: var(--kid);
		transition: height 0.3s;
	}
	.reward {
		display: flex;
		align-items: center;
		gap: 11px;
	}
	.reward > .grow {
		display: grid;
		gap: 3px;
	}
	.pic {
		display: grid;
		place-items: center;
		flex: none;
		width: 40px;
		height: 40px;
		border-radius: 13px;
		background: var(--box);
		font-size: 20px;
	}
	.enough {
		background: var(--kid);
		color: #14202e;
	}
	.bar {
		height: 5px;
		border-radius: 5px;
		overflow: hidden;
		background: var(--box);
	}
	.bar > i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--kid);
	}
</style>
