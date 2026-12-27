<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Cheer from '$lib/family/Cheer.svelte';
	import Face from '$lib/family/Face.svelte';
	import { family } from '$lib/family/family.svelte';
	import { kidsOf, type Kid } from '$lib/family/kids';
	import { listOf, taskIcon, todosOf, type Task } from '$lib/family/tasks';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
	$effect(family.watch);
	const counts = $derived(config.points !== false);
	const list = $derived(listOf(config, 'chores'));
	/** Steht jedes Kind auf einer eigenen Karte, müssen „Reihum“ und „Wer zuerst kommt“ trotzdem alle kennen */
	const everyone = $derived(kidsOf({ kids: config.siblings ?? config.kids }));
	const own = $derived(new Set(kidsOf(config).map((k) => k.key)));
	const rows = $derived(todosOf((config.tasks ?? []) as Config[], everyone, family.state.ticks, list, app.now, (x) => (counts ? Math.max(0, Math.round(Number(x.points) || 0)) : 0)).filter((r) => own.has(r.kid.key)));
	let cheer = $state<string>();
	let timer = 0;
	async function flip(kid: Kid, x: Task, last: boolean) {
		if (await family.change({ do: 'tick', list, task: x.name, who: kid.key, day: x.day, on: !x.done, points: x.points, once: x.once })) {
			if (x.done || !last || config.cheer === false) return;
			clearTimeout(timer);
			cheer = kid.key;
			timer = window.setTimeout(() => (cheer = undefined), 2600);
		}
	}
	$effect(() => () => clearTimeout(timer));
</script>

{#if config.head !== false && !config.one}<h3 class="cut head">{config.title || t('Aufgaben')}</h3>{/if}
{#if !everyone.length}
	<div class="empty"><Icon name="mdi:account-child" />{t('Trage in den Einstellungen der Karte ein Kind ein')}</div>
{:else}
	<div class="kids">
		{#each rows as r (r.kid.key)}
			{const open = $derived(r.tasks.length - r.done)}
			{const shown = $derived(config.hideDone ? r.tasks.filter((x) => !x.done) : r.tasks)}
			<div class="kid" style:--kid={r.kid.color}>
				<div class="flex">
					<Face kid={r.kid} part={r.tasks.length ? r.done / r.tasks.length : 0} />
					<span class="grow names"><b class="cut">{r.kid.name}</b><small>{!r.tasks.length ? t('Heute nichts zu tun') : open ? t('{done} von {n} geschafft', { done: r.done, n: r.tasks.length }) : t('Alles geschafft!')}</small></span>
					{#if counts}<button class="chip stars" aria-label={t('Punkte von {name}: {n}', { name: r.kid.name, n: family.state.scores[r.kid.key] ?? 0 })} onclick={() => app.more('chores', config, r.kid.key)}><Icon name="mdi:star" size={16} />{family.state.scores[r.kid.key] ?? 0}</button>{/if}
				</div>
				{#each shown as x (x.name)}
					<button class={['task', { done: x.done }]} role="checkbox" aria-checked={x.done} onclick={() => flip(r.kid, x, open === 1)}>
						<span class="pic"><Icon name={x.done ? 'mdi:check-bold' : taskIcon(x)} size={19} /></span>
						<span class="grow text">{x.name}{#if x.weekly || x.once}<small>{x.weekly ? t('diese Woche') : t('wer zuerst kommt')}</small>{/if}</span>
						{#if x.points}<small class="worth">+{x.points}</small>{/if}
					</button>
				{/each}
				{#if cheer === r.kid.key}<Cheer color={r.kid.color} />{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.head {
		margin-bottom: 11px;
	}
	.kids {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
		align-content: start;
		gap: 16px;
	}
	.kid {
		position: relative;
		display: grid;
		align-content: start;
		gap: 6px;
		min-width: 0;
	}
	.names {
		display: grid;
		line-height: 1.25;
	}
	.stars {
		min-height: 32px;
		font-size: 14px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.stars > :global(svg) {
		color: #ffc94d;
	}
	.task {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 44px;
		min-width: 0;
		padding: 5px 11px 5px 6px;
		border-radius: 14px;
		background: var(--box);
		text-align: left;
		font-size: 13.5px;
		font-weight: 600;
		transition: background 0.2s, opacity 0.2s;
	}
	.task:hover {
		background: var(--hover);
	}
	.task:active .pic {
		transform: scale(0.88);
	}
	.pic {
		display: grid;
		place-items: center;
		flex: none;
		width: 33px;
		height: 33px;
		border-radius: 11px;
		background: color-mix(in srgb, var(--kid) 28%, transparent);
		transition: background 0.2s, transform 0.15s;
	}
	.done .pic {
		background: var(--kid);
		color: #14202e;
	}
	.done .text {
		opacity: 0.6;
		text-decoration: line-through;
	}
	.text {
		display: grid;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.text small {
		font-size: 11px;
		font-weight: 500;
	}
	.worth {
		font-weight: 800;
	}
	:global([data-fit~='1']) .task {
		min-height: 36px;
		padding-block: 2px;
	}
	:global([data-fit~='1']) .kids {
		gap: 10px;
	}
	:global([data-fit~='2']) .text small {
		display: none;
	}
	:global([data-fit~='2']) .pic {
		width: 26px;
		height: 26px;
	}
	:global([data-fit~='2']) .task {
		min-height: 30px;
	}
	:global([data-fit~='3']) .done {
		display: none;
	}
</style>
