<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { SLOTS, type Meal, type Slot } from '$lib/family/family';
	import { family } from '$lib/family/family.svelte';
	import { dayName, nameOf, startOfDay } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { untrack } from 'svelte';
	import { iso } from '../calendar/events';
	import { dateOf, daysOf, dishIcon, favourites, mealOf, shopping, slotName, slotsOf } from './plan';

	/** Eine Mahlzeit (`2026-12-24|dinner`) oder die Zutaten der gezeigten Tage (`shop`) */
	let { config, tab }: { config: Config; tab?: string } = $props();
	$effect(family.watch);
	const today = $derived(iso(app.now));
	const shop = untrack(() => tab === 'shop');
	const [day, slot] = untrack(() => {
		const [d, s] = (tab ?? '').split('|');
		return [/^\d{4}-\d\d-\d\d$/.test(d) ? d : iso(app.now), SLOTS.find((x) => x === s) ?? 'dinner'] as [string, Slot];
	});
	const old = $derived(mealOf(family.state.meals, day, slot));
	let text = $state(untrack(() => old?.text ?? ''));
	let items = $state(untrack(() => (old?.items ?? []).join('\n')));
	let busy = $state(false);
	const wanted = $derived(items.split(/[\n,;]/).map((x) => x.trim()).filter(Boolean));
	const past = $derived(favourites(family.state.meals.filter((m) => m !== old), slot, today));
	/** Beim Tippen nur, was dazu passt */
	const ideas = $derived(past.filter((m) => m.text !== text.trim() && (!text.trim() || text === old?.text || m.text.toLowerCase().includes(text.trim().toLowerCase()))).slice(0, 12));
	const take = (m: Meal) => ((text = m.text), (items = (m.items ?? []).join('\n')));
	function dice() {
		// Aus der vorderen Hälfte, dort steht, was länger nicht dran war
		const pool = past.filter((m) => m.text !== text).slice(0, Math.max(3, Math.ceil(past.length / 2)));
		if (pool.length) take(pool[Math.floor(Math.random() * pool.length)]);
	}
	async function save(e?: Event) {
		e?.preventDefault();
		if (busy) return;
		busy = true;
		const ok = await family.change({ do: 'meal', day, slot, text, items: wanted });
		busy = false;
		if (ok) app.panel = undefined;
	}
	const targets = $derived([['', t('Bleibt hier')] as const, ...Array.from({ length: 14 }, (_, i) => iso(startOfDay(app.now, i))).filter((d) => d !== day).map((d) => [d, [dayName(dateOf(d), app.now), mealOf(family.state.meals, d, slot)?.text].filter(Boolean).join(' · ')] as const)]);
	async function swap(to: string) {
		if (to && (await family.change({ do: 'swap', day, slot, to }))) app.panel = undefined;
	}

	const list = $derived(shopping(family.state.meals, daysOf(config, app.now).filter((d) => d >= today), slotsOf(config)));
	const skip = new SvelteSet<string>();
	const chosen = $derived((shop ? list.map((x) => x.item) : wanted).filter((x) => !skip.has(x)));
	async function buy() {
		if (busy) return;
		busy = true;
		let n = 0;
		for (const item of chosen) if (await app.call('todo.add_item', { item }, { entity_id: config.todo })) n++;
		busy = false;
		if (!n) return;
		app.say(t('{n} Zutaten auf dem Einkaufszettel', { n }));
		if (shop) app.panel = undefined;
	}
	const focus = (el: HTMLInputElement) => {
		if (!untrack(() => old)) el.focus();
	};
</script>

{#if shop}
	<section class="glass sheet">
		<span class="label">{t('Zutaten der nächsten Tage')}</span>
		<div>
			{#each list as x (x.item)}
				{const on = $derived(!skip.has(x.item))}
				<button class="line" role="checkbox" aria-checked={on} onclick={() => (on ? skip.add(x.item) : skip.delete(x.item))}><Icon name={on ? 'mdi:checkbox-marked-circle' : 'mdi:checkbox-blank-circle-outline'} size={21} /><span class="grow">{x.item}</span><small class="cut">{x.from}</small></button>
			{:else}<div class="empty"><Icon name="mdi:cart-outline" />{t('Noch keine Zutaten eingetragen')}</div>{/each}
		</div>
		{#if config.todo && list.length}<button class="btn primary" disabled={busy || !chosen.length} onclick={buy}><Icon name="mdi:cart-plus" size={18} />{t('Auf „{name}“ setzen', { name: nameOf(ha.get(config.todo), config.todo) })}</button>{/if}
	</section>
{:else}
	<form class="glass sheet" onsubmit={save}>
		<span class="label">{dayName(dateOf(day), app.now)} · {t(slotName(slot))}</span>
		<div class="flex"><span class="round"><Icon name={dishIcon(text)} /></span><input class="field" maxlength="120" placeholder={t('Was gibt es?')} aria-label={t('Was gibt es?')} bind:value={text} {@attach focus} /></div>
		{#if past.length}
			<div class="chips">
				{#if past.length > 2}<button type="button" class="chip dice" onclick={dice}><Icon name="mdi:dice-multiple" size={15} />{t('Überrasch mich')}</button>{/if}
				{#each ideas as m (m.text)}<button type="button" class="chip" onclick={() => take(m)}>{m.text}</button>{/each}
			</div>
		{/if}
		<label class="stack ingredients"><small>{t('Zutaten, je Zeile eine. HorizonView merkt sie sich fürs nächste Mal.')}</small><textarea class="field" rows="4" aria-label={t('Zutaten')} bind:value={items}></textarea></label>
		{#if config.todo && wanted.length}<button type="button" class="btn" disabled={busy} onclick={buy}><Icon name="mdi:cart-plus" size={18} />{t('Zutaten auf den Einkaufszettel')}</button>{/if}
		<div class="flex">
			<button class="btn primary grow" disabled={busy || (!text.trim() && !old)}><Icon name="mdi:check" size={18} />{t('Speichern')}</button>
			{#if old}<button type="button" class="btn bad" disabled={busy} onclick={() => ((text = ''), save())}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>{/if}
		</div>
	</form>
	{#if old}<section class="glass sheet"><span class="label">{t('Mit einem anderen Tag tauschen')}</span><Select label={t('Mit einem anderen Tag tauschen')} value="" options={targets} onchange={swap} /></section>{/if}
{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip {
		max-width: 100%;
		min-height: 32px;
		white-space: normal;
		text-align: left;
	}
	.dice {
		background: var(--accent);
		color: var(--on-accent);
	}
	.ingredients {
		gap: 6px;
	}
	.line small {
		max-width: 45%;
	}
</style>
