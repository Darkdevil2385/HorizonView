<script lang="ts">
	import { app } from '$lib/app.svelte';
	import type { Slot } from '$lib/family/family';
	import { family } from '$lib/family/family.svelte';
	import { dayName } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { iso } from '../calendar/events';
	import { dateOf, daysOf, dishIcon, mealOf, shopping, slotName, slotsOf } from './plan';
	let { config }: { config: Config } = $props();
	$effect(family.watch);
	const meals = $derived(family.state.meals);
	const today = $derived(iso(app.now));
	const slots = $derived(slotsOf(config));
	const all = $derived(daysOf(config, app.now));
	const hero = $derived(config.view === 'today');
	const days = $derived(hero ? all.filter((d) => d > today) : all);
	const write = $derived(config.edit !== false);
	const items = $derived(config.todo && write ? shopping(meals, all.filter((d) => d >= today), slots).length : 0);
	const open = (day: string, slot: Slot) => app.more('meals', config, `${day}|${slot}`);
	const short = (day: string) => (config.view === 'tiles' ? dateOf(day).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric' }) : dayName(dateOf(day), app.now));
</script>

{#snippet dish(day: string, slot: Slot, large = false)}
	{const m = $derived(mealOf(meals, day, slot))}
	<svelte:element this={write ? 'button' : 'div'} class={['dish', { none: !m, large }]} aria-label={write ? `${dayName(dateOf(day), app.now)}, ${t(slotName(slot))}: ${m?.text ?? t('Noch nichts geplant')}` : undefined} role={write ? undefined : 'group'} onclick={write ? () => open(day, slot) : undefined}>
		{#if config.icons !== false}<span class="pic"><Icon name={m ? dishIcon(m.text) : write ? 'mdi:plus' : 'mdi:minus'} size={large ? 30 : 18} /></span>{/if}
		<span class="grow what">
			{#if slots.length > 1 || large}<small>{t(slotName(slot))}</small>{/if}
			<b>{m?.text ?? (large ? t('Noch nichts geplant') : '–')}</b>
		</span>
	</svelte:element>
{/snippet}

{#if config.head !== false}
	<div class="between head">
		<h3 class="cut">{config.title || t('Essensplan')}</h3>
		{#if items}<button class="chip" onclick={() => app.more('meals', config, 'shop')}><Icon name="mdi:cart-plus" size={15} />{t('Einkaufen')}<small>{items}</small></button>{/if}
	</div>
{/if}
<div class="plan" style:--tone={config.color || 'var(--accent)'}>
	{#if hero}<div class="now">{#each slots as slot (slot)}{@render dish(today, slot, true)}{/each}</div>{/if}
	<div class={['days', { tiles: config.view === 'tiles', few: days.length < 5 }]}>
		{#each days as day (day)}
			<div class={['day', { today: day === today, past: day < today }]}>
				<span class="name cut">{short(day)}</span>
				<div class="dishes">{#each slots as slot (slot)}{@render dish(day, slot)}{/each}</div>
			</div>
		{/each}
	</div>
</div>

<style>
	.head {
		margin-bottom: 10px;
	}
	.plan {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}
	.now {
		display: grid;
		gap: 8px;
	}
	.days {
		display: grid;
		flex: 1;
		align-content: space-between;
	}
	.few {
		align-content: start;
	}
	.day {
		display: grid;
		grid-template-columns: minmax(66px, 24%) minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		padding: 4px 0;
	}
	.day + .day {
		border-top: 1px solid var(--line);
	}
	.name {
		font-size: 12.5px;
		font-weight: 650;
		color: var(--dim);
	}
	.today .name {
		color: var(--fg);
		font-weight: 800;
	}
	.past {
		opacity: 0.5;
	}
	.dishes {
		display: grid;
		gap: 2px;
		min-width: 0;
	}
	.dish {
		display: flex;
		align-items: center;
		gap: 9px;
		width: 100%;
		min-width: 0;
		padding: 4px 6px;
		border-radius: 12px;
		text-align: left;
		transition: background 0.18s;
	}
	button.dish:hover {
		background: var(--box);
	}
	.pic {
		display: grid;
		place-items: center;
		flex: none;
		width: 30px;
		height: 30px;
		border-radius: 10px;
		background: color-mix(in srgb, var(--tone) 22%, transparent);
	}
	.none .pic {
		background: var(--box);
		color: var(--dim);
	}
	.none b {
		color: var(--dim);
		font-weight: 500;
	}
	.what {
		display: grid;
		font-size: 13.5px;
		line-height: 1.25;
	}
	.what b {
		overflow-wrap: anywhere;
		hyphens: auto;
	}
	.what small {
		font-size: 11px;
	}
	.today .dish:not(.none) {
		background: color-mix(in srgb, var(--tone) 14%, transparent);
	}
	.large {
		gap: 14px;
		padding: 14px;
		border-radius: 18px;
		background: color-mix(in srgb, var(--tone) 16%, transparent);
	}
	.large .pic {
		width: 54px;
		height: 54px;
		border-radius: 16px;
	}
	.large .what {
		font-size: clamp(17px, 7cqi, 23px);
	}
	.tiles {
		grid-template-columns: repeat(auto-fill, minmax(124px, 1fr));
		align-content: start;
		gap: 8px;
	}
	.tiles .day {
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		padding: 9px;
		border: 0;
		border-radius: 16px;
		background: var(--box);
	}
	.tiles .today {
		box-shadow: inset 0 0 0 2px var(--tone);
	}
	.tiles .dish {
		gap: 7px;
		padding: 3px 0;
		font-size: 12.5px;
	}
	.tiles .what {
		font-size: inherit;
	}
	.tiles .pic {
		width: 25px;
		height: 25px;
	}
	.tiles .today .dish:not(.none) {
		background: none;
	}
	:global([data-fit~='1']) .day {
		padding: 1px 0;
	}
	:global([data-fit~='1']) .large {
		padding: 9px;
	}
	:global([data-fit~='2']) .pic {
		width: 22px;
		height: 22px;
	}
	:global([data-fit~='2']) .dish {
		padding: 1px 4px;
	}
	:global([data-fit~='2']) .what:not(.large *) small {
		display: none;
	}
	:global([data-fit~='3']) .past {
		display: none;
	}
</style>
