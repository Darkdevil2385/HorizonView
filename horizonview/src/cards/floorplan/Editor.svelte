<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Floor } from './plan';
	import Studio from './Studio.svelte';

	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const floors = $derived((config.floors ?? []) as Floor[]);
	const count = $derived(floors.reduce((n, f) => n + f.rooms.length + f.things.length + (f.items?.length ?? 0) + (f.image ? 1 : 0), 0));
	let drawing = $state(false);
</script>

<button type="button" class="btn primary" onclick={() => (drawing = true)}><Icon name="mdi:pencil-ruler" size={20} />{count ? t('Grundriss bearbeiten') : t('Grundriss zeichnen')}</button>
<small>{t('Öffnet eine große Zeichenfläche: Räume aufziehen oder ein Bild hochladen, dann Geräte, Möbel, Texte und Flächen frei verteilen.')}</small>
{#if drawing}<Studio {config} {change} onclose={() => (drawing = false)} />{/if}

<style>
	button {
		min-height: 48px;
	}
</style>
