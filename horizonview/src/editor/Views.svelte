<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { column, newId, row, view as newView } from '$lib/layout/tree';
	import { menuTree, moveEntry } from '$lib/menu/tree';
	import type { MenuGroup, View } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import IconPicker from './IconPicker.svelte';
	import ToDashboards from './ToDashboards.svelte';
	let open = $state('');
	const views = $derived(app.dash?.views ?? []);
	const groups = $derived(app.dash?.groups ?? []);
	const tree = $derived(menuTree(views, groups, app.editing));
	function add() {
		const v = newView(t('Neue Seite'), 'mdi:view-dashboard-outline', [row([column()])]);
		app.change((d) => d.views.push(v));
		app.go(v.id);
		open = v.id;
	}
	function addGroup() {
		const g: MenuGroup = { id: newId(), name: t('Neue Gruppe'), icon: 'mdi:folder-outline' };
		// Nicht mit `??=` und `push` in einem: Das träfe die neue Liste, bevor Svelte sie beobachtet
		app.change((d) => (d.groups = [...(d.groups ?? []), g]));
		open = g.id;
	}
	const shift = (id: string, by: -1 | 1) => app.change((d) => (d.views = moveEntry(d.views, d.groups, id, by)));
	/** Unter welche Einträge diese Seite passt. Es gibt nur eine Ebene. */
	const parents = (v: View) => [['', t('Eigener Eintrag')] as [string, string], ...tree.filter((e) => e.id !== v.id).map((e): [string, string] => [e.id, e.name])];
	const setParent = (v: View, id: string) => app.change((d) => {
		if (id) v.under = id;
		else delete v.under;
		// Gleich dort einreihen, wo das Menü sie zeigt
		d.views = menuTree(d.views, d.groups, true).flatMap((e) => [...(e.view ? [e.view] : []), ...e.children]);
	});
	const removeGroup = (id: string) => app.change((d) => {
		d.groups = d.groups?.filter((g) => g.id !== id);
		if (!d.groups?.length) delete d.groups;
		for (const v of d.views) if (v.under === id) delete v.under;
	});
	const removeView = (v: View) => {
		app.change((d) => {
			d.views = d.views.filter((x) => x.id !== v.id);
			for (const x of d.views) if (x.under === v.id) delete x.under;
		});
		app.go(app.dash!.views[0].id);
	};
</script>

