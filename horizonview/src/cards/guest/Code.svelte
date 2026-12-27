<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { qr, wifiText } from './qr';
	/** Der Code selbst. Immer dunkel auf Weiß, sonst erkennen ihn viele Handys nicht. */
	let { config }: { config: Config } = $props();
	const text = $derived(config.what === 'text' ? String(config.text ?? '').trim() : config.ssid ? wifiText({ ssid: config.ssid, password: config.password, security: config.security, hidden: config.hidden }) : '');
	const dots = $derived(text ? qr(text) : undefined);
	const image = $derived(config.what === 'text' || text ? undefined : ha.url(ha.get(config.image)?.attributes.entity_picture));
	const size = $derived((dots?.length ?? 0) + 8);
	/** Die drei großen Ecken bleiben eckig, daran erkennt die Kamera den Code */
	const corner = (y: number, x: number, n: number) => (y < 7 && (x < 7 || x >= n - 7)) || (y >= n - 7 && x < 7);
	const path = $derived((dots ?? []).flatMap((r, y) => r.map((on, x) => (!on ? '' : config.dots === 'round' && !corner(y, x, r.length) ? `M${x + 4.04} ${y + 4.5}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0z` : `M${x + 4} ${y + 4}h1v1h-1z`))).join(''));
</script>

{#if dots}<svg viewBox="0 0 {size} {size}" role="img" aria-label={t('QR-Code')} shape-rendering={config.dots === 'round' ? undefined : 'crispEdges'}><rect width={size} height={size} fill="#fff" /><path d={path} fill="#000" /></svg>
{:else if image}<img src={image} alt={t('QR-Code')} />
{:else if text}<small class="long">{t('Der Text ist zu lang für den Code')}</small>{/if}

<style>
	svg,
	img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 14px;
		background: #fff;
	}
	.long {
		padding: 12px;
	}
</style>
