<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Dashboard } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';

	/** Nur aussuchen, sonst nichts: für Benutzer ohne Admin-Rechte */
	function open(d: Dashboard) {
		if (d.id !== app.dash?.id) app.open(d, true);
		app.panel = undefined;
	}
</script>

<small>{t('Dieses Gerät merkt sich, welches du hier wählst.')}</small>
{#each app.list as d (d.id)}<button class="line" aria-pressed={d.id === app.dash?.id} onclick={() => open(d)}><Icon name={d.id === app.dash?.id ? 'mdi:radiobox-marked' : 'mdi:radiobox-blank'} size={20} /><span class="grow cut">{d.name}</span></button>{/each}
