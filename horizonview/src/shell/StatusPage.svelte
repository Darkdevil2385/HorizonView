<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	const TEXT = {
		connecting: ['Verbinde mit Home Assistant …', ''],
		ready: ['Lade Geräte …', ''],
		lost: ['Home Assistant ist gerade nicht erreichbar', 'Neuer Versuch läuft von selbst.'],
		denied: ['Anmeldung nicht möglich', 'Lade die Seite neu und melde dich bei Home Assistant an.'],
		sidebar: ['Öffne HorizonView über Home Assistant', 'Diese Adresse funktioniert nur in der Seitenleiste von Home Assistant.']
	} as const;
	const text = $derived(TEXT[ha.status]);
</script>

<div class="page">
	<img class={{ turn: ha.status === 'connecting' || ha.status === 'ready' }} src="./logo.svg" alt="HorizonView" />
	<h2>{t(app.failed || text[0])}</h2>
	{#if text[1] && !app.failed}<p class="dim">{t(text[1])}</p>{/if}
	{#if ha.status === 'denied' || app.failed}<button class="btn primary" onclick={() => location.reload()}>{t('Neu laden')}</button>{/if}
</div>

<style>
	.page {
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		padding: 24px;
		text-align: center;
	}
	img {
		width: 120px;
	}
	.turn {
		animation: breathe 2.4s ease-in-out infinite;
	}
	@keyframes breathe {
		50% {
			opacity: 0.55;
			transform: scale(0.95);
		}
	}
</style>
