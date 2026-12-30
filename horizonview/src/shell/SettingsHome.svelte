<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { HEAD_SHOW } from '$lib/head';
	import { t } from '$lib/i18n';
	import { designsOf, isDesign } from '$lib/layout/designs';
	import { ownWorlds } from '$lib/layout/ownWorlds.svelte';
	import { findMissing } from '$lib/missing';
	import { theme } from '$lib/theme.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import Level from '../editor/Level.svelte';
	import { assistFields, findSettings, lookFields, menuFields, PAGES, panelOf, type Page, type PageId, type Scope } from '../editor/settings';

	/** Übersicht: Suche und Bereiche mit dem, was dort gerade eingestellt ist */
	let { query: start = '' }: { query?: string } = $props();
	let query = $state(untrack(() => start));
	const dash = $derived(app.dash!);
	const hits = $derived(findSettings(query, dash));
	const missing = $derived(ha.loaded ? findMissing(dash, (id) => untrack(() => Boolean(ha.get(id)))).length : 0);
	const GROUPS: [Scope, string][] = [['dash', t('Dieses Dashboard')], ['device', t('Dieses Gerät')], ['all', t('Für alle')]];
	const choice = (fields: typeof lookFields, key: string, value: unknown) => {
		const f = fields.find((x) => x.key === key);
		return f?.type === 'select' ? t((f.options.find((o) => o[0] === value) ?? f.options[0])[1]) : '';
	};
	const after = (seconds: number) => (seconds >= 60 ? `${Math.round(seconds / 60)} min` : `${seconds} s`);
	const list = (...parts: (string | false | 0 | undefined)[]) => parts.filter(Boolean).join(' · ');
	const now = $derived.by((): Record<Exclude<PageId, 'missing'>, string> => {
		const { look, panel = {}, hints, header, quick } = dash;
		const design = designsOf(ownWorlds.all).find((x) => isDesign(look, x));
		return {
			look: list(design ? t(design.name) : t('Eigenes Aussehen'), choice(lookFields, 'mode', look.mode)),
			screen: list(`${t('Größe')} ${look.scale ?? 90} %`, look.screen && t('An den Bildschirm angepasst'), look.effects === 'low' && t('Effekte sparsam')),
			head: list(`${t('Menü')}: ${choice(menuFields, 'nav', look.nav)}`, t('{n} Einträge oben', { n: (header?.show ?? HEAD_SHOW).length })),
			quick: quick?.pull === false ? t('Blitz oben rechts') : t('Blitz oben rechts oder herunterziehen'),
			hints: hints?.show === false ? t('Aus') : list(t('An'), hints?.own?.length && t('{n} eigene', { n: hints.own.length })),
			wall: list(panel.home && t('Startseite nach {time}', { time: after(panel.home) }), panel.dim && t('Dunkel nach {time}', { time: after(panel.dim) }), panel.popups?.length && t('Kamera-Fenster')) || t('Nichts eingestellt'),
			saver: panel.saver ? list(t('Nach {time}', { time: after(panel.saver) }), panel.light ? t('Lichtpunkte') : panel.photos ? t('Fotos') : t('Uhr')) : t('Aus'),
			guard: app.settings.guard?.on ? list(t('An'), app.boot?.pin && t('mit PIN'), app.settings.guard.lock && t('Sperrt nach {time}', { time: after(app.settings.guard.lock) })) : t('Aus'),
			device: { '': t('Hell und dunkel wie Dashboard'), light: t('Immer hell'), dark: t('Immer dunkel') }[theme.device as string] ?? '',
			dashboards: app.list.length > 1 ? t('{n} Dashboards', { n: app.list.length }) : t('Weitere anlegen'),
			announce: app.settings.announce?.on ? t('An') : t('Aus'),
			assist: dash.assist?.on ? list(t('An'), choice(assistFields, 'form', dash.assist.form)) : t('Aus'),
			kiosks: t('Bildschirme mit der Kiosk-App'),
			more: list(app.languages.find(([id]) => id === (app.settings.language ?? 'de'))?.[1], app.boot?.version && `HorizonView ${app.boot.version}`)
		};
	});
	const open = (page: Page) => (app.panel = { kind: 'settings', page: page.id });
