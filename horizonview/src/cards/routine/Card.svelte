<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Cheer from '$lib/family/Cheer.svelte';
	import Face from '$lib/family/Face.svelte';
	import { family } from '$lib/family/family.svelte';
	import { kidsOf, type Kid } from '$lib/family/kids';
	import { listOf, onDay, taskIcon, todosOf, type Task } from '$lib/family/tasks';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { countdown } from './countdown';
	let { config }: { config: Config } = $props();
	$effect(family.watch);
	const points = $derived(Math.max(0, Math.round(Number(config.points) || 0)));
	const list = $derived(listOf(config, 'routine'));
	const kids = $derived(kidsOf(config));
	const active = $derived(onDay(config.days, app.now));
	const rows = $derived(active ? todosOf((config.steps ?? []) as Config[], kids, family.state.ticks, list, app.now, () => points) : []);
	const time = $derived(active ? countdown(config, app.now) : undefined);
	const ready = $derived(rows.length > 0 && rows.every((r) => r.done === r.tasks.length));
	let cheer = $state<string>();
	let timer = 0;
	async function flip(kid: Kid, x: Task, last: boolean) {
		if (await family.change({ do: 'tick', list, task: x.name, who: kid.key, day: x.day, on: !x.done, points })) {
			if (x.done || !last || config.cheer === false) return;
			clearTimeout(timer);
			cheer = kid.key;
			timer = window.setTimeout(() => (cheer = undefined), 2600);
		}
	}
	$effect(() => () => clearTimeout(timer));
</script>

{#if config.head !== false || time}
	<div class="between head">
		<h3 class="cut">{config.head === false ? '' : config.title || t('Guten Morgen')}</h3>
		{#if time}<span class={['chip', 'time', time.tone, { ready }]}><Icon name={time.left ? 'mdi:walk' : 'mdi:door-open'} size={17} />{time.left ? t('noch {n} Min', { n: time.left }) : t('Zeit zu gehen!')}</span>{/if}
	</div>
	{#if time}<i class={['track', time.tone]} role="progressbar" aria-valuenow={time.left} aria-label={t('Zeit bis zum Losgehen')}><i style:width="{time.part * 100}%"></i></i>{/if}
{/if}
{#if !kids.length}
	<div class="empty"><Icon name="mdi:account-child" />{t('Trage in den Einstellungen der Karte ein Kind ein')}</div>
{:else if !active}
	<div class="empty"><Icon name="mdi:sleep" />{t('Heute ist frei')}</div>
{:else}
	<div class="kids">
		{#each rows as r (r.kid.key)}
			{const open = $derived(r.tasks.length - r.done)}
			{const next = $derived(r.tasks.find((x) => !x.done)?.name)}
			<div class="kid" style:--kid={r.kid.color}>
				<div class="flex"><Face kid={r.kid} size={38} part={r.tasks.length ? r.done / r.tasks.length : 0} /><span class="grow names"><b class="cut">{r.kid.name}</b><small>{open ? t('{done} von {n} geschafft', { done: r.done, n: r.tasks.length }) : t('Fertig!')}</small></span>{#if !open && r.tasks.length}<Icon name="mdi:party-popper" size={24} />{/if}</div>
				<div class={['steps', { list: config.view === 'list' }]}>
					{#each r.tasks as x (x.name)}
						<button class={['step', { done: x.done, next: x.name === next }]} role="checkbox" aria-checked={x.done} onclick={() => flip(r.kid, x, open === 1)}>
							<span class="pic"><Icon name={taskIcon(x)} size={config.view === 'list' ? 19 : 28} />{#if x.done}<span class="tick"><Icon name="mdi:check-bold" size={13} /></span>{/if}</span>
							<span class="text">{x.name}</span>
						</button>
					{/each}
				</div>
				{#if cheer === r.kid.key}<Cheer color={r.kid.color} />{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.head {
		margin-bottom: 9px;
	}
	.time {
		padding: 6px 12px;
		font-size: 14px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.ok {
		--now: var(--accent);
	}
	.soon {
		--now: #f0a83a;
	}
	.late {
		--now: var(--bad);
	}
	.time.soon,
	.time.late {
		background: color-mix(in srgb, var(--now) 28%, transparent);
	}
	.time.late:not(.ready) {
		animation: pulse 1.6s infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.6;
		}
	}
	.track {
		display: block;
		flex: none;
		height: 6px;
		margin-bottom: 13px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--box);
	}
	.track > i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--now);
		transition: width 1s linear;
	}
	.kids {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
		align-content: start;
		gap: 16px;
	}
	.kid {
		position: relative;
		display: grid;
		align-content: start;
		gap: 10px;
		min-width: 0;
	}
	.names {
		display: grid;
		line-height: 1.25;
	}
	.steps {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		gap: 8px;
	}
	.step {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 7px;
		min-width: 0;
		min-height: 94px;
		padding: 9px 6px;
		border-radius: 17px;
		background: var(--box);
		text-align: center;
		font-size: 12px;
		font-weight: 650;
		line-height: 1.2;
		transition: background 0.2s, transform 0.15s;
	}
	.step:hover {
		background: var(--hover);
	}
	.step:active {
		transform: scale(0.96);
	}
	.next {
		box-shadow: inset 0 0 0 2px var(--kid);
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
	}
	.tick {
		position: absolute;
		right: -11px;
		bottom: -5px;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #14202e;
		color: #fff;
	}
	.done {
		background: var(--kid);
		color: #14202e;
	}
	.done:hover {
		background: color-mix(in srgb, var(--kid) 85%, #fff);
	}
	.text {
		overflow-wrap: anywhere;
	}
	.list {
		grid-template-columns: minmax(0, 1fr);
		gap: 6px;
	}
	.list .step {
		grid-template-columns: 26px minmax(0, 1fr);
		justify-items: start;
		align-items: center;
		gap: 10px;
		min-height: 42px;
		padding: 5px 13px;
		border-radius: 13px;
		text-align: left;
		font-size: 13.5px;
	}
	@media (prefers-reduced-motion: reduce) {
		.time {
			animation: none !important;
		}
	}
	:global([data-fit~='1']) .step {
		min-height: 74px;
		padding-block: 5px;
	}
	:global([data-fit~='1']) .kids {
		gap: 10px;
	}
	:global([data-fit~='1']) .list .step {
		min-height: 32px;
	}
	:global([data-fit~='2']) .step {
		min-height: 52px;
	}
	:global([data-fit~='2']) .steps:not(.list) .text {
		display: none;
	}
	:global([data-fit~='2']) .list .step {
		min-height: 26px;
	}
</style>
