<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { domainOf, iconOf, isGone, isOn, nameOf, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { question } from '$lib/safe';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Eine Zeile je Gerät, gleich hier schaltbar. Schlösser und Tore fragen nach. */
	let { id, sub = '', ondone }: { id: string; sub?: string; ondone?: () => void } = $props();
	const e = $derived(ha.get(id));
	const domain = $derived(domainOf(id));
	const SWITCH = ['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'lock', 'automation', 'siren'];
	const RUN = ['scene', 'script', 'button', 'input_button'];
	const cover = (what: string) => {
		const ask = question(e, id);
		if (!ask || what === 'stop' || sure(ask)) void app.call(`cover.${what}_cover`, {}, { entity_id: id });
	};
	function flip() {
		const ask = question(e, id);
		if (!ask || sure(ask)) void app.toggle(id);
	}
</script>

<div class={['item', { lit: isOn(e) && domain === 'light' }]}>
	<button class="flex grow" onclick={() => (app.details(id), ondone?.())}><span class="round s"><Icon name={iconOf(e, id)} /></span><span class="grow"><b class="cut">{nameOf(e, id)}</b><small class="cut">{[RUN.includes(domain) ? '' : stateText(e), sub].filter(Boolean).join(' · ')}</small></span></button>
	{#if domain === 'cover'}
		<button class="round s" aria-label={t('{name} öffnen', { name: nameOf(e, id) })} disabled={isGone(e)} onclick={() => cover('open')}><Icon name="mdi:arrow-up" /></button>
		<button class="round s" aria-label={t('Stopp')} disabled={isGone(e)} onclick={() => cover('stop')}><Icon name="mdi:stop" /></button>
		<button class="round s" aria-label={t('{name} schließen', { name: nameOf(e, id) })} disabled={isGone(e)} onclick={() => cover('close')}><Icon name="mdi:arrow-down" /></button>
	{:else if RUN.includes(domain)}<button class="btn" disabled={e?.state === 'unavailable'} onclick={flip}>{t('Ausführen')}</button>
	{:else if domain === 'media_player' && !isGone(e) && e?.state !== 'off'}<button class="round s" aria-label={t('Abspielen oder Pause')} onclick={() => app.call('media_player.media_play_pause', {}, { entity_id: id })}><Icon name={e?.state === 'playing' ? 'mdi:pause' : 'mdi:play'} /></button>
	{:else if SWITCH.includes(domain)}<Switch on={domain === 'lock' ? e?.state === 'locked' : isOn(e)} label={domain === 'lock' ? t('{name} verriegelt', { name: nameOf(e, id) }) : nameOf(e, id)} disabled={isGone(e)} onchange={flip} />{/if}
</div>

<style>
	.item {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 9px 12px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
	.item:not(.lit) {
		background: var(--box);
	}
	.lit {
		background: var(--lit);
		--fg: var(--lit-fg);
		--dim: var(--lit-dim);
		--box: var(--lit-box);
		color: var(--lit-fg);
	}
	.grow > * {
		display: block;
	}
	.btn {
		min-height: 34px;
		padding: 5px 13px;
	}
</style>
