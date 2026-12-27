<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	let { config, change }: { config: Config; change: (fn: (c: Config) => void) => void } = $props();
	const sources = $derived(((config.sources ?? []) as Config[]).filter((s) => s.entity));
</script>

<Select label={t('Standard-Gerät')} value={sources.some((s) => s.entity === config.source) ? config.source : ''} options={[['', t('Das oberste')], ...sources.map((s) => [String(s.entity), String(s.name || nameOf(ha.get(s.entity), s.entity))] as const)]} onchange={(v) => change((c) => (v ? (c.source = v) : delete c.source))} />
