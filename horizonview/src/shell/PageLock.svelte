<script lang="ts">
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import type { View } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { view }: { view: View } = $props();
</script>

<div class="closed">
	<div class="glass">
		<span class="sign"><Icon name="mdi:lock-outline" size={34} /></span>
		<h2>{t('Diese Seite ist geschützt')}</h2>
		<button class="btn primary" onclick={() => guard.open(view)}><Icon name="mdi:lock-open-variant-outline" size={18} />{t('Mit PIN öffnen')}</button>
	</div>
</div>

<style>
	.closed {
		flex: 1;
		display: grid;
		place-items: center;
		min-height: 320px;
	}
	.glass {
		display: grid;
		justify-items: center;
		gap: 16px;
		padding: 34px 40px;
		border-radius: 30px;
		text-align: center;
	}
	.sign {
		display: grid;
		place-items: center;
		width: 72px;
		height: 72px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--accent) 22%, transparent);
	}
</style>
