<script lang="ts">
	import { assist } from '$lib/assist/assist.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Select from '$lib/ui/Select.svelte';
	/** Welcher Assistent aus Home Assistant antwortet */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	$effect(() => void assist.load());
	const options = $derived<[string, string][]>([['', t('Der bevorzugte aus Home Assistant')], ...(assist.pipelines ?? []).map((p): [string, string] => [p.id, p.name])]);
</script>

<Select value={config.pipeline ?? ''} label={t('Assistent')} {options} onchange={(v) => change((c) => { if (v) c.pipeline = v; else delete c.pipeline; }, 'pipeline')} />
{#if assist.pipelines && !assist.pipelines.length && !ha.demo}<small>{t('Home Assistant hat noch keinen Assistenten. Lege ihn dort unter Einstellungen → Sprachassistenten an.')}</small>{/if}