</script>

<form class="search" role="search" onsubmit={(e) => (e.preventDefault(), hits[0] && (app.panel = panelOf(hits[0], { kind: 'settings', query })))}>
	<Icon name="mdi:magnify" size={20} />
	<input type="search" placeholder={t('Einstellung suchen, z. B. Schrift')} aria-label={t('Einstellungen durchsuchen')} autocomplete="off" enterkeyhint="search" bind:value={query} />
</form>
{#if query.trim()}
	<div class="rows">
		{#each hits as h, i (`${h.page.id}/${h.at}/${h.name}/${i}`)}
			<button class="row" onclick={() => (app.panel = panelOf(h, { kind: 'settings', query }))}><span class="sign"><Icon name={h.page.icon} size={20} /></span><span class="grow"><b class="cut">{h.name}</b><small>{h.at ? t(h.page.name) : t('Bereich')}{#if h.first}{' · '}{t('zuerst „{name}“', { name: h.first })}{/if}</small></span><Icon name="mdi:chevron-right" size={18} /></button>
		{/each}
	</div>
	{#if !hits.length}<div class="empty"><Icon name="mdi:magnify-close" />{t('Hier nicht gefunden. Einstellungen einer Karte siehst du, wenn du die Karte antippst.')}</div>{/if}
{:else}
	<Level />
	{#if missing}<div class="rows"><button class="row warn" onclick={() => (app.panel = { kind: 'settings', page: 'missing' })}><span class="sign"><Icon name="mdi:help-network-outline" size={20} /></span><span class="grow"><b class="cut">{t('Fehlende Geräte')}</b><small>{missing === 1 ? t('1 Gerät ist weg oder umbenannt') : t('{n} Geräte sind weg oder umbenannt', { n: missing })}</small></span><Icon name="mdi:chevron-right" size={18} /></button></div>{/if}
	{#each GROUPS as [scope, title] (scope)}
		<h3 class="cut">{title}{#if scope === 'dash'}<small>{dash.name}</small>{/if}</h3>
		<div class="rows">
			{#each PAGES.filter((x) => x.scope === scope) as x (x.id)}
				<button class="row" onclick={() => open(x)}><span class="sign"><Icon name={x.icon} size={20} /></span><span class="grow"><b class="cut">{t(x.name)}</b><small class="cut">{now[x.id as Exclude<PageId, 'missing'>]}</small></span><Icon name="mdi:chevron-right" size={18} /></button>
			{/each}
		</div>
	{/each}
{/if}

<style>
	.search {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 0 14px;
		border-radius: 22px;
		background: var(--box);
	}
	.search:focus-within {
		outline: 2px solid var(--accent);
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 44px;
		border: 0;
		outline: 0;
		background: none;
		color: inherit;
		/* Unter 16 px vergrößert das iPhone beim Tippen die Seite */
		font: inherit;
		font-size: 16px;
	}
	h3 {
		margin-top: 8px;
	}
	h3 small {
		margin-left: 8px;
		font-weight: 400;
	}
	/* Sonst staucht das Fenster am Handy die Zeilen, statt zu rollen */
	.rows,
	h3 {
		flex: none;
	}
	.rows {
		border-radius: 18px;
		background: var(--box);
		overflow: hidden;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 58px;
		padding: 9px 12px;
		border-radius: 0;
		text-align: left;
		font-size: 13.5px;
	}
	.row + .row {
		border-top: 1px solid var(--line);
	}
	.row:hover {
		background: var(--box);
	}
	.row :global(svg) {
		flex: none;
	}
	.row .grow {
		min-width: 0;
	}
	.row .grow > * {
		display: block;
	}
	.sign {
		display: grid;
		place-items: center;
		flex: none;
		width: 36px;
		height: 36px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--accent) 18%, transparent);
	}
	.warn .sign {
		background: color-mix(in srgb, var(--warn) 25%, transparent);
	}
</style>
