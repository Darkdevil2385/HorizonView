<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import type { ImportResult } from '$lib/import/legacy';
	import { t } from '$lib/i18n';
	import { slug } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	let { ondone }: { ondone?: () => void } = $props();
	let result = $state.raw<ImportResult>();
	let error = $state('');
	let busy = $state(false);
	const LABEL: Record<string, string> = { 'dashboard.yaml': 'Dashboard', 'dashboard-web.yaml': 'Web', 'dashboard-tablet.yaml': 'Tablet', 'dashboard-wall.yaml': 'Wall' };
	const files = $derived((app.boot?.imports ?? []).filter((f) => /^dashboard/.test(f) && !/bak|empty|demo|starter/.test(f)));

	async function read(file: string, text: () => Promise<string>) {
		busy = true;
		error = '';
		try {
			const ids = app.list.map((d) => d.id);
			const content = await text();
			const { importOwn, isOwn } = await import('$lib/import/own');
			if (/\.json$/i.test(file) || isOwn(content)) {
				result = importOwn(content, (n) => slug(n, ids), app.list.map((d) => d.name));
				return;
			}
			const name = LABEL[file] ?? file.replace(/\.ya?ml$/i, '').replace(/^dashboard[-_]?/, '').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
			const { importLegacy } = await import('$lib/import/legacy');
			result = importLegacy(content, slug(name, ids), name);
		} catch (e) {
			error = (e as Error).message;
		} finally {
			busy = false;
		}
	}
	async function take() {
		app.open(result!.dashboard, true);
		if (await app.save()) ondone?.();
	}
	const count = $derived(result?.dashboard.views.flatMap((v) => v.rows).flatMap((r) => r.columns).flatMap((c) => c.cards).length ?? 0);
</script>

{#if result}
	<h3>{t('„{name}“ gelesen: {views} Seiten, {cards} Karten', { name: result.dashboard.name, views: result.dashboard.views.length, cards: count })}</h3>
	{#if result.notes.length}<small>{t('Das ist anders als vorher:')}</small><ul>{#each result.notes as n (n)}<li>{n}</li>{/each}</ul>{/if}
	<div class="flex"><button class="btn" onclick={() => (result = undefined)}>{t('Zurück')}</button><button class="btn primary grow" disabled={app.saving} onclick={take}>{t('Übernehmen')}</button></div>
{:else}
	{#each files as f (f)}<button class="btn left" disabled={busy} onclick={() => read(f, async () => (await server.importFile(f)).text)}><Icon name="mdi:file-import-outline" size={19} />{LABEL[f] ?? f}<small>{f}</small></button>{/each}
	<label class="btn left"><Icon name="mdi:upload" size={19} />{t('Datei vom Computer wählen')}<input type="file" accept=".yaml,.yml,.json" onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) read(f.name, () => f.text()); }} /></label>
	<small>{t('Dein altes Horizon bleibt dabei unverändert.')} {t('Hier geht auch eine Datei, die du mit „Als Datei sichern“ gespeichert hast.')}</small>
{/if}
{#if error}<p class="bad">{error}</p>{/if}

<style>
	.left {
		justify-content: flex-start;
		position: relative;
		cursor: pointer;
	}
	input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	ul {
		padding-left: 18px;
		font-size: 13px;
		display: grid;
		gap: 5px;
	}
	.bad {
		color: var(--bad);
	}
</style>
