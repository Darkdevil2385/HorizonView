<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	/** Beim ersten Bearbeiten an diesem Gerät: die drei wichtigsten Handgriffe */
	const KEY = 'hv-tip-edit';
	const read = () => {
		try {
			return localStorage.getItem(KEY) === '1';
		} catch {
			return true;
		}
	};
	let seen = $state(read());
	function close() {
		seen = true;
		try {
			localStorage.setItem(KEY, '1');
		} catch {
			// Ohne Speicher erscheint der Hinweis eben noch einmal
		}
	}
</script>

{#if !seen && app.settings.easy && !app.panel}
	<div class="tip" role="note">
		<b>{t('So bearbeitest du')}</b>
		<span><Icon name="mdi:gesture-tap" size={19} />{t('Karte, Kopfzeile oder Hintergrund antippen, um sie einzustellen')}</span>
		<span><Icon name="mdi:plus" size={19} />{t('„Karte hinzufügen“ für etwas Neues')}</span>
		<span><Icon name="mdi:check" size={19} />{t('„Fertig“ speichert, vorher ist nichts endgültig')}</span>
		<div class="flex"><button class="btn" onclick={() => (close(), (app.panel = { kind: 'help' }))}>{t('Mehr Hilfe')}</button><button class="btn primary" onclick={close}>{t('Verstanden')}</button></div>
	</div>
{/if}

<style>
	.tip {
		position: fixed;
		z-index: 26;
		left: calc(50% + (var(--side) - var(--right)) / 2);
		bottom: calc(92px + var(--bottom));
		translate: -50% 0;
		display: grid;
		gap: 9px;
		width: min(360px, calc(100% - 28px));
		padding: 16px 18px;
		border-radius: 22px;
		border: 1px solid var(--accent);
		background: var(--sheet);
		box-shadow: 0 8px 36px #0006;
		font-size: 13.5px;
	}
	span {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.flex {
		justify-content: flex-end;
		margin-top: 4px;
	}
	@media (max-width: 820px) {
		.tip {
			bottom: 160px;
		}
	}
</style>
