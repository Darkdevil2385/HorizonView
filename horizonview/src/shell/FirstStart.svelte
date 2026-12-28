<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { dashboard, view } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import Languages from '$lib/ui/Languages.svelte';
	import ImportPanel from './ImportPanel.svelte';
	import Setup from './Setup.svelte';
	/** Aus den Einstellungen geöffnet geht es gleich mit den Räumen los */
	let step = $state<'choice' | 'setup' | 'import'>(app.setup ? 'setup' : 'choice');
	const old = $derived((app.boot?.imports ?? []).some((f) => /^dashboard/.test(f)));
	async function speak(id: string) {
		app.settings = { ...app.settings, language: id };
		await app.useLanguage();
	}
	async function empty() {
		// Wer neu anfängt, sieht zuerst nur das Wichtigste, wie bei den vier Schritten
		await app.saveSettings({ easy: app.settings.easy ?? true, ...(app.settings.language ? { language: app.settings.language } : {}) });
		app.open(dashboard('zuhause', t('Zuhause'), [view(t('Start'), 'mdi:home-outline')]), true);
		app.editing = true;
	}
	async function imported() {
		if (app.settings.language) await app.saveSettings({ language: app.settings.language });
		app.say(t('Übernommen. Schau dich in Ruhe um.'));
	}
	const back = () => (app.setup ? (app.setup = false) : (step = 'choice'));
</script>

<div class="page">
	{#if step !== 'setup'}<img src="./logo.svg" alt="" /><h1>{t('Willkommen bei HorizonView')}</h1>{/if}
	{#if !ha.isAdmin}
		<p class="dim">{t('Noch ist kein Dashboard eingerichtet. Das kann nur ein Home-Assistant-Admin tun.')}</p>
	{:else if step === 'setup'}<Setup onback={back} />
	{:else if step === 'import'}
		<div class="glass box"><button class="flex" onclick={back}><Icon name="mdi:arrow-left" />{t('Zurück')}</button><ImportPanel ondone={imported} /></div>
	{:else}
		<div class="language"><Languages onpick={speak} /></div>
		<p class="dim">{t('Womit möchtest du anfangen? Du kannst später alles ändern.')}</p>
		<button class="glass main" onclick={() => (step = 'setup')}><span class="round on"><Icon name="mdi:home-heart" /></span><span class="grow"><b>{t('Aus meinem Zuhause bauen')}</b><small>{t('In vier kurzen Schritten zu Seiten aus deinen Räumen und Geräten.')}</small></span><Icon name="mdi:arrow-right" /></button>
		<div class="choices">
			{#if old}<button class="glass" onclick={() => (step = 'import')}><span class="round"><Icon name="mdi:file-import-outline" /></span><b>{t('Altes Horizon übernehmen')}</b><small>{t('Seiten und Karten kommen aus deiner bisherigen Datei.')}</small></button>{/if}
			<button class="glass" onclick={() => (location.search = '?demo=1')}><span class="round"><Icon name="mdi:eye-outline" /></span><b>{t('Erst mal ansehen')}</b><small>{t('Ein Beispiel mit erfundenen Geräten.')}</small></button>
			<button class="glass" onclick={empty}><span class="round"><Icon name="mdi:file-outline" /></span><b>{t('Leer beginnen')}</b><small>{t('Eine leere Seite, du füllst sie selbst.')}</small></button>
		</div>
		{#if !old}<button class="link" onclick={() => (step = 'import')}>{t('Gesichertes Dashboard einlesen')}</button>{/if}
	{/if}
</div>

<style>
	.page {
		height: 100%;
		overflow-y: auto;
		display: grid;
		align-content: safe center;
		justify-items: center;
		gap: 16px;
		padding: 24px;
		text-align: center;
	}
	img {
		width: 104px;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
		gap: 14px;
		width: min(100%, 620px);
	}
	.language {
		width: 220px;
	}
	.main {
		display: flex;
		align-items: center;
		gap: 15px;
		width: min(100%, 620px);
		margin-top: 8px;
		padding: 20px;
		text-align: left;
		border-color: var(--accent);
	}
	.main .grow > * {
		display: block;
	}
	.link {
		padding: 8px;
		text-decoration: underline;
		text-underline-offset: 3px;
		color: var(--dim);
	}
	.choices button {
		display: grid;
		justify-items: start;
		align-content: start;
		gap: 7px;
		padding: 20px;
		text-align: left;
	}
	.choices button:hover {
		border-color: var(--accent);
	}
	.box {
		display: grid;
		gap: 12px;
		width: min(100%, 460px);
		padding: 20px;
		text-align: left;
	}
</style>
