<script lang="ts">
	import { t } from '$lib/i18n';
	import { trouble } from '$lib/trouble/trouble.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Snippet } from 'svelte';

	/** Ein Fehler in einem Teil der Seite bleibt in diesem Teil. Alles andere läuft weiter. */
	interface Props {
		/** steht in der Fehlermeldung, z. B. `Kopfzeile` */
		name: string;
		/** Hinweis mit Knopf statt einer Lücke */
		loud?: boolean;
		/** Ersatz, solange es nicht geht */
		instead?: Snippet;
		children: Snippet;
	}
	let { name, loud = false, instead, children }: Props = $props();
	let again: ReturnType<typeof setTimeout> | undefined;
	function caught(e: unknown, reset: () => void) {
		console.error(`${name}:`, e);
		trouble.note(e, name);
		// Oft fehlte nur kurz ein Wert
		clearTimeout(again);
		again = setTimeout(reset, 60_000);
	}
	$effect(() => () => clearTimeout(again));
</script>

<svelte:boundary onerror={caught}>
	{@render children()}
	{#snippet failed(_error, reset)}
		{#if instead}{@render instead()}{/if}
		{#if loud}
			<div class="glass empty broken"><Icon name="mdi:alert-outline" />{t('Da ist etwas schiefgelaufen')}<span class="flex"><button class="btn" onclick={reset}>{t('Erneut versuchen')}</button><button class="btn" onclick={() => location.reload()}>{t('Neu laden')}</button></span></div>
		{/if}
	{/snippet}
</svelte:boundary>

<style>
	.broken {
		width: min(100%, 460px);
		margin: auto;
		padding: 24px;
	}
	.flex {
		flex-wrap: wrap;
		justify-content: center;
	}
</style>
