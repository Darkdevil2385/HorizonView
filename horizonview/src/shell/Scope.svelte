<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Scope } from '../editor/settings';
	/** Schild: für wen gilt das hier und wann wird es gespeichert? */
	let { of }: { of: Scope } = $props();
	const ICON: Record<Scope, string> = { dash: 'mdi:view-dashboard-outline', device: 'mdi:cellphone', all: 'mdi:earth', ha: 'mdi:home-assistant' };
	const text = $derived({ dash: t('Gilt für „{name}“. „Fertig“ speichert es.', { name: app.dash?.name ?? '' }), device: t('Gilt nur an diesem Gerät, sofort.'), all: t('Gilt für alle Dashboards, sofort.'), ha: t('Liegt in Home Assistant und gilt überall.') }[of]);
</script>

<p class={of}><Icon name={ICON[of]} size={16} /><span>{text}</span></p>

<style>
	p {
		--tone: var(--accent);
		display: flex;
		align-items: center;
		gap: 8px;
		width: fit-content;
		margin: 0;
		padding: 5px 12px 5px 9px;
		border-radius: 14px;
		background: color-mix(in srgb, var(--tone) 16%, transparent);
		font-size: 12px;
		line-height: 1.35;
	}
	p :global(svg) {
		flex: none;
	}
	.device {
		--tone: #6aa8ff;
	}
	.all {
		--tone: #f69929;
	}
	.ha {
		--tone: #18bcf2;
	}
</style>
