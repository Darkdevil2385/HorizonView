<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import FirstTip from '../editor/FirstTip.svelte';
	async function done() {
		if (!app.dirty || (await app.save())) {
			app.editing = false;
			app.panel = undefined;
		}
	}
	const cancel = () => (!app.dirty || confirm(t('Alle Änderungen verwerfen?'))) && app.discard();
</script>

<FirstTip />
<div class={['bar', { beside: app.panel }]}>
	<button class="round" aria-label={t('Rückgängig')} title={t('Rückgängig')} disabled={!app.canUndo} onclick={app.undo}><Icon name="mdi:undo" /></button>
	<button class="round" aria-label={t('Wiederholen')} title={t('Wiederholen')} disabled={!app.canRedo} onclick={app.redo}><Icon name="mdi:redo" /></button>
	<button class="btn" onclick={() => (app.panel = { kind: 'views' })}><Icon name="mdi:tab" size={18} /><span>{t('Seiten')}</span></button>
	<button class="btn" onclick={() => (app.panel = { kind: 'settings' })}><Icon name="mdi:cog-outline" size={18} /><span>{t('Einstellungen')}</span></button>
	<button class="btn" aria-label={t('Verwerfen')} onclick={cancel}><Icon name="mdi:close" size={18} /><span>{app.dirty ? t('Verwerfen') : t('Schließen')}</span></button>
	<button class="btn primary" disabled={app.saving} onclick={done}><Icon name="mdi:check" size={18} />{app.saving ? t('Speichert …') : t('Fertig')}</button>
</div>

<style>
	.bar {
		position: fixed;
		z-index: 25;
		left: calc(50% + (var(--side) - var(--right)) / 2);
		bottom: calc(18px + var(--bottom));
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 8px;
		border-radius: 26px;
		background: var(--sheet);
		border: 1px solid var(--line);
		box-shadow: 0 8px 36px #0006;
	}
	.btn {
		border-radius: 20px;
		white-space: nowrap;
	}
	/* Neben dem offenen Bereich rechts mittig über dem Dashboard */
	@media (min-width: 1100px) {
		.beside {
			left: calc((100% + var(--side) - var(--right) - var(--drawer) - 20px) / 2);
		}
	}
	@media (min-width: 1100px) and (max-width: 1500px) {
		.beside .btn:not(.primary) span {
			display: none;
		}
	}
	@media (max-width: 820px) {
		.bar {
			bottom: 86px;
		}
		.btn:not(.primary) span {
			display: none;
		}
		.btn:not(.primary) {
			padding: 9px 13px;
		}
	}
</style>
