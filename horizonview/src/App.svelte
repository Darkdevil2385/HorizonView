<script lang="ts">
	import '$lib/ha/homeStates.svelte';
	import { app, server } from '$lib/app.svelte';
	import { designVars, FONTS, wallOf } from '$lib/design';
	import { ha } from '$lib/ha/ha.svelte';
	import { hints } from '$lib/hints/hints.svelte';
	import { house } from '$lib/house.svelte';
	import { shared } from '$lib/shared/shared.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import { cssPx } from '$lib/layout/cssPx';
	import { PHONE, STRETCH } from '$lib/layout/zoom';
	import { menu } from '$lib/menu/menu.svelte';
	import { menuKey, menuPages } from '$lib/menu/tree';
	import { deviceId, screen } from '$lib/screen.svelte';
	import { theme } from '$lib/theme.svelte';
	import { trouble } from '$lib/trouble/trouble.svelte';
	import { tapEmpty } from '$lib/ui/empty';
	import Icon from '$lib/ui/Icon.svelte';
	import Announcement from './shell/Announcement.svelte';
	import Assistant from './shell/Assistant.svelte';
	import Automation from './shell/Automation.svelte';
	import Board from './shell/Board.svelte';
	import Drawer from './shell/Drawer.svelte';
	import EditBar from './shell/EditBar.svelte';
	import FirstStart from './shell/FirstStart.svelte';
	import Guarding from './shell/Guarding.svelte';
	import Header from './shell/Header.svelte';
	import Navigation from './shell/Navigation.svelte';
	import { worldVars } from '$lib/layout/worlds';
	import { neighbour, swipe } from '$lib/swipe';
	import { MediaQuery } from 'svelte/reactivity';
	import PageLock from './shell/PageLock.svelte';
	import Ringing from './shell/Ringing.svelte';
	import Safe from './shell/Safe.svelte';
	import StatusPage from './shell/StatusPage.svelte';

	house.start();
	hints.start();
	shared.start();
	$effect(app.follow);
	$effect(() => {
		const root = document.documentElement;
		const look = app.dash?.look;
		root.classList.toggle('light', theme.light);
		root.classList.toggle('world', Boolean(theme.world));
		// Für eigenes CSS: `:root[data-design="…"]`
		if (theme.world) root.dataset.design = theme.world.id;
		else delete root.dataset.design;
		root.classList.toggle('low', look?.effects === 'low');
		root.classList.toggle('dense', Boolean(look?.dense));
		for (const place of ['left', 'right', 'top', 'bottom']) root.classList.toggle(`nav-${place}`, menu.shape.place === place && (menu.shape.form !== 'button' || place === 'bottom'));
		root.classList.toggle('nav-button', menu.shape.form === 'button');
		root.classList.toggle('nav-icons', menu.shape.names === 'none');
		root.classList.toggle('nav-beside', menu.shape.names === 'beside');
		root.classList.toggle('nav-edge', menu.shape.form === 'edge');
		root.style.setProperty('--nav', String(menu.shape.size));
		const wall = wallOf(look?.wall, (path) => ha.url(path) ?? path);
		root.classList.toggle('own-wall', Boolean(wall));
		root.classList.toggle('wall-image', Boolean(look?.wall?.image?.trim()));
		const vars: Record<string, string> = { ...worldVars(theme.world, theme.light), ...designVars({ accent: look?.accent }), ...(wall ? { '--wall': wall } : {}), ...(look?.font && FONTS[look.font] ? { '--font': FONTS[look.font] } : {}) };
		for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
		return () => Object.keys(vars).forEach((name) => root.style.removeProperty(name));
	});
	$effect.pre(() => {
		const root = document.documentElement;
		const { scale, area } = screen.zoom;
		const w = app.dash?.look.screen?.w ?? 0;
		root.style.setProperty('--scale', String(scale));
		root.classList.toggle('sized', Boolean(area));
		root.classList.toggle('narrow', Boolean(area) && w <= 1320);
		if (area) root.style.setProperty('--vw', `${w / 100}px`);
		else root.style.removeProperty('--vw');
	});
	/** Offener Bereich zum Einstellen: Die Seite wird kleiner gezeigt, statt die Karten zusammenzudrücken */
	let room = $state(0);
	let roomHeight = $state(0);
	/** So hoch ist die Seite ohne Verkleinern */
	let tall = $state(0);
	const watchRoom = (el: HTMLElement) => {
		const content = el.firstElementChild as HTMLElement;
		const watch = new ResizeObserver(() => ([room, roomHeight, tall] = [el.offsetWidth, el.clientHeight, content.offsetHeight]));
		watch.observe(el);
		watch.observe(content);
		return () => watch.disconnect();
	};
	const sized = $derived.by(() => {
		const area = screen.zoom.area;
		if (!area || !room) return;
		void menuKey(app.dash?.look);
		const width = area.width - cssPx('--side') - cssPx('--right');
		// Ganze Seite zeigen: Was unten übersteht, holt der Zoom herein. Unter der Hälfte wäre es nicht mehr lesbar.
		const fit = app.dash?.look.screen?.fit;
		const long = !app.editing && fit !== 'width' && tall > roomHeight + 2 ? Math.max(0.5, roomHeight / tall) : 1;
		// Frei angeordnet ändert mehr Breite nichts an der Höhe: Die Karten füllen den Platz, der durchs Verkleinern frei wird
		const wide = fit === 'auto' && app.view?.free ? width * Math.min(STRETCH, 1 / long) : width;
		const shrink = Math.min(room / wide, long);
		return { width: wide, height: area.height, shrink: shrink < 0.995 ? shrink : 1 };
	});
	$effect(() => {
		// Zum Einstellen braucht der Bereich rechts mehr Platz als für ein Gerät
		const wide = app.panel && ['settings', 'card', 'add', 'views'].includes(app.panel.kind);
		document.documentElement.classList.toggle('wide', Boolean(wide));
		document.documentElement.classList.toggle('mid', ['more', 'help'].includes(app.panel?.kind ?? ''));
	});
	$effect(() => {
		const [w, h, dashboard, user] = [screen.width, screen.height, app.dash?.name, ha.userName];
		if (ha.demo || !app.boot || !dashboard || !user || app.editing || w <= PHONE) return;
		// Erst wenn das Fenster zur Ruhe kommt
		const timer = setTimeout(() => void server.seen(deviceId, { user, dashboard, w, h }).catch(() => {}), 3000);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		document.title = app.dash ? `${app.dash.name} · HorizonView` : 'HorizonView';
	});
	const phone = new MediaQuery('max-width: 820px');
	const calm = new MediaQuery('prefers-reduced-motion: reduce');
	const pages = swipe(
		() => !app.editing && !app.modal && !(guard.locked && guard.config.lockPages === false) && app.dash?.look.swipe !== 'off' && (phone.current || app.dash?.look.swipe === 'all'),
		(by, area) => {
			const next = neighbour(menuPages(app.dash!.views, app.dash!.groups), app.view?.id, by);
			if (!next) return;
			app.go(next.id);
			if (!calm.current && app.dash?.look.effects !== 'low') area.firstElementChild?.animate([{ transform: `translateX(${by * 60}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'ease-out' });
		}
	);
	/** Vom oberen Rand herunterziehen öffnet die Schnellsteuerung */
	let pull: { x: number; y: number } | undefined;
	const pulled = (e: TouchEvent) => {
		const { clientX, clientY } = e.changedTouches[0];
		if (pull && clientY - pull.y > 70 && Math.abs(clientX - pull.x) < 60 && !app.editing && !app.panel) app.panel = { kind: 'quick' };
		pull = undefined;
	};
	const grab = (e: TouchEvent) => {
		const { clientX: x, clientY: y } = e.touches[0];
		pull = e.touches.length === 1 && y < 26 && app.dash?.quick?.pull !== false && !guard.locked ? { x, y } : undefined;
	};
	// Daten sind da: auch bei kurzer Unterbrechung das Dashboard stehen lassen
	const seen = $derived(ha.loaded);

	function keys(e: KeyboardEvent) {
		if (guard.locked) return;
		if (e.key === 'Escape' && app.panel) app.panel = undefined;
		const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
		if (!app.editing && app.dash && ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)))) {
			e.preventDefault();
			app.panel = { kind: 'search' };
			return;
		}
		if (!app.editing || !(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input, textarea, select')) return;
		const key = e.key.toLowerCase();
		if (key === 'z') (e.preventDefault(), e.shiftKey ? app.redo() : app.undo());
		else if (key === 'y') (e.preventDefault(), app.redo());
		else if (key === 's') (e.preventDefault(), app.save());
	}
</script>

<svelte:window
	onkeydown={keys}
	ontouchstart={grab}
	ontouchend={pulled}
	onhashchange={() => app.go(decodeURIComponent(location.hash.slice(1)))}
	onbeforeunload={(e) => app.dirty && !ha.demo && e.preventDefault()}
/>

<!-- Texte stehen fest im Aufbau: nach einem Sprachwechsel einmal neu aufbauen -->
{#key `${app.language} ${app.words}`}
	{#if !seen || !app.boot}
		<StatusPage />
	{:else if !app.dash || app.setup}
		<Safe name="Erster Start" loud><FirstStart /></Safe>
	{:else}
		<Safe name="Menü"><Navigation /></Safe>
		<main class={{ drawer: app.panel && !app.modal, editing: app.editing, burger: menu.button, away: menu.shape.place === 'right', under: menu.shape.place === 'bottom' }} inert={app.modal} {@attach pages} {@attach watchRoom} {@attach tapEmpty(app.tuneWall)}>
			<div class="content" inert={guard.locked} style:width={sized && `${sized.width}px`} style:min-height={sized && `${sized.height}px`} style:zoom={sized && sized.shrink < 1 ? sized.shrink : undefined} style:max-width={app.dash.look.maxWidth ? `${app.dash.look.maxWidth}px` : undefined}>
				<Safe name="Kopfzeile">
					<Header />
					{#snippet instead()}<div class="between spare"><h1>{app.view?.name}</h1>{#if ha.isAdmin && !app.editing}<button class="round" aria-label={t('Bearbeiten')} title={t('Bearbeiten')} onclick={() => guard.edit()}><Icon name="mdi:pencil-outline" /></button>{/if}</div>{/snippet}
				</Safe>
				{#if app.view && guard.closed(app.view)}<PageLock view={app.view} />{:else}{#key app.view?.id}<Safe name="Seite" loud><Board /></Safe>{/key}{/if}
			</div>
			{#if menu.button}<button class="round menu" inert={guard.locked && guard.config.lockPages === false} aria-label={t('Menü öffnen')} title={t('Menü öffnen')} aria-expanded={menu.open} onclick={() => (menu.open = true)}><Icon name="mdi:menu" /></button>{/if}
		</main>
		<Safe name="Abläufe"><Automation /></Safe>
		<Safe name="Schutz"><Guarding /></Safe>
		<Safe name="Timer"><Ringing /></Safe>
		<Safe name="Durchsage"><Announcement /></Safe>
		<Safe name="Assistent"><Assistant /></Safe>
		{#if app.panel}<svelte:boundary onerror={(e) => (trouble.note(e, `Fenster ${app.panel?.kind}`), setTimeout(() => (app.panel = undefined)))}><Drawer />{#snippet failed()}{/snippet}</svelte:boundary>{/if}
		{#if app.editing}<EditBar />{/if}
		{#if ha.status !== 'ready'}<div class="offline chip"><Icon name="mdi:wifi-off" />{t('Verbindung unterbrochen, neuer Versuch läuft')}</div>{/if}
		{#if ha.demo && !app.editing}<a class="demo chip" href={location.pathname}>{t('Vorschau mit erfundenen Geräten – beenden')}</a>{/if}
	{/if}
{/key}
{#if app.yaml !== undefined && app.dash && app.editing}{#await import('./shell/YamlEditor.svelte') then { default: YamlEditor }}<YamlEditor />{/await}{/if}
{#if app.translating !== undefined}{#await import('./shell/Translate.svelte') then { default: Translate }}<Translate />{/await}{/if}
{#if app.toast}<div class={['toast', { bad: app.toast.bad }]} role="status">{app.toast.text}{#if app.toast.bad && ha.isAdmin}<button aria-label={t('Fehler ansehen')} title={t('Fehler ansehen')} onclick={() => (trouble.from(app.toast!.text), (app.toast = undefined))}><Icon name="mdi:bug-outline" size={19} /></button>{/if}</div>{/if}

<style>
	main {
		position: fixed;
		inset: 0 var(--right) 0 var(--side);
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
	}
	.content {
		margin: 0 auto;
		padding: calc(var(--edge) + var(--top)) var(--edge) calc(var(--edge) + var(--bottom));
		min-height: 100%;
		display: flex;
		flex-direction: column;
	}
	.spare {
		margin-bottom: 20px;
	}
	/* Neben der Kopfzeile, rollt mit der Seite */
	.menu {
		position: absolute;
		top: calc(var(--edge) + var(--top));
		left: var(--edge);
	}
	.away .menu {
		inset-inline: auto var(--edge);
	}
	/* Unten bleibt er stehen */
	.under .menu {
		position: fixed;
		z-index: 20;
		inset: auto auto max(12px, env(safe-area-inset-bottom)) 50%;
		translate: -50% 0;
		background: var(--sheet);
		box-shadow: 0 4px 20px #0004;
	}
	.burger:not(.under) :global(header) {
		padding-left: 54px;
	}
	.burger.away:not(.under) :global(header) {
		padding: 0 54px 0 0;
	}
	/* Platz für die Leiste zum Bearbeiten */
	.editing .content {
		padding-bottom: calc(110px + var(--bottom));
	}
	.offline,
	.demo {
		position: fixed;
		z-index: 30;
		left: 50%;
		translate: -50% 0;
		background: var(--sheet);
		box-shadow: 0 4px 24px #0004;
		padding: 9px 16px;
	}
	.offline {
		top: 14px;
		color: var(--warn);
	}
	.demo {
		bottom: calc(18px + var(--bottom));
		color: var(--fg);
		text-decoration: none;
	}
	.toast {
		position: fixed;
		z-index: 60;
		left: 50%;
		bottom: 92px;
		translate: -50% 0;
		max-width: min(92vw, 520px);
		padding: 12px 20px;
		border-radius: 20px;
		background: var(--fg);
		color: var(--rail);
		font-weight: 650;
		box-shadow: 0 6px 30px #0005;
	}
	.toast button {
		place-items: center;
		width: 36px;
		height: 36px;
		margin: -8px -10px -8px 6px;
		vertical-align: middle;
		display: inline-grid;
		color: inherit;
	}
	.toast.bad {
		background: #b3261e;
		color: #fff;
	}
	@media (min-width: 1100px) {
		main.drawer {
			right: calc(var(--drawer) + 20px + var(--right));
		}
	}
	@media (max-width: 820px) {
		.demo {
			bottom: 88px;
			white-space: normal;
			width: max-content;
			max-width: 92vw;
		}
		.content {
			padding-bottom: 100px;
		}
		.burger:not(.under) .content {
			padding-bottom: 30px;
		}
		.editing .content {
			padding-bottom: 150px;
		}
		.toast {
			bottom: 140px;
		}
	}
</style>
