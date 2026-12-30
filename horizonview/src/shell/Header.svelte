<script lang="ts">
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { assist } from '$lib/assist/assist.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock } from '$lib/ha/format';
	import { guard } from '$lib/guard/guard.svelte';
	import { HEAD_SHOW } from '$lib/head';
	import { hints } from '$lib/hints/hints.svelte';
	import { locale, t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Chips from './Chips.svelte';
	import TimerButton from './TimerButton.svelte';
	const hour = $derived(app.now.getHours());
	const hello = $derived(hour < 5 ? t('Gute Nacht') : hour < 11 ? t('Guten Morgen') : hour < 18 ? t('Guten Tag') : t('Guten Abend'));
	const first = $derived(app.view?.id === app.dash?.views[0]?.id);
	const config = $derived(app.dash?.header ?? {});
	const show = $derived(config.show ?? HEAD_SHOW);
	const wants = (key: string) => show.includes(key);
	/** Beim Bearbeiten führt ein Eintrag zu seiner Einstellung statt zum Gerät */
	const act = (find: string, fn: () => void) => () => (app.editing ? app.tune('head', find) : fn());
	const chosen = $derived(app.editing && app.panel?.kind === 'settings' && app.panel.page === 'head' && app.panel.find !== 'look.nav');
</script>

<header class={{ own: config.show, editing: app.editing, chosen }}>
	{#if app.editing}<button class="cover" aria-label={t('Kopfzeile einstellen')} title={t('Kopfzeile einstellen')} onclick={() => app.tune('head')}></button>{/if}
	<div class="grow">
		{#if config.hello !== false}
			<h1>{first ? `${hello}, ${app.dash?.greeting || ha.userName.split(' ')[0] || t('willkommen')}` : app.view?.name}</h1>
			<span class="dim">{app.now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
		{:else if !first}<h1>{app.view?.name}</h1>{/if}
	</div>
	<div class="tools">
		<Chips {config} {show} time={first} {act} />
		{#if !first}<time>{clock(app.now)}</time>{/if}
		{#if config.timer !== false}<TimerButton {act} />{/if}
		{#if wants('search')}<button class="round" aria-label={t('Suche')} title={t('Suche')} onclick={() => (app.panel = { kind: 'search' })}><Icon name="mdi:magnify" /></button>{/if}
		{#if wants('quick')}<button class="round" aria-label={t('Schnellsteuerung')} title={t('Schnellsteuerung')} onclick={() => (app.panel = { kind: 'quick' })}><Icon name="mdi:lightning-bolt-outline" /></button>{/if}
		{#if wants('assist') && assist.on}<button class="round" aria-label={assist.name} title={assist.name} onclick={() => assist.toggle()}><Icon name="mdi:creation-outline" /></button>{/if}
		{#if wants('announce') && announce.on}<button class="round" aria-label={t('Durchsage')} title={t('Durchsage')} onclick={() => (app.panel = { kind: 'announce' })}><Icon name="mdi:bullhorn-outline" /></button>{/if}
		{#if hints.count && app.dash?.hints?.bell !== false}<button class={['round bell', { calm: !hints.list.some((h) => h.level !== 'info') && !ha.notices.length }]} aria-label={t('{n} Meldungen', { n: hints.count })} title={t('Meldungen')} onclick={() => (app.panel = { kind: 'notices' })}><Icon name="mdi:bell-outline" /><i>{hints.count}</i></button>{/if}
		{#if config.theme !== false}<button class="round" aria-label={theme.light ? t('Dunkel') : t('Hell')} title={theme.light ? t('Dunkel') : t('Hell')} onclick={() => theme.set(theme.light ? 'dark' : 'light')}><Icon name={theme.light ? 'mdi:weather-night' : 'mdi:white-balance-sunny'} /></button>{/if}
		{#if ha.userName && !ha.isAdmin && app.list.length > 1}<button class="round" aria-label={t('Dashboard wählen')} title={t('Dashboard wählen')} onclick={() => (app.panel = { kind: 'dashboards' })}><Icon name="mdi:view-dashboard-outline" /></button>{/if}
		{#if guard.works && guard.config.lockButton && !app.editing}<button class="round" aria-label={t('Bildschirm sperren')} title={t('Bildschirm sperren')} onclick={() => guard.lock()}><Icon name="mdi:lock-outline" /></button>{/if}
		{#if ha.isAdmin && !app.editing}<button class="round" aria-label={t('Bearbeiten')} title={t('Bearbeiten')} onclick={() => guard.edit()}><Icon name="mdi:pencil-outline" /></button>{/if}
	</div>
</header>

<style>
	header {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: clamp(14px, calc(var(--vw, 1vw) * 1.4), 22px);
	}
	.grow {
		flex-basis: 220px;
	}
	/* Beim Bearbeiten liegt die Fläche unter den Knöpfen und um den Text herum */
	.editing {
		position: relative;
	}
	.cover {
		position: absolute;
		inset: -8px -10px;
		border-radius: 20px;
		border: 2px dashed #8886;
	}
	.cover:hover {
		border-color: var(--accent);
	}
	.chosen .cover {
		border: 2px solid var(--accent);
	}
	.editing > :is(.grow, .tools) {
		position: relative;
		pointer-events: none;
	}
	.editing .tools :global(button) {
		pointer-events: auto;
	}
	.tools {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 9px;
	}
	time {
		font-size: 22px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		padding: 0 6px;
	}
	.bell {
		position: relative;
	}
	i {
		position: absolute;
		top: -3px;
		right: -3px;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		border-radius: 9px;
		display: grid;
		place-items: center;
		background: #d63c36;
		color: #fff;
		font: 700 11px/1 var(--font);
	}
	.calm i {
		background: var(--accent);
		color: var(--on-accent);
	}
	@media (max-width: 820px) {
		/* Wer selbst ausgesucht hat, bekommt es auch am Handy zu sehen */
		header:not(.own) :global(.info) {
			display: none;
		}
		.own .tools {
			justify-content: flex-start;
		}
	}
</style>
