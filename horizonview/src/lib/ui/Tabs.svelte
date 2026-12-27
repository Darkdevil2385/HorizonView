<script lang="ts">
	import { t } from '$lib/i18n';
	/** Reiter in einem Fenster. Passen nicht alle in eine Zeile, brechen sie um. */
	let { tabs, value = $bindable() }: { tabs: [key: string, label: string, /** Punkt: hier ist etwas eingestellt */ mark?: boolean][]; value: string } = $props();
</script>

<div class="tabs" role="tablist">
	{#each tabs as [key, label, mark] (key)}<button class={['chip', { on: value === key }]} role="tab" aria-selected={value === key} onclick={() => (value = key)}>{label}{#if mark}<i title={t('Hier ist etwas eingestellt')}></i>{/if}</button>{/each}
</div>

<style>
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		min-height: 34px;
		padding: 6px 13px;
	}
	/* Liegt am Rand, damit die Reiter nicht breiter werden */
	.chip {
		position: relative;
	}
	i {
		position: absolute;
		top: 1px;
		right: 4px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
		border: 1.5px solid var(--rail);
	}
</style>
