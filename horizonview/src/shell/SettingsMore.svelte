<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Dashboard, KeyName } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Languages from '$lib/ui/Languages.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { flash } from '$lib/ui/spot';
	import { issueUrl, repository } from '$lib/project';
	import { trouble } from '$lib/trouble/trouble.svelte';
	import { untrack } from 'svelte';
	import CodeEditor from './CodeEditor.svelte';
	import Scope from './Scope.svelte';

	/** Sprache, Sicherung, frühere Stände, Schlüssel und eigener Code */
	let { find }: { find?: string } = $props();
	const spot = (at: string) => untrack(() => find === at) && flash;
	const KEYS: [KeyName, string, string][] = [
		['tmdb', 'TMDB', t('Bilder zu Filmen und Serien')],
		['fanart', 'Fanart.tv', t('Schönere Schriftzüge zu Filmen')],
		['igdbId', 'IGDB Client-ID', t('Bilder zu Spielen')],
		['igdbSecret', 'IGDB Client-Secret', t('Gehört zur Client-ID')],
		['maptiler', 'MapTiler', t('Andere Landkarte, sonst OpenFreeMap')]
	];
	/** Hier gibt es den kostenlosen Schlüssel */
	const LINKS: Partial<Record<KeyName, string>> = { tmdb: 'https://www.themoviedb.org/settings/api', fanart: 'https://fanart.tv/get-an-api-key/', igdbId: 'https://api-docs.igdb.com/#getting-started', maptiler: 'https://cloud.maptiler.com/account/keys/' };
	const SOURCE = { own: t('Eigener Schlüssel'), old: t('Aus dem alten Horizon'), 'built-in': t('Aus deinem Paket') };
	let keyring = $state(untrack(() => find === 'keys'));
	let typed = $state<Partial<Record<KeyName, string>>>({});
	async function saveKey(name: KeyName, value: string) {
		try {
			app.boot = { ...app.boot!, keys: await server.saveKey(name, value.trim()) };
			typed[name] = '';
			app.say(value ? t('Schlüssel gespeichert') : t('Schlüssel entfernt'));
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
	/** Gesucht und gefunden: dann auch bei „Einfach“ zeigen */
	const expert = $derived(!app.settings.easy || find === 'keys' || find === 'code');
	let coding = $state(untrack(() => find === 'code'));
	let versions = $state.raw<number[]>();

	function download() {
		const { rev: _rev, ...d } = $state.snapshot(app.dash) as Dashboard;
		const link = document.createElement('a');
		link.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, '\t')], { type: 'application/json' }));
		link.download = `horizonview-${d.id}.json`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
	}
	async function loadVersions() {
		versions = await server.versions(app.dash!.id).catch(() => []);
	}
	async function restore(time: number) {
		try {
			const old = await server.version(app.dash!.id, time);
			app.change((d) => Object.assign(d, { ...old, rev: d.rev, id: d.id }));
			app.go(app.dash!.views[0].id);
			app.say(t('Alter Stand geladen. „Fertig“ speichert ihn, „Rückgängig“ nimmt ihn zurück.'));
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
</script>

{#if app.dash}
	<h3>{t('Sprache')}</h3>
	<section {@attach spot('language')}>
		<Scope of="all" />
		<Languages onpick={(language, name) => app.saveSettings({ language }, name)} />
		<button class="btn" onclick={() => (app.translating = '')} {@attach spot('translate')}><Icon name="mdi:translate" size={18} />{t('Andere Sprache übersetzen')}</button>
	</section>
	<h3>{t('Wetterdienste')}</h3>
	<section {@attach spot('outside')}>
		<Scope of="all" />
		<div class="between"><b>{t('Pollen, Luft, UV und Warnungen holen')}</b><Switch on={app.settings.outside !== false} label={t('Pollen, Luft, UV und Warnungen holen')} onchange={(on) => app.saveSettings({ outside: on }, on ? t('Eingeschaltet') : t('Ausgeschaltet'))} /></div>
		<small>{t('Gefragt werden Open-Meteo und der Deutsche Wetterdienst, und nur, wenn eine Karte oder ein Hinweis es braucht. Dein Standort geht auf wenige Kilometer gerundet dorthin, sonst nichts.')}</small>
	</section>
	{#if !ha.demo}
		<h3 class="cut">{t('„{name}“ sichern', { name: app.dash.name })}</h3>
		<section>
			<button class="btn" onclick={download} {@attach spot('file')}><Icon name="mdi:download" size={18} />{t('Als Datei sichern')}</button>
			<div class="versions" {@attach spot('versions')}>
				{#if !versions}<button class="btn" onclick={loadVersions}><Icon name="mdi:history" size={18} />{t('Frühere Stände anzeigen')}</button>
				{:else}<b class="small">{t('Frühere Stände')}</b>{#each versions as v (v)}<button class="line" onclick={() => restore(v)}><Icon name="mdi:restore" size={19} />{new Date(v).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })}</button>{:else}<small>{t('Noch keine')}</small>{/each}{/if}
			</div>
		</section>
		<h3>{t('Für Fortgeschrittene')}</h3>
		<section>
			{#if !expert}<small>{t('Eigene Schlüssel und eigener Code erscheinen, wenn du in der Übersicht „Alles“ wählst.')}</small>
			{:else}
				<button class="btn" aria-expanded={keyring} onclick={() => (keyring = !keyring)} {@attach spot('keys')}><Icon name="mdi:key-outline" size={18} />{t('Schlüssel für Bilder und Karten')}</button>
				{#if keyring}
			<div class="box keys">
				<small>{t('Alles hier ist freiwillig. Die Schlüssel bekommst du kostenlos beim jeweiligen Dienst, sie bleiben auf deinem Server.')}</small>
				{#each KEYS as [name, title, help] (name)}
					{const from = $derived(app.boot?.keys?.[name])}
					<form onsubmit={(e) => (e.preventDefault(), saveKey(name, typed[name] ?? ''))}>
						<div class="between"><b class="small">{title}</b>{#if from}<small>{SOURCE[from]}</small>{/if}</div>
						<small>{help}{#if LINKS[name]} · <a href={LINKS[name]} target="_blank" rel="noopener noreferrer">{t('Schlüssel holen')}</a>{/if}</small>
						<div class="flex"><input class="field" type="password" autocomplete="off" placeholder={from === 'own' ? '••••••••' : t('Eigener Schlüssel')} aria-label={title} bind:value={typed[name]} />
							{#if from === 'own' && !typed[name]?.trim()}<button type="button" class="btn" onclick={() => confirm(t('Schlüssel entfernen?')) && saveKey(name, '')}>{t('Entfernen')}</button>{:else}<button class="btn" disabled={!typed[name]?.trim()}>{t('Speichern')}</button>{/if}</div>
					</form>
				{/each}
			</div>
				{/if}
				<button class="btn" aria-expanded={coding} onclick={() => (coding = !coding)} {@attach spot('code')}><Icon name="mdi:code-tags" size={18} />{t('Eigener Code')}</button>
				{#if coding}<div class="box"><CodeEditor /></div>{/if}
			{/if}
		</section>
	{/if}
	<h3>{t('Fehlermeldungen')}</h3>
	<section {@attach spot('trouble')}>
		<Scope of="device" />
		<div class="between"><b>{t('Kleines Fenster bei Fehlern')}</b><Switch on={trouble.on} label={t('Kleines Fenster bei Fehlern')} onchange={(on) => trouble.setOn(on)} /></div>
		<small>{t('Geht im Programm etwas schief, siehst du den Fehler und kannst ihn bei GitHub melden. Nur Administratoren sehen das Fenster.')}</small>
		{#each trouble.list as x (x.key)}<button class="line" onclick={() => (trouble.open = x)}><Icon name="mdi:bug-outline" size={19} /><span class="grow cut">{x.message}</span><small>{new Date(x.at).toLocaleTimeString(locale(), { timeStyle: 'short' })}{x.count > 1 ? ` · ${x.count}×` : ''}</small></button>
		{:else}<small>{t('Seit dem letzten Laden gab es keinen Fehler.')}</small>{/each}
	</section>
	<h3>{t('Über HorizonView')}</h3>
	<section {@attach spot('about')}>
		<b class="small">HorizonView {app.boot?.version}</b>
		<div class="links">
			<a class="btn" href="licenses.txt" target="_blank" rel="noopener"><Icon name="mdi:scale-balance" size={18} />{t('Lizenzen')}</a>
			{#if repository}<a class="btn" href={repository} target="_blank" rel="noopener noreferrer"><Icon name="mdi:open-in-new" size={18} />{t('Projektseite')}</a><a class="btn" href={issueUrl('fehler')} target="_blank" rel="noopener noreferrer"><Icon name="mdi:bug-outline" size={18} />{t('Fehler melden')}</a>{/if}
		</div>
		<small>{t('Bilder und Daten kommen je nach Karte von TMDB, Fanart.tv, IGDB, OpenFreeMap, OpenStreetMap, RainViewer, Open-Meteo und dem Deutschen Wetterdienst. HorizonView nutzt die TMDB-API, ist aber nicht von TMDB geprüft oder zertifiziert.')}</small>
		<a class="tmdb" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer"><img src="tmdb.svg" alt="TMDB" width="92" height="12" /></a>
	</section>
{/if}

<style>
	section:not(.seg) {
		display: grid;
		gap: 9px;
	}
	h3 {
		flex: none;
		margin-top: 10px;
	}
	.versions {
		display: grid;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	/* Auf dunklem Grund, sonst ist der helle Verlauf im hellen Design kaum zu lesen */
	.tmdb {
		justify-self: start;
		display: flex;
		padding: 9px 12px;
		border-radius: 10px;
		background: #0d253f;
	}
	.keys a {
		color: inherit;
	}
	.small {
		font-size: 13px;
	}
	.box {
		display: grid;
		gap: 9px;
		padding: 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
	.keys {
		display: grid;
		gap: 16px;
	}
	.keys form {
		display: grid;
		gap: 5px;
	}
</style>
