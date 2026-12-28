<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { downloadYaml, listed } from './dashboardFiles.svelte';

	/** Dashboards als YAML öffnen und auf dem Computer speichern */
	const all = $derived(listed());
	async function saveAll() {
		const { toYaml } = await import('$lib/import/own');
		for (const d of all) {
			downloadYaml(d.id, toYaml(d));
			// Mehrere Dateien auf einmal verschluckt mancher Browser
			await new Promise((r) => setTimeout(r, 400));
		}
	}
</script>

<button class="btn" onclick={() => (app.yaml = app.dash!.id)}><Icon name="mdi:code-braces" size={18} />{t('Als YAML ansehen und speichern')}</button>
{#if all.length > 1}<button class="btn" onclick={saveAll}><Icon name="mdi:download-multiple" size={18} />{t('Alle {n} Dashboards speichern', { n: all.length })}</button>{/if}
