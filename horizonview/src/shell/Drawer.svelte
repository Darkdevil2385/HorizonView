<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app, type CardTab } from '$lib/app.svelte';
	import Detail from '$lib/entity/Detail.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, isOn, nameOf, stateText, domainOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { allCards, findCard } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import AddCard from '../editor/AddCard.svelte';
	import CardEditor from '../editor/CardEditor.svelte';
	import CardPreview from '../editor/CardPreview.svelte';
	import { cardTabs } from '../editor/tabs';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import Help from '../editor/Help.svelte';
	import Report from '../editor/Report.svelte';
	import Announce from './Announce.svelte';
	import Dashboards from './Dashboards.svelte';
	import Flows from './Flows.svelte';
	import Log from './Log.svelte';
	import Notices from './Notices.svelte';
	import QuickPanel from './QuickPanel.svelte';
	import QuickTimer from './QuickTimer.svelte';
	import Search from './Search.svelte';
	import Settings from './Settings.svelte';
	import { pageOf } from '../editor/settings';
	import Views from '../editor/Views.svelte';

	const p = $derived(app.panel!);
	/** Die Karte, die gerade bearbeitet wird */
	const card = $derived.by(() => {
		const place = p.kind === 'card' && app.dash ? findCard(app.dash, p.id) : undefined;
		return place?.column.cards[place.index];
	});
	/** Hier liegt der Bereich über dem Dashboard, man sähe die Karte sonst nicht */
	const covered = new MediaQuery('max-width: 1099px');
	const preview = $derived(app.preview ? app.preview === 'on' : covered.current);
	/** Lichtpunkte zeigen beim Bearbeiten ohnehin ihr Bild */
	const showable = $derived(card && !['particles', 'legacy'].includes(card.type));
	const staged = $derived(p.kind === 'card' && (p.tab ?? 'content') === 'content' && Boolean(card && cardDef(card.type)?.stage?.(card.config)));
	const title = $derived.by(() => {
		switch (p.kind) {
			case 'entity':
				return nameOf(ha.get(p.id), p.id);
			case 'more':
				return String(p.config.name || p.config.title || (p.config.entity && nameOf(ha.get(p.config.entity), p.config.entity)) || t(cardDef(p.type)?.name ?? 'Karte'));
			case 'room':
				return p.name;
			case 'card':
				return t(cardDef(card?.type ?? '')?.name ?? 'Karte');
			case 'add':
				return t('Karte hinzufügen');
			case 'settings':
				return p.page ? t(pageOf(p.page).name) : t('Einstellungen');
			case 'help':
				return t('Hilfe');
			case 'report':
				return t('Gerät melden');
			case 'dashboards':
				return t('Dashboard wählen');
			case 'notices':
				return t('Meldungen');
			case 'log':
				return t('Protokoll');
			case 'search':
				return t('Suche');
			case 'announce':
				return t('Durchsage');
			case 'timer':
				return t('Timer');
			case 'quick':
				return t('Schnellsteuerung');
			case 'flows':
				return t('Szenen und Abläufe');
			default:
				return t('Seiten');
		}
	});
	const key = $derived(p.kind === 'entity' ? p.kind + p.id : p.kind === 'card' ? `${p.kind} ${p.id} ${p.tab ?? ''}` : p.kind === 'more' ? p.kind + p.type + (p.config.entity ?? '') + (p.tab ?? '') : p.kind === 'report' ? `report ${p.card ?? ''}` : p.kind === 'settings' ? `settings ${p.page ?? ''} ${p.find ?? ''}` : p.kind);
	/** Zuletzt gezeigtes Fenster, aus dem ein Gerät geöffnet wurde: Zurück führt wieder dorthin */
	let last = $state.raw<typeof p>();
	$effect(() => {
		if (['room', 'more', 'search', 'quick', 'notices'].includes(p.kind)) last = p;
		else if (p.kind !== 'entity' && p.kind !== 'help') last = undefined;
	});
	/** Aus einem Kartenstapel geöffnet: Zurück führt wieder zu ihm */
	const stack = $derived(!app.dash ? undefined : p.kind === 'card' ? findCard(app.dash, p.id)?.stack?.id : p.kind === 'add' ? app.dash.views.flatMap(allCards).find((c) => c.id === p.columnId)?.id : undefined);
	const back = $derived(stack ? { kind: 'card' as const, id: stack } : p.kind === 'settings' ? (p.page ? (p.from ?? { kind: 'settings' as const }) : undefined) : p.kind === 'help' || p.kind === 'report' || p.kind === 'room' || p.kind === 'flows' || p.kind === 'log' ? p.from : p.kind === 'entity' ? last : p.kind === 'more' ? (p.config.back as typeof p | undefined) : undefined);
	const SWITCH = ['light', 'switch', 'fan', 'input_boolean', 'humidifier'];
	/** Diese Fenster haben zwei Spalten */
	const WIDE = ['weather', 'climate', 'lights', 'energy', 'vacuum', 'vehicle', 'covers', 'adguard', 'media', 'garden', 'wallbox', 'heating', 'air', 'usage', 'week', 'costs'];
	const wide = $derived(p.kind === 'log' || (p.kind === 'more' ? WIDE.includes(p.type) : p.kind === 'entity' && ['weather', 'vacuum', 'media_player', 'camera'].includes(domainOf(p.id))));
	/** Tastatur und Vorleser springen ins Fenster und danach zurück */
	function focus(el: HTMLElement) {
		const last = document.activeElement as HTMLElement | null;
		if (app.modal) el.focus({ preventScroll: true });
		return () => last?.isConnected && last.focus({ preventScroll: true });
	}
	/** Schnell nach unten gewischt oder daneben getippt: schließen */
	let startY = 0;
