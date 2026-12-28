<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { column, dashboard, row, slug, view } from '$lib/layout/tree';
	import type { Dashboard } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { flash } from '$lib/ui/spot';
	import { untrack } from 'svelte';
	import Fields from '../editor/Fields.svelte';
	import { changeGroup, configOf, nameFields } from '../editor/settings';
	import ToDashboards from '../editor/ToDashboards.svelte';
	import ImportPanel from './ImportPanel.svelte';
	import Scope from './Scope.svelte';
	import Users from './Users.svelte';
	import Yaml from './Yaml.svelte';

	/** Dashboards wechseln, anlegen, zuordnen und löschen */
	let { find }: { find?: string } = $props();
	const spot = (at: string) => untrack(() => find === at) && flash;
	let importing = $state(untrack(() => find === 'import'));

	const safe = () => !app.dirty || confirm(t('Ungespeicherte Änderungen verwerfen?'));
	function open(d: Dashboard) {
		if (d.id !== app.dash?.id && safe()) app.open(d, true);
	}
	async function create(copy: boolean) {
		const name = prompt(t('Name des neuen Dashboards'), copy ? `${app.dash!.name} 2` : t('Neu'))?.trim();
		if (!name || !safe()) return;
		const id = slug(name, app.list.map((d) => d.id));
		const next = copy ? { ...($state.snapshot(app.dash) as Dashboard), id, name, rev: 0 } : dashboard(id, name, [view(t('Start'), 'mdi:home-outline', [row([column()])])]);
		app.open(next, true);
		await app.save();
	}
	/** Geführter Start wie beim ersten Mal, das jetzige Dashboard bleibt */
	function guided() {
		if (!safe()) return;
		if (app.dirty) app.discard();
		app.editing = false;
		app.panel = undefined;
		app.setup = true;
	}
	async function remove() {
		const d = app.dash!;
		if (!confirm(t('Dashboard „{name}“ löschen? Das lässt sich nicht zurücknehmen.', { name: d.name }))) return;
		try {
			await server.remove(d.id);
			app.list = app.list.filter((x) => x.id !== d.id);
			if (app.list[0]) app.open(app.list[0], true);
			else (app.dash = undefined), (app.editing = false), (app.panel = undefined);
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
	const makeDefault = () => app.saveSettings({ defaultDashboard: app.dash!.id }, t('Neue Geräte öffnen jetzt „{name}“', { name: app.dash!.name }));
</script>

{#if app.dash}
	<h3>{t('Dashboard wechseln')}</h3>
	<section {@attach spot('list')}>
		<small>{t('Dieses Gerät merkt sich, welches du hier wählst.')}</small>
		{#each app.list as d (d.id)}<button class="line" aria-pressed={d.id === app.dash.id} onclick={() => open(d)}><Icon name={d.id === app.dash.id ? 'mdi:radiobox-marked' : 'mdi:radiobox-blank'} size={20} /><span class="grow cut">{d.name}</span>{#if d.id === app.settings.defaultDashboard}<small>{t('Standard')}</small>{/if}</button>{/each}
		{#if !ha.demo && app.list.length > 1 && app.dash.id !== app.settings.defaultDashboard}<button class="btn" onclick={makeDefault} {@attach spot('default')}><Icon name="mdi:star-outline" size={18} />{t('„{name}“ als Standard', { name: app.dash.name })}</button>{/if}
	</section>
	{#if !ha.demo}
		<h3>{t('Neues Dashboard')}</h3>
		<section {@attach spot('new')}>
			<button class="btn primary" onclick={guided}><Icon name="mdi:home-heart" size={18} />{t('Neues Dashboard aus meinem Zuhause')}</button>
			<div class="two">
				<button class="btn" onclick={() => create(false)}><Icon name="mdi:plus" size={18} />{t('Leer')}</button>
				<button class="btn" onclick={() => create(true)}><Icon name="mdi:content-copy" size={18} />{t('Kopie')}</button>
			</div>
			<button class="btn" aria-expanded={importing} onclick={() => (importing = !importing)} {@attach spot('import')}><Icon name="mdi:file-import-outline" size={18} />{t('Übernehmen aus Datei oder altem Horizon')}</button>
			{#if importing}<div class="box"><ImportPanel ondone={() => ((importing = false), (app.panel = undefined), (app.editing = false))} /></div>{/if}
		</section>
	{/if}
	<h3>{t('YAML')}</h3>
	<section {@attach spot('yaml')}>
		<Yaml />
	</section>
	{#if app.list.length > 1}
		<h3>{t('Wer sieht welches Dashboard?')}</h3>
		<section {@attach spot('users')}><Scope of="all" /><Users /></section>
	{/if}
	<h3 class="cut">{t('Nur „{name}“', { name: app.dash.name })}</h3>
	<section>
		<Scope of="dash" />
		<Fields fields={nameFields} find={find?.startsWith('dash.') ? find.slice(5) : undefined} config={configOf(app.dash, 'dash')} change={(fn, key) => changeGroup('dash', fn, key)} />
		<div {@attach spot('share')}><ToDashboards /></div>
		{#if !ha.demo}<button class="btn bad" onclick={remove} {@attach spot('delete')}><Icon name="mdi:trash-can-outline" size={18} />{t('Dieses Dashboard löschen')}</button>{/if}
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
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.box {
		display: grid;
		gap: 9px;
		padding: 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
</style>
