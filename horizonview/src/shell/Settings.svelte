<script lang="ts">
	import type { Field } from '$cards/types';
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { assist } from '$lib/assist/assist.svelte';
	import { allCardsFields, wallFields } from '../editor/designFields';
	import { ha } from '$lib/ha/ha.svelte';
	import { headFields, quickFields } from '$lib/head';
	import { EASY_HINTS, hintFields } from '$lib/hints/fields';
	import { t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import type { Look } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { flash } from '$lib/ui/spot';
	import { untrack } from 'svelte';
	import Designs from '../editor/Designs.svelte';
	import { easyKeys, EASY_ANNOUNCE, EASY_ASSIST, EASY_CARDS, EASY_GUARD, EASY_HEAD, EASY_HELLO, EASY_LOOK, EASY_MENU, EASY_PANEL, EASY_SAVER, EASY_SCREEN } from '../editor/easy';
	import Fields from '../editor/Fields.svelte';
	import { announceFields, assistFields, changeGroup, configOf, guardFields, helloFields, lookFields, menuFields, pageOf, panelFields, saverFields, screenFields, type GroupId, type PageId } from '../editor/settings';
	import Templates from '../editor/Templates.svelte';
	import InstallApp from './InstallApp.svelte';
	import Missing from './Missing.svelte';
	import Scope from './Scope.svelte';
	import SettingsDashboards from './SettingsDashboards.svelte';
	import SettingsHome from './SettingsHome.svelte';
	import SettingsKiosks from './SettingsKiosks.svelte';
	import SettingsMore from './SettingsMore.svelte';

	/** Ohne `page` die Übersicht. `find`: diese Stelle zeigen und kurz aufleuchten lassen */
	let { page, find, query }: { page?: PageId; find?: string; query?: string } = $props();
	const spot = (at: string) => untrack(() => find === at) && flash;
	const inside = (group: GroupId) => untrack(() => Boolean(find === group || find?.startsWith(`${group}.`)));
	const MODES: [Look['mode'] | '', string][] = [['', 'Wie Dashboard'], ['light', 'Hell'], ['dark', 'Dunkel']];
</script>

{#snippet group(id: GroupId, fields: Field[], easy?: string[])}
	<Fields {fields} base={{}} easy={easyKeys(easy)} find={find?.startsWith(`${id}.`) ? find.slice(id.length + 1) : undefined} config={configOf(app.dash!, id)} change={(fn, key) => changeGroup(id, fn, key)} />
{/snippet}
{#if !app.dash}{:else if !page}<SettingsHome {query} />
{:else}
	{#if page !== 'dashboards' && page !== 'more'}<Scope of={pageOf(page).scope} />{/if}
	{#if page === 'look'}
		<div {@attach spot('designs')}><Designs /></div>
		{@render group('look', lookFields, EASY_LOOK)}
		<details open={Boolean(app.dash.look.wall) || inside('wall')} {@attach spot('wall')}><summary>{t('Hintergrund')}</summary>{@render group('wall', wallFields)}</details>
		<details open={Boolean(app.dash.look.card) || inside('card')} {@attach spot('card')}><summary>{t('Alle Karten')}</summary><section><small>{t('Gilt für jede Karte, die kein eigenes Aussehen hat.')}</small><Templates value={app.dash.look.card} only={allCardsFields.map((f) => f.key)} apply={(next) => app.change((d) => { if (next) d.look.card = next; else delete d.look.card; })} />{@render group('card', allCardsFields, EASY_CARDS)}</section></details>
	{:else if page === 'screen'}{@render group('look', screenFields, EASY_SCREEN)}
	{:else if page === 'head'}
		<h3>{t('Kopfzeile')}</h3>
		{@render group('header', headFields, EASY_HEAD)}
		{@render group('dash', helloFields, EASY_HELLO)}
		<h3>{t('Menü und Seiten')}</h3>
		{@render group('look', menuFields, EASY_MENU)}
		<button class="btn" onclick={() => (app.panel = { kind: 'views' })}><Icon name="mdi:tab" size={18} />{t('Seiten anlegen und ordnen')}</button>
	{:else if page === 'quick'}
		<h3>{t('Schnellsteuerung')}</h3>
		{@render group('quick', quickFields)}
		<button class="btn" onclick={() => (app.panel = { kind: 'quick' })}><Icon name="mdi:lightning-bolt-outline" size={18} />{t('Schalter aussuchen')}</button>
		<h3>{t('Szenen und Abläufe')}</h3>
		<section><Scope of="ha" /><small>{t('Mehrere Geräte auf einmal einstellen, auf Knopfdruck oder von selbst.')}</small><button class="btn" onclick={() => (app.panel = { kind: 'flows', from: { kind: 'settings', page: 'quick' } })}><Icon name="mdi:movie-open-outline" size={18} />{t('Szenen und Abläufe öffnen')}</button></section>
	{:else if page === 'hints'}{@render group('hints', hintFields, EASY_HINTS)}
	{:else if page === 'wall'}{@render group('panel', panelFields, EASY_PANEL)}
	{:else if page === 'saver'}{@render group('panel', saverFields, EASY_SAVER)}
	{:else if page === 'device'}
		<h3>{t('Hell oder dunkel')}</h3>
		<div class="seg" {@attach spot('mode')}>{#each MODES as [id, label] (id)}<button class={{ on: theme.device === id }} aria-pressed={theme.device === id} onclick={() => theme.set(id)}>{t(label)}</button>{/each}</div>
		<small>{t('Geht der Einstellung des Dashboards vor.')}</small>
		{#if announce.on}<h3>{t('Durchsagen')}</h3>
		<div class="line" {@attach spot('announce')}><span class="grow">{t('Auf diesem Gerät zeigen und vorlesen')}</span><Switch on={!announce.muted} label={t('Auf diesem Gerät zeigen und vorlesen')} onchange={(on) => announce.setMuted(!on)} /></div>{/if}
		{#if !ha.demo}<h3>{t('Als App')}</h3>
		<section {@attach spot('app')}><InstallApp /></section>{/if}
	{:else if page === 'guard'}
		{@render group('guard', guardFields, EASY_GUARD)}
		{#if app.settings.guard?.on}
			<h3>{t('Seiten mit PIN')}</h3>
			<section {@attach spot('pages')}>
				<Scope of="dash" />
				<small>{app.boot?.pin ? t('Angetippte Seiten zeigen sich erst nach der PIN.') : t('Lege zuerst eine PIN fest.')}</small>
				<div class="chips">{#each app.dash.views as v (v.id)}<button type="button" class={['chip', { on: v.pin }]} aria-pressed={Boolean(v.pin)} disabled={!app.boot?.pin && !v.pin} onclick={() => app.change(() => (v.pin = !v.pin || undefined))}><Icon name={v.pin ? 'mdi:lock-outline' : v.icon} size={16} />{v.name}</button>{/each}</div>
			</section>
			<small>{t('Schützt die Bedienung in HorizonView. Wer Home Assistant selbst öffnet, kann dort weiter alles schalten.')} {t('Andere Geräte übernehmen es, sobald sie die Seite neu laden.')}</small>
		{/if}
	{:else if page === 'dashboards'}<SettingsDashboards {find} />
	{:else if page === 'announce'}
		{@render group('announce', announceFields, EASY_ANNOUNCE)}
		{#if app.settings.announce?.on}<small>{t('Durchsagen findest du in der Schnellsteuerung und in der Suche. Einen eigenen Knopf gibt es unter „Kopfzeile und Menü“.')} {t('Andere Geräte übernehmen es, sobald sie die Seite neu laden.')}</small>{/if}
	{:else if page === 'assist'}
		{@render group('assist', assistFields, EASY_ASSIST)}
		{#if app.dash.assist?.on}
			<button class="btn" onclick={() => assist.toggle()}><Icon name="mdi:creation-outline" size={18} />{t('Hier ausprobieren')}</button>
			{#if app.settings.guard?.on}<small>{t('Der Assistent fragt nicht nach deiner PIN. Was er nicht schalten soll, nimmst du ihm in Home Assistant unter „Sprachassistenten“ weg.')}</small>{/if}
		{/if}
	{:else if page === 'kiosks'}<SettingsKiosks {find} />
	{:else if page === 'more'}<SettingsMore {find} />
	{:else}<Missing />{/if}
{/if}

<style>
	details {
		border-top: 1px solid var(--line);
		padding-top: 14px;
	}
	summary {
		font-weight: 700;
		cursor: pointer;
		margin-bottom: 12px;
	}
	.chip.on {
		background: var(--accent);
		color: var(--on-accent);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	h3 {
		margin-top: 10px;
	}
	section {
		display: grid;
		gap: 9px;
	}
</style>
