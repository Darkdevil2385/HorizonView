<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';

	/** Seite ohne Karten: sagt, was zu tun ist, und führt gleich hin */
	let { onadd }: { onadd: () => void } = $props();
</script>

<div class="glass empty">
	<Icon name="mdi:view-dashboard-edit-outline" />
	{t('Diese Seite ist noch leer.')}
	{#if app.editing}<button class="btn primary" onclick={onadd}><Icon name="mdi:plus" size={18} />{t('Erste Karte hinzufügen')}</button>
	{:else if ha.isAdmin}<button class="btn primary" onclick={() => guard.edit()}><Icon name="mdi:pencil-outline" size={18} />{t('Seite füllen')}</button>{/if}
</div>

<style>
	.btn {
		margin: 12px auto 0;
	}
</style>
