<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { Weather } from './data.svelte';
	import Free from './Free.svelte';
	import type { Part } from './parts';
	let { config }: { config: Config } = $props();
	const data = new Weather(() => config, () => (config.free.parts as Part[]).some((p) => p.kind === 'hours'));
</script>

<div class="whole">
	<Free free={config.free} {data} sky={Boolean(config.sky)} />
	<button aria-label={t('Ganze Vorhersage')} onclick={() => app.more('weather', config)}></button>
</div>

<style>
	/* Bis an den Rand der Karte, damit die Teile überall stehen können */
	.whole {
		--edge: calc(-1 * var(--pad-own, var(--pad)));
		position: relative;
		flex: 1 0 auto;
		display: grid;
		margin: var(--edge);
		border-radius: inherit;
	}
	/* Ist die Karte in ihrer Zeile höher, füllt sie den Platz */
	.whole > :global(.free) {
		align-self: stretch;
	}
	button {
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	/* Frei angeordnet gibt das Dashboard die Höhe vor */
	:global([data-fit]) .whole {
		flex: 1 1 0;
		min-height: 0;
		grid-template-rows: minmax(0, 1fr);
	}
	:global([data-fit]) .whole > :global(.free) {
		aspect-ratio: auto;
	}
</style>
