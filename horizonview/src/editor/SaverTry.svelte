<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let {}: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
</script>

<button type="button" class="btn" onclick={() => (app.saver = true)}><Icon name="mdi:play-circle-outline" size={18} />{t('Jetzt ansehen')}</button>
