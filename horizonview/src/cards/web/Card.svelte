<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
	const url = $derived.by(() => {
		try {
			const u = new URL(String(config.url ?? ''));
			// Seiten derselben Adresse hätten sonst Zugriff auf die Anmeldung
			return /^https?:$/.test(u.protocol) && u.origin !== location.origin ? u.href : '';
		} catch {
			return '';
		}
	});
</script>

<div class="glass web" style:height="{Number(config.height) || 320}px">
	{#if url}<iframe src={url} title={config.title || url} loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
	{:else}<div class="empty"><Icon name="mdi:web" />{t('Gib eine Adresse ein, die mit https:// beginnt')}</div>{/if}
</div>

<style>
	.web {
		overflow: hidden;
		display: grid;
	}
	iframe {
		width: 100%;
		height: 100%;
		border: 0;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .web {
		flex: 1;
		height: auto !important;
		min-height: 60px;
	}
</style>
