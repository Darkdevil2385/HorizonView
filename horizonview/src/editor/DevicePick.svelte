<script lang="ts">
	import type { CardDef } from '$cards/types';
	import { devicesOf, here, nameOfDevice, takeDevice, type Pick } from '$cards/device';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	/** Ein Gerät wählen statt jeden Sensor einzeln. Erkannte stehen vorn, über die Suche geht jedes. */
	let { type, pick, fields, config, change }: { type: string; pick: Pick; fields: CardDef['fields']; config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	let open = $state(false);
	let query = $state('');
	let taken = $state<string[]>();

	interface Row {
		device: string;
		name: string;
		sub: string;
		config: () => Config;
	}
	const rows = $derived.by((): Row[] => {
		if (!open) return [];
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		return untrack(() => {
			const home = here();
			const about = (id: string) => {
				const d = ha.devices.get(id);
				return [d?.manufacturer, d?.model, ha.areas.find((a) => a.area_id === d?.area_id)?.name].filter(Boolean).join(' · ');
			};
			const known = pick.find(home).map((f): Row => ({ device: f.device, name: f.name, sub: about(f.device), config: () => f.config }));
			const others = words.length ? [...devicesOf(home)].filter(([id]) => !known.some((k) => k.device === id)).map(([id, ids]): Row => ({ device: id, name: nameOfDevice(ha.devices.get(id)) || ids[0], sub: about(id), config: () => pick.from(id, ids, home) })) : [];
			return [...known, ...others].filter((r) => words.every((w) => `${r.name} ${r.sub}`.toLowerCase().includes(w))).slice(0, 40);
		});
	});
	const labels = new Map(untrack(() => fields).map((f) => [f.key, f.label]));
	function take(row: Row) {
		const found = JSON.parse(JSON.stringify(row.config())) as Config;
		change((c) => takeDevice(c, found, pick.keys));
		taken = [...new Set(Object.entries(found).filter(([key, v]) => !['name', 'icon', 'profile', 'title'].includes(key) && (Array.isArray(v) ? v.length : v)).map(([key]) => t(labels.get(key) ?? key)))];
		open = false;
		query = '';
	}
	const focus = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>

<section>
	{#if !open}<button class="btn" onclick={() => (open = true)}><Icon name="mdi:devices" size={18} />{t('Gerät wählen und Sensoren finden')}</button>
	{:else}
		<div class="flex"><input class="field" type="search" placeholder={t('Name, Marke oder Raum')} aria-label={t('Gerät suchen')} bind:value={query} {@attach focus} /><button class="btn" onclick={() => (open = false)}>{t('Schließen')}</button></div>
		<div class="hits">
			{#each rows as r (r.device)}<button class="line" onclick={() => take(r)}><span class="grow"><b class="cut">{r.name}</b><small class="cut">{r.sub}</small></span></button>
			{:else}<small>{query ? t('Nichts gefunden') : t('Von selbst wurde keines erkannt. Suche oben nach deinem Gerät.')}</small>{/each}
		</div>
		{#if rows.length && !query}<small>{t('Nicht dabei? Suche oben nach dem Namen, dann stehen hier alle Geräte.')}</small>{/if}
	{/if}
	{#if taken && !open}<small role="status">{taken.length ? t('Gefunden: {names}. Alles Weitere kannst du unten selbst wählen.', { names: taken.join(', ') }) : t('An diesem Gerät wurde nichts Passendes gefunden. Du kannst unten jeden Sensor selbst wählen.')}</small>{/if}
	{#if open || taken}<button class="btn" onclick={() => (app.panel = { kind: 'report', card: type, from: app.panel })}><Icon name="mdi:file-send-outline" size={18} />{t('Gerät nicht richtig erkannt?')}</button>{/if}
</section>

<style>
	section {
		display: grid;
		gap: 8px;
	}
	section > .btn {
		justify-self: start;
	}
	.hits {
		display: grid;
		gap: 2px;
		max-height: 300px;
		overflow-y: auto;
	}
	.grow > * {
		display: block;
	}
</style>
