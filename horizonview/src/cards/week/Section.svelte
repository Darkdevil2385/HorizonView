<script lang="ts">
	/** Der Wochenplan als Abschnitt im Fenster eines Geräts. Der Zurück-Pfeil führt wieder dorthin. */
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { guarded } from '$lib/safe';
	import { canWeek } from '$lib/week';
	import Card from './Card.svelte';

	let { id }: { id: string } = $props();
	const shown = $derived(canWeek(id) && !guarded(ha.get(id), id));
</script>

{#if shown}<section class="glass sheet"><span class="label">{t('Wochenplan')}</span><Card config={{ entities: [id], inside: true, view: 'week', back: app.panel }} /></section>{/if}

<style>
	section {
		display: grid;
		align-content: start;
		gap: 10px;
	}
</style>
