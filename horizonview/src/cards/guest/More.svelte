<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { isGone, isOn, nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import Code from './Code.svelte';
	/** Der Code so groß wie möglich, zum Scannen aus der Hand */
	let { config }: { config: Config } = $props();
	const wifi = $derived(config.what !== 'text');
	const e = $derived(wifi ? ha.get(config.switch) : undefined);
</script>

<div class="code"><Code {config} /></div>
<section class="glass sheet">
	<small>{wifi ? t('Kamera am Handy öffnen, auf den Code halten und die Verbindung bestätigen.') : t('Kamera am Handy öffnen und auf den Code halten.')}</small>
	{#if wifi && config.ssid}<div class="between"><span>{t('WLAN')}</span><b class="value">{config.ssid}</b></div>{/if}
	{#if wifi && config.password && config.security !== 'nopass' && config.show !== 'never'}<div class="between"><span>{t('Passwort')}</span><b class="value">{config.password}</b></div>{/if}
	{#if !wifi}<span class="value">{config.text}</span>{/if}
	{#if e && !isGone(e)}<div class="between"><span class="flex"><Icon name="mdi:wifi" size={18} />{nameOf(e, config.switch)}</span><Switch on={isOn(e)} label={nameOf(e, config.switch)} onchange={() => app.toggle(config.switch)} /></div>{/if}
</section>

<style>
	.code {
		width: min(100%, 420px);
		margin: 0 auto;
	}
	.value {
		overflow-wrap: anywhere;
		user-select: text;
	}
</style>