{#snippet arrows(id: string, i: number, n: number)}
	<button class="round s" aria-label={t('Nach oben')} disabled={!i} onclick={() => shift(id, -1)}><Icon name="mdi:arrow-up" /></button>
	<button class="round s" aria-label={t('Nach unten')} disabled={i === n - 1} onclick={() => shift(id, 1)}><Icon name="mdi:arrow-down" /></button>
{/snippet}
{#snippet page(v: View, i: number, n: number, kids: number)}
	<div class={['view', { now: v.id === app.view?.id }]}>
		<div class="flex">
			<button class="flex grow" onclick={() => (app.go(v.id), app.editing ? (open = open === v.id ? '' : v.id) : (app.panel = undefined))}><span class={['round s', { on: v.id === app.view?.id }]}><Icon name={v.icon} /></span><b class="cut">{v.name}</b>{#if v.hidden}<Icon name="mdi:eye-off-outline" size={16} />{/if}{#if v.pin && guard.config.on}<Icon name="mdi:lock-outline" size={16} />{/if}</button>
			{#if app.editing}{@render arrows(v.id, i, n)}{/if}
		</div>
		{#if app.editing && open === v.id}
			<input class="field" aria-label={t('Name')} value={v.name} oninput={(e) => app.change(() => (v.name = e.currentTarget.value), `view-${v.id}`)} />
			<IconPicker value={v.icon} onset={(icon) => app.change(() => (v.icon = icon || 'mdi:view-dashboard-outline'))} />
			{#if kids}<small>{t('Hat selbst Unterpunkte und bleibt deshalb ein eigener Eintrag.')}</small>
			{:else if tree.length > 1 || v.under}<div class="pair"><span>{t('Steht im Menü unter')}</span><Select label={t('Steht im Menü unter')} value={tree.find((e) => e.children.includes(v))?.id ?? ''} options={parents(v)} onchange={(id) => setParent(v, id)} /></div>{/if}
			<div class="between"><span>{t('In der Leiste zeigen')}</span><Switch on={!v.hidden} label={t('In der Leiste zeigen')} onchange={(on) => app.change(() => (v.hidden = !on))} /></div>
			{#if guard.config.on}<div class="between"><span>{t('Erst nach der PIN zeigen')}{#if !guard.hasPin}<br /><small>{t('Lege zuerst eine PIN fest.')}</small>{/if}</span><Switch on={Boolean(v.pin)} disabled={!guard.hasPin && !v.pin} label={t('Erst nach der PIN zeigen')} onchange={(on) => app.change(() => (v.pin = on || undefined))} /></div>{/if}
			<ToDashboards view={v} />
			{#if views.length > 1}<button class="btn bad" onclick={() => confirm(t('Seite „{name}“ mit allen Karten löschen?', { name: v.name })) && removeView(v)}><Icon name="mdi:trash-can-outline" size={18} />{t('Seite löschen')}</button>{/if}
		{/if}
	</div>
{/snippet}

{#each tree as e, i (e.id)}
	{#if e.view}{@render page(e.view, i, tree.length, e.children.length)}
	{:else if e.group}
		{const g = $derived(e.group)}
		<div class="view group">
			<div class="flex">
				<button class="flex grow" disabled={!app.editing} onclick={() => (open = open === g.id ? '' : g.id)}><span class="round s"><Icon name={g.icon} /></span><b class="cut">{g.name}</b><small>{e.children.length ? t('Gruppe') : t('Gruppe, noch leer')}</small></button>
				{#if app.editing && e.children.length}{@render arrows(g.id, i, tree.filter((x) => x.view || x.children.length).length)}{/if}
			</div>
			{#if app.editing && open === g.id}
				<input class="field" aria-label={t('Name')} value={g.name} oninput={(x) => app.change(() => (g.name = x.currentTarget.value), `group-${g.id}`)} />
				<IconPicker value={g.icon} onset={(icon) => app.change(() => (g.icon = icon || 'mdi:folder-outline'))} />
				<b class="small">{t('Seiten in dieser Gruppe')}</b>
				<div class="chips">
					{#each views.filter((v) => e.children.includes(v) || !tree.some((x) => x.id === v.id && x.children.length)) as v (v.id)}
						{const inside = $derived(e.children.includes(v))}
						<button type="button" class={['chip', { on: inside }]} aria-pressed={inside} onclick={() => setParent(v, inside ? '' : g.id)}><Icon name={v.icon} size={15} />{v.name}</button>
					{/each}
				</div>
				<button class="btn" onclick={() => removeGroup(g.id)}><Icon name="mdi:folder-remove-outline" size={18} />{t('Gruppe auflösen, Seiten bleiben')}</button>
			{/if}
		</div>
	{/if}
	{#if e.children.length}<div class="kids">{#each e.children as v, j (v.id)}{@render page(v, j, e.children.length, 0)}{/each}</div>{/if}
{/each}
{#if app.editing}
	<div class="two"><button class="btn" onclick={add}><Icon name="mdi:plus" size={18} />{t('Neue Seite')}</button><button class="btn" onclick={addGroup}><Icon name="mdi:folder-plus-outline" size={18} />{t('Neue Gruppe')}</button></div>
	<small>{t('Eine Gruppe fasst Seiten zusammen, das Menü klappt sie auf. Auch eine Seite kann Unterpunkte haben.')}</small>
	<button class="btn" onclick={() => app.tune('head', 'look.nav')}><Icon name="mdi:cog-outline" size={18} />{t('Menü einstellen')}</button>
{:else if ha.isAdmin && !guard.locked}<button class="btn" onclick={() => guard.edit()}><Icon name="mdi:pencil-outline" size={18} />{t('Dashboard bearbeiten')}</button>{/if}

<style>
	.view {
		display: grid;
		gap: 12px;
		padding: 9px 12px;
		border-radius: 17px;
		background: var(--box);
		border: 1px solid transparent;
	}
	.now {
		border-color: var(--accent);
	}
	.group {
		background: none;
		border: 1px dashed var(--line);
	}
	.group button:disabled {
		opacity: 1;
	}
	.kids {
		display: grid;
		gap: 9px;
		margin-left: 14px;
		padding-left: 12px;
		border-left: 2px solid var(--line);
	}
	.pair {
		display: grid;
		gap: 6px;
	}
	.small {
		font-size: 13px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip.on {
		background: var(--accent);
		color: var(--on-accent);
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 9px;
	}
</style>
