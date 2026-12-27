<script lang="ts">
	import { captureQuick } from '$lib/entity/climate';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	/** Statt alles einzeln einzutragen: Klimaanlage einstellen, dann merken */
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const e = $derived(ha.get(config.entity));
</script>

<button type="button" class="btn" disabled={isGone(e)} onclick={() => change((c) => (c.quick = [...(c.quick ?? []), captureQuick(e!.state, e!.attributes)]))}><Icon name="mdi:content-save-outline" size={18} />{t('Jetzige Einstellung merken')}</button>
