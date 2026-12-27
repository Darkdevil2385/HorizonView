<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
</script>

<div class="empty"><Icon name="mdi:puzzle-outline" /><b>{config.name || config.kind}</b>{t('Diese Karte gibt es in HorizonView noch nicht. Ihre alten Einstellungen sind aufgehoben.')}</div>
