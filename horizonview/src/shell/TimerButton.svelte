<script lang="ts">
	/** Knopf in der Kopfzeile. Läuft ein Timer, steht dort die Restzeit. */
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { nextTimer, timeText } from '$lib/shared/shared';
	import { shared } from '$lib/shared/shared.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	let { act }: { act: (find: string, fn: () => void) => () => void } = $props();
	const next = $derived(nextTimer(shared.seen(app.dash?.header), shared.now));
	const open = $derived(act('header.timer', () => (app.panel = { kind: 'timer' })));
</script>

{#if next}
	<button class={['chip', { done: !next.left, still: next.still }]} aria-label={t('Timer')} title={next.name} onclick={open}><Icon name={next.still ? 'mdi:pause' : next.left ? 'mdi:timer-outline' : 'mdi:timer-alert-outline'} size={18} /><b>{next.left ? timeText(next.left) : t('Fertig')}</b>{#if next.more}<small>+{next.more}</small>{/if}</button>
{:else}
	<button class="round" aria-label={t('Timer')} title={t('Timer')} onclick={open}><Icon name="mdi:timer-outline" /></button>
{/if}

<style>
	.chip {
		min-height: 40px;
		padding: 5px 14px;
	}
	b {
		font-variant-numeric: tabular-nums;
	}
	.chip > :global(:first-child) {
		color: var(--accent);
	}
	.still {
		opacity: 0.7;
	}
	.done {
		background: var(--accent);
		color: var(--on-accent);
	}
	.done small,
	.done > :global(:first-child) {
		color: inherit;
	}
</style>
