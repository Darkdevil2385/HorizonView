<script lang="ts">
	import { t } from '$lib/i18n';
	import { install } from '$lib/install.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	const TEXT = {
		sidebar: t('Das geht nicht aus der Seitenleiste von Home Assistant heraus. Öffne HorizonView an seiner eigenen Adresse (Add-on → Konfiguration → Netzwerk).'),
		installed: t('HorizonView läuft hier schon als App.'),
		ready: t('Ohne Adressleiste, mit eigenem Symbol auf dem Gerät.'),
		apple: t('In Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Danach einmal neu anmelden.'),
		insecure: t('Der Browser installiert Apps nur über eine sichere Adresse, die mit https beginnt.'),
		manual: t('Im Menü des Browsers „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.')
	};
</script>

<small>{TEXT[install.state]}</small>
{#if install.state === 'ready'}<button class="btn primary" onclick={() => install.run()}><Icon name="mdi:cellphone-arrow-down" size={18} />{t('Als App installieren')}</button>{/if}
