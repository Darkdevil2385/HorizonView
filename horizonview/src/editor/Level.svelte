<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	/** „Einfach“ oder „Alles“, gilt für das ganze HorizonView */
	const easy = $derived(Boolean(app.settings.easy));
	const set = (on: boolean) => on !== easy && app.saveSettings({ easy: on });
</script>

<div class="seg" role="group" aria-label={t('Wie viel möchtest du einstellen?')}>
	<button type="button" class={{ on: easy }} aria-pressed={easy} onclick={() => set(true)}>{t('Einfach')}</button>
	<button type="button" class={{ on: !easy }} aria-pressed={!easy} onclick={() => set(false)}>{t('Alles')}</button>
</div>
