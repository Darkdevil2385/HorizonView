<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	/** PIN festlegen, ändern und ausprobieren */
	let { config }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	let typed = $state('');
	let busy = $state(false);
	const fine = $derived(/^\d{4,8}$/.test(typed));
	const wanted = $derived(Boolean(config.pin?.length || config.pinFor?.length || config.edit || config.lockPin));
	async function save(pin: string) {
		busy = true;
		try {
			await app.savePin(pin);
			typed = '';
			app.say(pin ? t('PIN gespeichert') : t('PIN entfernt'));
		} catch (error) {
			app.say((error as Error).message, true);
		}
		busy = false;
	}
</script>

{#if !guard.hasPin && wanted}<p class="warn"><Icon name="mdi:alert-outline" size={18} /><span>{t('Noch keine PIN festgelegt. Bis dahin wird nur nachgefragt.')}</span></p>{/if}
<form class="flex" onsubmit={(e) => (e.preventDefault(), fine && save(typed))}>
	<input class="field" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder={guard.hasPin ? t('Neue PIN') : t('4 bis 8 Ziffern')} aria-label={t('PIN')} bind:value={() => typed, (v) => (typed = v.replace(/\D/g, ''))} />
	<button class="btn" disabled={!fine || busy}>{guard.hasPin ? t('Ändern') : t('Festlegen')}</button>
</form>
{#if guard.hasPin}
	<div class="flex">
		<button type="button" class="btn" onclick={async () => (await guard.ask('pin', t('PIN ausprobieren'))) && app.say(t('Die PIN stimmt'))}><Icon name="mdi:play-circle-outline" size={18} />{t('Ausprobieren')}</button>
		<button type="button" class="btn" disabled={busy} onclick={() => confirm(t('PIN entfernen? Dann wird nur noch nachgefragt.')) && save('')}><Icon name="mdi:trash-can-outline" size={18} />{t('Entfernen')}</button>
	</div>
{/if}

<style>
	.warn {
		display: flex;
		gap: 8px;
		margin: 0;
		color: var(--warn);
		font-size: 13px;
	}
	.warn :global(svg) {
		flex: none;
	}
	form input {
		flex: 1;
		min-width: 0;
	}
	.flex {
		flex-wrap: wrap;
	}
</style>
