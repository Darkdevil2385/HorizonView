<script lang="ts">
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { assist } from '$lib/assist/assist.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { clock, isOn } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { hints } from '$lib/hints/hints.svelte';
	import { t } from '$lib/i18n';
	import { menu } from '$lib/menu/menu.svelte';
	import { menuKey, type Entry } from '$lib/menu/tree';
	import { theme } from '$lib/theme.svelte';
	import type { Action, View } from '$lib/types';
	import { tapEmpty } from '$lib/ui/empty';
	import Icon from '$lib/ui/Icon.svelte';
	import { tick, untrack } from 'svelte';

	const look = $derived(app.dash?.look);
	const shape = $derived(menu.shape);
	const entries = $derived(menu.entries);
	const current = $derived(app.view?.id);
	const tune = () => app.editing && ((menu.open = false), app.tune('head', 'look.nav'));
	const chosen = $derived(app.editing && app.panel?.kind === 'settings' && app.panel.find === 'look.nav');
	const still = $derived(app.modal || (guard.locked && guard.config.lockPages === false));
	/** Breit ausgeklappt: hinter dem Knopf immer, sonst solange jemand davor ist */
	const wide = $derived(menu.button || (shape.form === 'open' && menu.open));
	const beside = $derived(wide || shape.names === 'beside');
	const fold = $derived(menu.button || (shape.fold && (shape.form !== 'open' || menu.open)));
	const shown = $derived(!menu.button || menu.open);
	/** Hinter dem Knopf kommt es von der Seite, an der es eingestellt ist */
	const place = $derived(shape.place);
	const across = $derived(!shape.tall && !menu.button);

	// Die Gruppe der offenen Seite steht offen, beim Wechsel schließt sich alles andere
	$effect(() => {
		const group = menu.groupOf(current);
		untrack(() => ((fly = undefined), (menu.unfolded = group || (menu.entries.some((e) => e.id === current) ? current! : menu.unfolded))));
	});
	// Andere Form gewählt: Was offen war, passt nicht mehr
	const style = $derived(menuKey(look) + menu.button + look?.navSub);
	$effect(() => {
		void style;
		untrack(close);
	});
	/** Quer ausgeklappt stehen die Unterpunkte in einer eigenen Zeile */
	const row = $derived(wide && across ? entries.find((e) => e.id === menu.unfolded && e.children.length) : undefined);
	/** Quer reicht der Platz nicht immer: Dann verlieren zuerst die weiteren Knöpfe ihren Namen */
	let tight = $state(false);
	const measure = (nav: HTMLElement) => {
		if (!across || shape.names !== 'beside') return;
		void [entries, extras, menu.unfolded, menu.open];
		const views = nav.querySelector('.views')!;
		const look = () => {
			tight = false;
			void tick().then(() => (tight = views.scrollWidth > views.clientWidth + 1));
		};
		untrack(look);
		window.addEventListener('resize', look);
		return () => window.removeEventListener('resize', look);
	};
	/** Das Mausrad rollt auch ein quer liegendes Menü */
	const wheel = (e: WheelEvent & { currentTarget: HTMLElement }) => {
		const el = e.currentTarget;
		if (!across || e.deltaX || el.scrollWidth <= el.clientWidth) return;
		e.preventDefault();
		el.scrollLeft += e.deltaY;
	};
	/** Bei vielen Seiten rollt das Menü: die offene bleibt im Bild */
	const follow = (id: string) => (el: HTMLElement) => {
		if (id === current) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	};
	/** Frisch Aufgeklapptes soll zu sehen sein */
	const reveal = (el: HTMLElement) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	function go(v: View) {
		app.go(v.id);
		fly = undefined;
		menu.open = false;
	}

	/** Unterpunkte als Fenster neben dem Menü */
	let fly = $state<{ entry: string; at: number; dock?: boolean }>();
	const flying = $derived(fly && entries.find((e) => e.id === fly!.entry));
	function tap(e: Entry, el: HTMLElement, dock = false) {
		if (!e.children.length) return e.view && go(e.view);
		const inside = e.id === current || e.children.some((v) => v.id === current);
		const first = e.view ?? e.children[0];
		// Zugeklappt ist kein Platz für Unterpunkte
		if (shape.form === 'open' && !menu.open && !dock) return void ((menu.open = true), (menu.unfolded = e.id));
		if (fold && !dock) {
			menu.unfolded = menu.unfolded === e.id && (inside || !e.view) ? '' : e.id;
			if ((e.view || look?.navJump) && !inside && menu.unfolded) app.go(first.id);
			return;
		}
		if (fly?.entry === e.id) return void (fly = undefined);
		if (look?.navJump && !inside) app.go(first.id);
		const nav = el.closest('nav')!;
		const [a, b] = [el.getBoundingClientRect(), nav.getBoundingClientRect()];
		const next = { entry: e.id, dock, at: shape.tall && !dock ? (a.top - b.top) / (b.height / nav.offsetHeight || 1) : (a.left - b.left) / (b.width / nav.offsetWidth || 1) };
		// Der Seitenwechsel oben schließt Fenster, dieses soll bleiben
		queueMicrotask(() => setTimeout(() => (fly = next)));
	}
	/** Ragt es über den Rand, rückt es zurück */
	const fit = (el: HTMLElement) => {
		const area = document.querySelector('main')!.getBoundingClientRect();
		const box = el.getBoundingClientRect();
		const scale = box.width / el.offsetWidth || 1;
		if (fly?.dock) return;
		if (shape.tall) el.style.translate = `0 ${Math.min(0, area.bottom - 12 - box.bottom) / scale}px`;
		else el.style.translate = `${Math.min(0, area.right - 12 - box.right) / scale}px 0`;
	};
	/** Zeigt dorthin, wo die Unterpunkte erscheinen */
	const arrow = $derived(`mdi:chevron-${across ? (fold && !wide ? 'right' : place === 'bottom' ? 'up' : 'down') : fold ? 'down' : place === 'right' ? 'left' : 'right'}`);
	const close = () => ((fly = undefined), (menu.open = false));

	interface Extra {
		id: string;
		icon?: string;
		name: string;
		text?: string;
		badge?: number;
		on?: boolean;
		press?: () => void;
	}
	const extras = $derived.by((): Extra[] => {
		const all: Record<string, Extra | false> = {
			clock: { id: 'clock', name: t('Uhrzeit'), text: clock(app.now) },
			search: { id: 'search', icon: 'mdi:magnify', name: t('Suche'), press: () => (app.panel = { kind: 'search' }) },
			quick: { id: 'quick', icon: 'mdi:lightning-bolt-outline', name: t('Schnellsteuerung'), press: () => (app.panel = { kind: 'quick' }) },
			bell: { id: 'bell', icon: 'mdi:bell-outline', name: t('Meldungen'), badge: hints.count, press: () => (app.panel = { kind: 'notices' }) },
			announce: announce.on && { id: 'announce', icon: 'mdi:bullhorn-outline', name: t('Durchsage'), press: () => (app.panel = { kind: 'announce' }) },
			assist: assist.on && { id: 'assist', icon: 'mdi:creation-outline', name: assist.name, press: () => assist.toggle() },
			timer: { id: 'timer', icon: 'mdi:timer-outline', name: t('Timer'), press: () => (app.panel = { kind: 'timer' }) },
			theme: { id: 'theme', icon: theme.light ? 'mdi:weather-night' : 'mdi:white-balance-sunny', name: theme.light ? t('Dunkel') : t('Hell'), press: () => theme.set(theme.light ? 'dark' : 'light') },
			boards: app.list.length > 1 && { id: 'boards', icon: 'mdi:view-dashboard-outline', name: t('Dashboards'), press: () => (app.panel = { kind: 'dashboards' }) },
			lock: guard.works && Boolean(guard.config.lockButton) && { id: 'lock', icon: 'mdi:lock-outline', name: t('Sperren'), press: () => guard.lock() }
		};
		const own = (look?.navOwn ?? []).map((x, i): Extra => {
			const action = x.action as Action | undefined;
			return { id: `own${i}`, icon: x.icon || 'mdi:star-outline', name: x.name || t('Eintrag'), on: action?.type === 'toggle' && isOn(ha.get(action.entity ?? '')), press: () => void app.run(action) };
		});
		return [...own, ...(look?.navExtra ?? []).flatMap((id) => all[id] || [])];
	});
	const press = (x: Extra) => {
		if (app.editing) return tune();
		if (guard.locked) return void guard.bumps++;
		close();
		x.press?.();
	};

	/** Auf dem Handy passen fünf Knöpfe, der letzte öffnet dann alle Seiten */
	const dock = $derived(entries.length > 5 ? entries.slice(0, 4) : entries);
	const at = (e: Entry) => e.id === current || e.children.some((v) => v.id === current);
	const hidden = (e: Entry) => Boolean(e.view?.hidden) || (!e.view && !e.children.length);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (fly || menu.open) && close()} />

