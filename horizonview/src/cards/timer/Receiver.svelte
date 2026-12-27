<script lang="ts">
	import { flows } from '$lib/flows.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Select from '$lib/ui/Select.svelte';
	/** Handy, das Bescheid bekommt */
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	let list = $state.raw<[string, string][]>([]);
	$effect(() => void flows.receivers().then((r) => (list = r)));
	const options = $derived([['', t('Niemand')], ...list, ...(config.notify && !list.some(([id]) => id === config.notify) ? [[config.notify, config.notify] as [string, string]] : [])] as [string, string][]);
</script>

<Select label={t('Nachricht ans Handy')} value={config.notify ?? ''} {options} onchange={(v) => change((c) => (v ? (c.notify = v) : delete c.notify))} />
