<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { isGone, isOn, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Code from './Code.svelte';
	let { config }: { config: Config } = $props();
	const wifi = $derived(config.what !== 'text');
	const full = $derived(wifi ? Boolean(config.ssid || ha.get(config.image)) : Boolean(config.text?.trim()));
	const name = $derived(config.title || (wifi ? config.ssid || t('Gäste-WLAN') : t('Scannen')));
	const e = $derived(wifi ? ha.get(config.switch) : undefined);
	const off = $derived(Boolean(e) && !isGone(e) && !isOn(e));
	const clients = $derived(wifi ? ha.get(config.clients) : undefined);
	const icon = $derived(wifi ? (off ? 'mdi:wifi-off' : 'mdi:wifi') : 'mdi:qrcode');
	let open = $state(false);
	const secret = $derived(wifi && config.password && config.security !== 'nopass' && config.show !== 'never' ? String(config.password) : '');
	const plain = $derived(config.show === 'always' || open);
	const show = () => app.more('guest', config);
</script>

{#if !full}
	<div class="empty"><Icon name="mdi:qrcode-plus" />{wifi ? t('Trage Name und Passwort des Gäste-WLANs ein') : t('Trage einen Link oder Text ein')}</div>
{:else if config.view === 'button'}
	<div class="flex row">
		<button class="flex grow" onclick={show}><span class={['round', { on: !off }]}><Icon name={icon} /></span><span class="words"><b class="cut">{name}</b><small class="cut">{off ? t('Ausgeschaltet') : config.note || t('Tippen zeigt den Code')}</small></span></button>
		<Icon name="mdi:qrcode" size={24} />
	</div>
{:else}
	<div class={['box', { only: config.view === 'code' }]}>
		<button class={['code', { off }]} aria-label={t('Code groß zeigen')} onclick={show}><Code {config} />{#if off}<span class="veil"><Icon name="mdi:wifi-off" size={30} /><span>{t('Ausgeschaltet')}</span></span>{/if}</button>
		{#if config.view !== 'code'}
			<div class="side">
				<h3 class="cut flex"><Icon name={icon} size={20} /><span class="cut">{name}</span></h3>
				{#if wifi && config.title && config.ssid}<span class="cut">{config.ssid}</span>{/if}
				{#if secret}<button class="chip pass" aria-label={plain ? t('Passwort verbergen') : t('Passwort zeigen')} disabled={config.show === 'always'} onclick={() => (open = !open)}><Icon name={plain ? 'mdi:key-variant' : 'mdi:eye-outline'} size={15} /><span>{plain ? secret : t('Passwort zeigen')}</span></button>{/if}
				{#if clients}<small class="clients">{t('{n} verbunden', { n: stateText(clients) })}</small>{/if}
				{#if config.note}<small class="note">{config.note}</small>{/if}
				{#if e && !isGone(e)}<button class="btn power" onclick={() => app.toggle(config.switch)}><Icon name="mdi:power" size={17} />{off ? t('Einschalten') : t('Ausschalten')}</button>{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.box {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 14px 18px;
	}
	.code {
		position: relative;
		flex: 0 1 auto;
		width: min(100%, var(--code, 150px));
		transition: scale 0.18s;
	}
	.code:hover {
		scale: 1.02;
	}
	.only .code {
		--code: 260px;
	}
	.veil {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 5px;
		border-radius: 14px;
		background: #ffffffe8;
		color: #242633;
		font-size: 13px;
		font-weight: 700;
	}
	.side {
		display: grid;
		flex: 1 1 130px;
		justify-items: start;
		gap: 8px;
		min-width: 0;
	}
	.side > * {
		max-width: 100%;
	}
	.pass {
		white-space: normal;
		overflow-wrap: anywhere;
		text-align: left;
		border-radius: 14px;
	}
	.pass:disabled {
		opacity: 1;
		user-select: text;
	}
	.row {
		flex: 1;
	}
	.words {
		display: grid;
		min-width: 0;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .box {
		gap: 8px 12px;
	}
	:global([data-fit~='1']) .code {
		--code: 116px;
	}
	:global([data-fit~='1']) .veil {
		font-size: 11px;
	}
	:global([data-fit~='2']) .veil > span {
		display: none;
	}
	:global([data-fit~='1']) .side {
		gap: 5px;
	}
	:global([data-fit~='1']) .only .code {
		--code: 190px;
	}
	:global([data-fit~='2']) .code {
		--code: 92px;
	}
	:global([data-fit~='2']) .only .code {
		--code: 140px;
	}
	:global([data-fit~='2']) .note,
	:global([data-fit~='2']) .clients {
		display: none;
	}
	:global([data-fit~='3']) .power {
		display: none;
	}
	:global([data-fit~='3']) .only .code {
		--code: 104px;
	}
</style>
