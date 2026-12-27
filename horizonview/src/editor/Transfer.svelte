<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { customCards } from '$lib/custom.svelte';
	import { t } from '$lib/i18n';
		import { alike, lookKeys, transferLook } from '$lib/layout/transfer';
	import { titleOf } from '$lib/layout/title';
	import { allCards, findCard } from '$lib/layout/tree';
	import type { Card } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Aussehen einer Karte auf andere übernehmen */
	let { card }: { card: Card } = $props();
	let open = $state(false);
	let chosen = $state<string[]>([]);
	let what = $state({ style: true, glow: false, settings: false });
	const here = $derived(app.dash && findCard(app.dash, card.id)?.view.id);
	const groups = $derived((app.dash?.views ?? []).map((v) => ({ view: v, cards: allCards(v).filter((c) => c.id !== card.id) })).filter((g) => g.cards.length));
	const all = $derived(groups.flatMap((g) => g.cards));
	const kin = $derived(all.filter((c) => alike(card, c)));
	const keys = $derived(lookKeys(customCards.get(card.config.kind)?.fields ?? cardDef(card.type)?.fields ?? []));
	const picks = $derived([
		{ label: t('Diese Seite'), ids: groups.find((g) => g.view.id === here)?.cards.map((c) => c.id) ?? [] },
		{ label: t('Gleiche Art'), ids: kin.map((c) => c.id) },
		{ label: t('Alle Karten'), ids: all.map((c) => c.id) }
	].filter((p) => p.ids.length));
	const full = (ids: string[]) => ids.every((id) => chosen.includes(id));
	const flip = (ids: string[]) => (chosen = full(ids) ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])]);
	const targets = $derived(chosen.filter((id) => all.some((c) => c.id === id)));
	const ready = $derived(targets.length > 0 && (what.style || what.glow || (what.settings && targets.some((id) => kin.some((c) => c.id === id)))));
	function run() {
		const n = targets.length;
		app.change((d) => transferLook(d, card, targets, { style: what.style, glow: what.glow, keys: what.settings ? keys : undefined }));
		app.say(n === 1 ? t('Auf eine Karte übertragen') : t('Auf {n} Karten übertragen', { n }));
		open = false;
		chosen = [];
	}
</script>

{#if all.length}
	<button type="button" class="btn" aria-expanded={open} onclick={() => (open = !open)}><Icon name="mdi:format-paint" size={18} />{t('Auf andere Karten übertragen')}<Icon name={open ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} /></button>
	{#if open}
		<div class="transfer">
			<b>{t('Was übertragen?')}</b>
			<div class="between"><span>{t('Farben, Rand und Größe')}</span><Switch on={what.style} label={t('Farben, Rand und Größe')} onchange={(on) => (what.style = on)} /></div>
			<div class="between"><span>{t('Leuchtrahmen')}<br /><small>{t('Ohne die Bedingungen')}</small></span><Switch on={what.glow} label={t('Leuchtrahmen')} onchange={(on) => (what.glow = on)} /></div>
			{#if keys.length && kin.length}<div class="between"><span>{t('Anzeige-Einstellungen')}<br /><small>{t('Nur bei Karten gleicher Art, z. B. Ansicht und Spalten. Geräte und Namen bleiben.')}</small></span><Switch on={what.settings} label={t('Anzeige-Einstellungen')} onchange={(on) => (what.settings = on)} /></div>{/if}
			<b>{t('Wohin?')}</b>
			<div class="picks">{#each picks as p (p.label)}<button type="button" class={['chip', { on: full(p.ids) }]} aria-pressed={full(p.ids)} onclick={() => flip(p.ids)}>{p.label}<small>{p.ids.length}</small></button>{/each}</div>
			<div class="targets">
				{#each groups as g (g.view.id)}
					<small class="page">{g.view.name}</small>
					{#each g.cards as c (c.id)}
						{const def = $derived(cardDef(c.type))}
						{const on = $derived(chosen.includes(c.id))}
						<button type="button" class={['target', { on }]} aria-pressed={on} onclick={() => flip([c.id])}><Icon name={def?.icon ?? 'mdi:card-outline'} size={18} /><span class="cut"><b>{t(def?.name ?? c.type)}</b>{#if titleOf(c)}<small>{titleOf(c)}</small>{/if}</span><Icon name={on ? 'mdi:check-circle' : 'mdi:circle-outline'} size={18} /></button>
					{/each}
				{/each}
			</div>
			{#if what.style && !card.style}<small>{t('Diese Karte hat kein eigenes Aussehen. Die gewählten Karten werden damit zurückgesetzt.')}</small>{/if}
			<button type="button" class="btn primary" disabled={!ready} onclick={run}><Icon name="mdi:check" size={18} />{targets.length === 1 ? t('Auf eine Karte übertragen') : t('Auf {n} Karten übertragen', { n: targets.length })}</button>
		</div>
	{/if}
{/if}

<style>
	.transfer {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 11px;
		margin-top: 10px;
		padding: 14px;
		border-radius: 17px;
		background: var(--box);
		font-size: 13px;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.picks small {
		color: inherit;
		opacity: 0.7;
	}
	.targets {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 4px;
		max-height: 290px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.page {
		margin-top: 6px;
	}
	.target {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		padding: 6px 10px;
		border-radius: 12px;
		text-align: left;
	}
	.target:hover {
		background: var(--hover);
	}
	.target.on {
		background: color-mix(in srgb, var(--accent) 22%, transparent);
	}
	.target span {
		display: flex;
		align-items: baseline;
		gap: 7px;
	}
	.target b {
		font-weight: 650;
	}
</style>