{#snippet one(v: View, small = false)}
	<button class={['item', { on: v.id === current, ghost: v.hidden, small }]} title={v.name} aria-current={v.id === current ? 'page' : undefined} onclick={() => go(v)} {@attach follow(v.id)}><span class="round"><Icon name={v.icon} /></span><span class="cut">{v.name}</span></button>
{/snippet}

{#if (menu.open || fly) && !still}<button class={['away', { dark: menu.button && menu.open }]} tabindex="-1" aria-label={t('Schließen')} onclick={close}></button>{/if}
{#if shown}
	<nav class={['side glass', menu.button ? `sheet from-${place}` : `${place} ${shape.form}`, `mark-${shape.mark}`, look?.navAlign && `at-${look.navAlign}`, { beside: beside && !(wide && across), wide, tight, tall: !across, phone: menu.phone.current && menu.button, names: beside || wide || shape.names === 'under', editing: app.editing, chosen }]} style:zoom={shape.size !== 1 && !menu.button ? shape.size : undefined} inert={still} aria-label={t('Seiten')} onpointerenter={(e) => shape.form === 'open' && e.pointerType === 'mouse' && !app.editing && (menu.open = true)} onpointerleave={(e) => shape.form === 'open' && e.pointerType === 'mouse' && !menu.button && (menu.open = false)} {@attach tapEmpty(tune)} {@attach measure}>
		{#if shape.form === 'open' && !menu.button}<button class="item handle" aria-expanded={menu.open} aria-label={menu.open ? t('Menü zuklappen') : t('Menü aufklappen')} onclick={() => (menu.open = !menu.open)}><span class="round"><Icon name={menu.open ? 'mdi:menu-open' : 'mdi:menu'} /></span>{#if menu.open}<span class="cut">{app.dash?.name}</span>{/if}</button>{/if}
		{#if menu.button}<div class="between title"><b class="cut">{app.dash?.name}</b><button class="round s" aria-label={t('Schließen')} onclick={close}><Icon name="mdi:close" /></button></div>{/if}
		<div class="views" onwheel={wheel}>
			{#each entries as e (e.id)}
				{const more = $derived(e.children.length > 0)}
				{const unfolded = $derived(more && fold && menu.unfolded === e.id)}
				<div class="entry">
				<button class={['item', { on: e.id === current, within: e.id !== current && at(e), ghost: hidden(e), more }]} title={e.name} aria-current={e.id === current ? 'page' : undefined} aria-expanded={more ? unfolded || fly?.entry === e.id : undefined} onclick={(x) => tap(e, x.currentTarget)} {@attach follow(e.id)}><span class="round"><Icon name={e.icon} /></span><span class="cut">{e.name}</span>{#if more}<span class={['turn', { down: unfolded }]}><Icon name={arrow} size={15} /></span>{/if}</button>
				{#if unfolded && !(wide && across)}<div class="below" {@attach reveal}>{#each e.children as v (v.id)}{@render one(v, true)}{/each}</div>{/if}
				</div>
			{/each}
			{#if app.editing}<button class="item" onclick={() => ((menu.open = false), (app.panel = { kind: 'views' }))}><span class="round"><Icon name="mdi:plus" /></span><span class="cut">{t('Seiten')}</span></button><button class="item" title={t('Menü einstellen')} onclick={tune}><span class="round"><Icon name="mdi:cog-outline" /></span><span class="cut">{t('Menü')}</span></button>{/if}
		</div>
		{#if extras.length}
			<div class="extras">
				{#each extras as x (x.id)}
					{#if x.text}<time>{x.text}</time>
					{:else}<button class={['item', { lit: x.on }]} title={x.name} aria-label={x.badge ? `${x.name}: ${x.badge}` : x.name} onclick={() => press(x)}><span class="round"><Icon name={x.icon!} />{#if x.badge}<i>{x.badge}</i>{/if}</span><span class="cut">{x.name}</span></button>{/if}
				{/each}
			</div>
		{/if}
		{#if row}<div class="below row">{#each row.children as v (v.id)}{@render one(v, true)}{/each}</div>{/if}
		{#if flying && !fly?.dock}
			{#key flying.id}<div class={['fly', shape.place]} style:--at="{fly!.at}px" {@attach fit}>
				{#if flying.group}<b class="cut">{flying.name}</b>{:else if flying.view}{@render one(flying.view)}{/if}
				{#each flying.children as v (v.id)}{@render one(v)}{/each}
			</div>{/key}
		{/if}
	</nav>
{/if}
{#if menu.phone.current && !menu.button}
	<nav class={['dock', { bare: look?.navPhone === 'icons' }]} inert={still} aria-label={t('Seiten')}>
		{#each dock as e (e.id)}<button class={{ on: at(e) }} aria-label={e.name} aria-current={e.id === current ? 'page' : undefined} aria-expanded={e.children.length ? fly?.entry === e.id : undefined} onclick={(x) => tap(e, x.currentTarget, true)}><span class="sign"><Icon name={e.icon} size={22} />{#if e.children.length}<span class="turn"><Icon name="mdi:chevron-up" size={13} /></span>{/if}</span><span class="cut">{e.name}</span></button>{/each}
		{#if dock.length < entries.length || app.editing}<button class={{ on: !dock.some(at) }} aria-label={t('Mehr')} onclick={() => ((fly = undefined), (app.panel = { kind: 'views' }))}><Icon name="mdi:dots-horizontal" size={22} /><span class="cut">{t('Mehr')}</span></button>{/if}
		{#if flying && fly?.dock}
			<div class="fly over">
				{#if flying.group}<b class="cut">{flying.name}</b>{:else if flying.view}{@render one(flying.view)}{/if}
				{#each flying.children as v (v.id)}{@render one(v)}{/each}
			</div>
		{/if}
	</nav>
{/if}

<style>
	.side {
		position: fixed;
		z-index: 20;
		inset: 14px auto 14px 14px;
		width: calc(var(--bar) - 18px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		padding: 14px 4px;
		border-radius: 28px;
	}
	.views {
		flex: 1;
		width: 100%;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 7px;
		overflow-y: auto;
		scrollbar-width: none;
	}
	/* Ein Eintrag mit seinen Unterpunkten */
	.entry {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 7px;
		flex: none;
		width: 100%;
	}
	/* Mittig, bei vielen Seiten beginnt es oben */
	.views > :first-child {
		margin-top: auto;
	}
	.views > :last-child {
		margin-bottom: auto;
	}
	.at-start .views > :first-child,
	.at-end .views > :last-child {
		margin-block: 0;
	}
	.item {
		position: relative;
		display: grid;
		justify-items: center;
		flex: none;
		gap: 3px;
		width: 100%;
		border-radius: 16px;
		font-size: 11px;
		font-weight: 650;
		color: var(--dim);
	}
	.item > .cut {
		max-width: 100%;
		padding: 0 4px;
	}
	.item .round {
		position: relative;
		background: none;
		width: 42px;
		height: 42px;
		font-size: 22px;
	}
	.item:hover .round {
		background: var(--box);
	}
	.item.small .round {
		width: 34px;
		height: 34px;
		font-size: 18px;
	}
	.below {
		display: grid;
		gap: 5px;
		flex: none;
		width: 100%;
	}
	.names:not(.beside) .below {
		padding: 6px 0;
		border-radius: 18px;
		background: var(--box);
	}
	.on,
	.within {
		color: var(--fg);
	}
	.on .round {
		background: var(--accent);
		color: var(--on-accent);
	}
	.within .round {
		background: var(--box);
	}
	.lit {
		background: none;
	}
	.lit .round {
		background: var(--amber);
		color: #242633;
	}
	.turn {
		position: absolute;
		top: 13px;
		right: 2px;
		display: grid;
		opacity: 0.75;
		transition: rotate 0.2s;
	}
	.down {
		rotate: 180deg;
	}

	/* Name neben dem Symbol */
	.beside .item {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 3px 10px 3px 4px;
		font-size: 14px;
		text-align: left;
	}
	.beside .item > .cut {
		flex: 1;
		min-width: 0;
		padding: 0;
	}
	.beside .item .round {
		width: 38px;
		height: 38px;
		font-size: 20px;
	}
	.beside .turn {
		position: static;
		flex: none;
	}
	.beside.tall {
		padding-inline: 10px;
	}
	.beside.tall .below {
		padding-left: 20px;
	}
	.beside .small {
		font-size: 13px;
	}
	.beside .small .round {
		width: 30px;
		height: 30px;
		font-size: 17px;
	}

	/* Kennzeichen der offenen Seite */
	.mark-fill .on,
	.mark-line .on,
	.mark-text .on {
		color: var(--fg);
	}
	:is(.mark-fill, .mark-line, .mark-text) .on .round {
		background: none;
		color: var(--accent);
	}
	.mark-fill .on {
		background: color-mix(in srgb, var(--accent) 24%, transparent);
	}
	.mark-fill .item:not(.on):hover {
		background: var(--box);
	}
	.mark-fill .item:hover .round {
		background: none;
	}
	.mark-text .on {
		color: var(--accent);
	}
	.mark-line .on::before {
		content: '';
		position: absolute;
		border-radius: 3px;
		background: var(--accent);
		inset: 8px auto 8px 0;
		width: 3px;
	}
	:is(.right, .from-right).mark-line .on::before {
		inset: 8px 0 8px auto;
	}
	:is(.top, .bottom).mark-line > .views .on::before {
		inset: auto 14px 0;
		width: auto;
		height: 3px;
	}
	.bottom.mark-line > .views .on::before {
		inset: 0 14px auto;
	}

	/* Weitere Knöpfe */
	.extras {
		display: grid;
		gap: 5px;
		flex: none;
		width: 100%;
		padding-top: 10px;
		border-top: 1px solid var(--line);
	}
	.extras time {
		justify-self: center;
		font-size: 17px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	i {
		position: absolute;
		top: 0;
		right: 0;
		min-width: 17px;
		height: 17px;
		padding: 0 4px;
		border-radius: 9px;
		display: grid;
		place-items: center;
		background: var(--accent);
		color: var(--on-accent);
		font: 700 10.5px/1 var(--font);
	}

	/* Wie bei den Karten: gestrichelt heißt, hier lässt sich etwas einstellen */
	.editing {
		outline: 2px dashed #8886;
		outline-offset: -2px;
		cursor: pointer;
	}
	.editing.chosen {
		outline: 2px solid var(--accent);
	}
	.right {
		inset: 14px 14px 14px auto;
	}

	/* Quer: so breit wie nötig, mittig */
	.top,
	.bottom {
		inset: 14px 14px auto;
		width: max-content;
		max-width: calc(100% - 28px);
		flex-direction: row;
		gap: 8px;
		margin: 0 auto;
		padding: 7px 10px;
		border-radius: 26px;
	}
	.at-start:is(.top, .bottom) {
		margin-left: 0;
	}
	.at-end:is(.top, .bottom) {
		margin-right: 0;
	}
	.bottom {
		inset: auto 14px 14px;
	}
	:is(.top, .bottom) > .views {
		flex-direction: row;
		gap: 2px;
		overflow: auto hidden;
	}
	:is(.top, .bottom) .entry {
		display: flex;
		gap: 2px;
		width: auto;
	}
	:is(.top, .bottom) > .views > * {
		margin-block: 0;
	}
	:is(.top, .bottom) > :is(.views, .extras) .item {
		width: 78px;
	}
	/* Ausgeklappt stehen die Unterpunkte in derselben Reihe */
	:is(.top, .bottom) .below {
		display: flex;
		gap: 2px;
		width: auto;
		padding: 0;
		border-radius: 16px;
		background: var(--box);
	}
	:is(.top, .bottom) > :is(.views, .extras) .round {
		width: 36px;
		height: 36px;
		font-size: 20px;
	}
	:is(.top, .bottom):not(.names) > :is(.views, .extras) .item {
		width: 46px;
	}
	:is(.top, .bottom).beside > :is(.views, .extras) .item {
		width: auto;
		max-width: 220px;
	}
	:is(.top, .bottom).beside.tight > .extras > .item {
		padding: 3px;
	}
	:is(.top, .bottom) > .extras {
		display: flex;
		align-items: center;
		width: auto;
		padding: 0 0 0 8px;
		border: 0;
		border-left: 1px solid var(--line);
	}
	:is(.top, .bottom) .turn {
		top: 0;
		right: 10px;
	}
	:is(.top, .bottom):not(.names) .turn {
		right: -1px;
	}

	/* Am Rand anliegend */
	.edge.tall {
		inset-block: 0;
		width: calc(var(--bar) - 14px);
		padding-block: 18px;
		border-width: 0 1px 0 0;
		border-radius: 0;
	}
	.edge.left {
		left: 0;
	}
	.edge.right {
		right: 0;
		border-width: 0 0 0 1px;
	}
	.edge:is(.top, .bottom) {
		inset-inline: 0;
		width: auto;
		max-width: none;
		margin: 0;
		padding: 5px 16px;
		border-radius: 0;
		border-width: 0 0 1px;
	}
	.edge.top {
		top: 0;
	}
	.edge.bottom {
		bottom: 0;
		border-width: 1px 0 0;
	}
	.edge:is(.top, .bottom) > .views > :first-child {
		margin-left: auto;
	}
	.edge:is(.top, .bottom) > .views > :last-child {
		margin-right: auto;
	}
	.edge.at-start:is(.top, .bottom) > .views > :first-child {
		margin-left: 0;
	}
	.edge.at-end:is(.top, .bottom) > .views > :last-child {
		margin-right: 0;
	}

	/* Jeder Eintrag steht für sich */
	.pills {
		border-color: transparent;
		background: none;
		box-shadow: none;
		backdrop-filter: none;
	}
	.pills > .extras {
		border: 0;
		padding: 0;
	}
	.pills:not(.beside) > :is(.views, .extras) .item:not(.on, .lit) .round,
	.pills.beside > :is(.views, .extras) .item:not(.on) {
		background: color-mix(in srgb, var(--sheet) 55%, transparent);
		box-shadow: 0 3px 12px #0002;
	}
	.pills.beside .item {
		border-radius: 24px;
	}
	.pills.beside.mark-round .on {
		background: var(--accent);
		color: var(--on-accent);
	}

	/* Nur Symbole, der Name bleibt für Vorleser. Wird es quer eng, gehört der Platz den Seiten. */
	:is(.top, .bottom).beside.tight > .extras .cut,
	.side:not(.names) > :is(.views, .extras) .cut {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.side:not(.names) .turn {
		top: 14px;
		right: 0;
	}

	/* Klappt über dem Dashboard auf */
	.open {
		transition: width 0.22s;
	}
	.wide {
		z-index: 28;
		background: var(--sheet);
		box-shadow: 0 10px 50px #0006;
	}
	.wide.tall {
		width: 256px;
	}
	/* Quer wächst es nach unten oder oben. Die Symbole bleiben, wo sie sind. */
	.open:is(.top, .bottom) > :is(.views, .extras) .item,
	.open:is(.top, .bottom) > .handle {
		width: 74px;
	}
	.open:is(.top, .bottom) > .handle .round {
		width: 36px;
		height: 36px;
		font-size: 20px;
	}
	.open:is(.top, .bottom):not(.names) .turn {
		right: 12px;
	}
	.wide:is(.top, .bottom) .item > .cut {
		white-space: normal;
		text-align: center;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.wide:is(.top, .bottom),
	.wide:is(.top, .bottom) > :is(.views, .extras) {
		align-items: flex-start;
	}
	.open:is(.top, .bottom) time {
		align-self: flex-start;
		line-height: 36px;
	}
	.wide:is(.top, .bottom) {
		flex-wrap: wrap;
	}
	.wide > .row {
		flex: none;
		flex-wrap: wrap;
		justify-content: center;
		/* Die Zeile macht das Menü nicht breiter */
		width: 0;
		min-width: 100%;
		max-height: 60vh;
		overflow-y: auto;
		padding: 7px;
		gap: 6px;
	}
	.wide > .row .item {
		width: 82px;
	}
	.wide.bottom > .row {
		order: -1;
	}
	.tall .handle .cut {
		font-size: 15px;
		font-weight: 700;
		color: var(--fg);
	}
	.sheet {
		z-index: 45;
		width: min(310px, calc(100% - 40px));
		padding-block: 18px max(14px, env(safe-area-inset-bottom));
		animation: come 0.22s ease-out;
	}
	.sheet.from-right {
		inset: 14px 14px 14px auto;
		--from: 40px 0;
	}
	/* Von oben oder unten: so hoch wie nötig, die Einträge stehen nebeneinander */
	.sheet:is(.from-top, .from-bottom) {
		inset: 14px 14px auto;
		width: auto;
		max-width: 1080px;
		max-height: calc(100% - 70px);
		margin: 0 auto;
		--from: 0 -40px;
	}
	.sheet.from-bottom {
		inset: auto 14px max(14px, env(safe-area-inset-bottom));
		--from: 0 40px;
	}
	.sheet:is(.from-top, .from-bottom) > .views {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		align-items: start;
	}
	.sheet:is(.from-top, .from-bottom) > .extras {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px 12px;
	}
	.sheet:is(.from-top, .from-bottom) > .extras .item {
		width: auto;
	}
	.sheet:is(.from-top, .from-bottom) > .views > :last-child {
		margin-bottom: 0;
	}
	.sheet .views > :first-child {
		margin-top: 0;
	}
	.title {
		width: 100%;
		padding: 0 6px;
		font-size: 17px;
	}
	@keyframes come {
		from {
			translate: var(--from, -40px 0);
			opacity: 0;
		}
	}
	.away {
		position: fixed;
		z-index: 19;
		inset: 0;
		border-radius: 0;
	}
	.away.dark {
		z-index: 44;
		background: var(--veil);
	}

	/* Unterpunkte daneben */
	.fly {
		position: absolute;
		z-index: 2;
		top: calc(var(--at) - 8px);
		left: calc(100% + 10px);
		display: grid;
		gap: 4px;
		min-width: 190px;
		max-width: 290px;
		max-height: 70vh;
		overflow-y: auto;
		padding: 9px;
		border-radius: 22px;
		background: var(--sheet);
		border: 1px solid var(--line);
		box-shadow: 0 12px 50px #0006;
		cursor: default;
	}
	.fly.right {
		inset: calc(var(--at) - 8px) calc(100% + 10px) auto auto;
	}
	.fly.top {
		inset: calc(100% + 10px) auto auto var(--at);
	}
	.fly.bottom {
		inset: auto auto calc(100% + 10px) var(--at);
	}
	.fly > b {
		padding: 5px 9px;
		font-size: 13px;
		color: var(--dim);
	}
	.fly .item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 12px 4px 5px;
		font-size: 14px;
		text-align: left;
	}
	.fly .item .cut {
		padding: 0;
	}
	.fly .item .round {
		width: 36px;
		height: 36px;
		font-size: 19px;
	}
	.fly .item:not(.on):hover {
		background: var(--box);
	}
	.over {
		inset: auto 0 calc(100% + 10px);
		max-width: none;
	}
	.over .item {
		min-height: 50px;
	}

	.ghost {
		opacity: 0.5;
	}
	.dock {
		position: fixed;
		z-index: 20;
		inset: auto 10px max(10px, env(safe-area-inset-bottom));
		display: flex;
		padding: 7px 5px;
		border-radius: 24px;
		background: var(--sheet);
		box-shadow: 0 6px 30px #0004;
	}
	.dock > button {
		display: grid;
		justify-items: center;
		align-content: center;
		flex: 1;
		gap: 3px;
		min-width: 0;
		min-height: 48px;
		font-size: 11px;
		font-weight: 650;
		color: var(--dim);
	}
	.dock > button > .cut {
		max-width: 100%;
		padding: 0 4px;
	}
	.bare > button > .cut {
		display: none;
	}
	.dock > .on {
		color: var(--accent);
	}
	.sign {
		position: relative;
	}
	.sign .turn {
		top: 3px;
		right: -14px;
	}
	@media (max-width: 820px) {
		.side:not(.phone) {
			display: none;
		}
		.sheet .item {
			min-height: 48px;
		}
	}
</style>
