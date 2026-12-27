<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';

	/** Auswahl der Sprache. Viele passen nicht nebeneinander, dann eine Liste. */
	let { onpick }: { onpick: (code: string, name: string) => void } = $props();
	const value = $derived(app.settings.language ?? 'de');
</script>

{#if app.languages.length < 4}
	<div class="seg">{#each app.languages as [id, label] (id)}<button class={{ on: value === id }} aria-pressed={value === id} lang={id} onclick={() => onpick(id, label)}>{label}</button>{/each}</div>
{:else}
	<select class="field" aria-label={t('Sprache')} {value} onchange={(e) => { const id = e.currentTarget.value; onpick(id, app.languages.find((l) => l[0] === id)![1]); }}>{#each app.languages as [id, label] (id)}<option value={id}>{label}</option>{/each}</select>
{/if}
