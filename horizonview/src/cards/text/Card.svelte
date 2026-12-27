<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	let { config }: { config: Config } = $props();
	const raw = $derived(String(config.text ?? ''));
	const dynamic = $derived(/\{[{%]/.test(raw));
	let result = $state('');
	$effect(() => {
		if (!dynamic) return;
		return ha.subscribe<{ result?: unknown; error?: string }>({ type: 'render_template', template: raw, report_errors: true }, (d) => (result = d.error ? `⚠ ${d.error}` : String(d.result ?? '')));
	});
</script>

{#if config.title}<h3 class={{ heading: config.plain }}>{config.title}</h3>{/if}
{#if raw || !config.title}<p class={config.size || 'normal'} style:text-align={config.align || 'left'}>{dynamic ? result : raw || t('Text eingeben')}</p>{/if}

<style>
	.heading {
		font-size: 18px;
		padding-left: 4px;
	}
	p {
		white-space: pre-line;
	}
	.large {
		font-size: 22px;
		font-weight: 650;
	}
	.small {
		font-size: 12px;
		color: var(--dim);
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .large {
		font-size: 17px;
	}
	:global([data-fit~='2']) .large {
		font-size: 14px;
	}
</style>