</script>

<button class={['shade', { modal: app.modal }]} tabindex="-1" aria-label={t('Schließen')} onclick={() => (app.panel = undefined)}></button>
<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
<aside class={{ modal: app.modal, wide }} aria-label={title} role={app.modal ? 'dialog' : undefined} aria-modal={app.modal || undefined} tabindex="-1" {@attach focus}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="between top" ontouchstart={(e) => (startY = e.touches[0].clientY)} ontouchend={(e) => e.changedTouches[0].clientY - startY > 70 && (app.panel = undefined)}>
		{#if back}<button class="round s" aria-label={t('Zurück')} onclick={() => (app.panel = back)}><Icon name="mdi:arrow-left" /></button>{/if}
		<h2 class={['grow', p.kind === 'settings' && p.page ? 'long' : 'cut']}>{title}</h2>
		{#if showable}<button class={['round s', { on: preview }]} aria-label={t('Vorschau der Karte')} title={t('Vorschau der Karte')} aria-pressed={preview} onclick={() => app.setPreview(!preview)}><Icon name={preview ? 'mdi:eye-outline' : 'mdi:eye-off-outline'} /></button>{/if}
		{#if ['card', 'add', 'settings', 'views'].includes(p.kind)}<button class="round s" aria-label={t('Hilfe')} title={t('Hilfe')} onclick={() => (app.panel = { kind: 'help', from: p })}><Icon name="mdi:help" /></button>{/if}
		<button class="round s" aria-label={t('Schließen')} onclick={() => (app.panel = undefined)}><Icon name="mdi:close" /></button>
	</div>
	{#if card && p.kind === 'card'}
		<div class="head">
			{#if preview && showable && !staged}{#key card.id}<CardPreview {card} />{/key}{/if}
			<Tabs tabs={cardTabs(card)} bind:value={() => p.tab ?? 'content', (tab) => (app.panel = { ...p, tab: tab as CardTab })} />
		</div>
	{/if}
	{#key key}
		<div class="body">
			{#if p.kind === 'entity'}<Detail id={p.id} />
			{:else if p.kind === 'more'}
				{const More = $derived(cardDef(p.type)?.more)}
				{#if More}<More config={p.config} tab={p.tab} />{/if}
			{:else if p.kind === 'room'}
				{#each p.ids as id (id)}
					{const e = $derived(ha.get(id))}
					<div class={['line item', { lit: isOn(e) && domainOf(id) === 'light' }]}>
						<button class="flex grow" onclick={() => app.details(id)}><span class="round s"><Icon name={iconOf(e, id)} /></span><span class="grow"><b class="cut">{nameOf(e, id)}</b><small>{stateText(e)}</small></span></button>
						{#if SWITCH.includes(domainOf(id))}<Switch on={isOn(e)} label={nameOf(e, id)} onchange={() => app.toggle(id)} />{/if}
					</div>
				{:else}<div class="empty"><Icon name="mdi:sofa-outline" />{t('In diesem Raum sind noch keine Geräte. Ordne sie in Home Assistant dem Bereich zu.')}</div>{/each}
			{:else if p.kind === 'card'}<CardEditor id={p.id} tab={p.tab} />
			{:else if p.kind === 'add'}<AddCard columnId={p.columnId} />
			{:else if p.kind === 'settings'}<Settings page={p.page} find={p.find} query={p.query} />
			{:else if p.kind === 'help'}<Help from={p.from} />
			{:else if p.kind === 'report'}<Report card={p.card} />
			{:else if p.kind === 'notices'}<Notices />
			{:else if p.kind === 'log'}<Log place={p.place} />
			{:else if p.kind === 'search'}<Search />
			{:else if p.kind === 'announce'}<Announce />
			{:else if p.kind === 'timer'}<QuickTimer />
			{:else if p.kind === 'flows'}<Flows />
			{:else if p.kind === 'quick'}<QuickPanel />
			{:else if p.kind === 'dashboards'}<Dashboards />
			{:else}<Views />{/if}
		</div>
	{/key}
</aside>

<style>
	aside {
		position: fixed;
		z-index: 40;
		top: calc(14px + var(--top));
		right: calc(14px + var(--right));
		bottom: calc(14px + var(--bottom));
		outline: 0;
		width: var(--drawer);
		display: flex;
		flex-direction: column;
		border-radius: 26px;
		background: var(--sheet);
		border: 1px solid var(--line);
		box-shadow: 0 8px 40px #0003;
		animation: in 0.25s ease-out;
	}
	@keyframes in {
		from {
			transform: translateX(40px);
			opacity: 0;
		}
	}
	.shade {
		display: none;
	}
	/* Milchglas vor dem unscharfen Dashboard */
	.modal {
		background: var(--milk);
		backdrop-filter: blur(38px) saturate(1.5);
		box-shadow: inset 0 1px #ffffff30, 0 24px 80px #0f122440;
	}
	.shade.modal {
		display: block;
		position: fixed;
		inset: 0;
		z-index: 39;
		border-radius: 0;
		background: var(--veil);
		backdrop-filter: blur(9px);
		box-shadow: none;
		animation: fade 0.2s;
	}
	/* Glas in Glas sieht man nicht, es kostet nur */
	.modal :global(.glass) {
		backdrop-filter: none;
	}
	@media (min-width: 821px) {
		aside.modal {
			inset: 0;
			margin: auto;
			width: min(500px, calc(100% - 48px));
			height: fit-content;
			max-height: calc(100% - 48px);
			border-radius: 30px;
			animation-name: pop;
		}
		aside.modal.wide {
			width: min(900px, calc(100% - 48px));
		}
		.modal .top {
			padding: 20px 20px 14px 26px;
		}
		.modal .body {
			padding: 4px 22px 24px;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes pop {
		from {
			transform: translateY(14px) scale(0.97);
			opacity: 0;
		}
	}
	.top {
		padding: 16px 16px 12px 20px;
	}
	/* Namen der Bereiche nicht abschneiden, lieber umbrechen */
	.long {
		min-width: 0;
		font-size: 18px;
		line-height: 1.15;
		text-wrap: balance;
	}
	.body {
		container: window / inline-size;
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 4px 16px 22px;
	}
	/* Bleibt stehen, während die Einstellungen darunter rollen */
	.head {
		flex: none;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 12px;
		padding: 2px 16px 12px;
	}
	.item {
		padding: 10px 12px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
	.item:not(.lit) {
		background: var(--box);
	}
	.item .grow .grow > * {
		display: block;
	}
	@media (max-width: 1099px) {
		.shade:not(.modal) {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 39;
			background: #0007;
		}
	}
	@media (max-width: 820px) {
		aside {
			inset: auto 0 0;
			width: auto !important;
			max-height: 86dvh;
			border-radius: 26px 26px 0 0;
			animation-name: up;
		}
		aside .top::before {
			content: '';
			position: absolute;
			top: 7px;
			left: 50%;
			width: 40px;
			height: 4px;
			margin-left: -20px;
			border-radius: 4px;
			background: #8888;
		}
	}
	@keyframes up {
		from {
			transform: translateY(100%);
		}
	}
</style>
