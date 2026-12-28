<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { starterDashboard, starterPages, starterRooms, type PageKey } from '$lib/layout/starter';
	import { ownWorlds } from '$lib/layout/ownWorlds.svelte';
	import { slug } from '$lib/layout/tree';
	import { theme } from '$lib/theme.svelte';
	import type { Look } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import WorldSample from '../editor/WorldSample.svelte';

	/** Geführt zum Dashboard: Räume, Seiten, Farben. Alles ist schon ausgewählt, „Weiter“ genügt also immer. */
	let { onback }: { onback: () => void } = $props();
	const first = !app.list.length;
	const rooms = starterRooms();
	const pages = starterPages();
	const STEPS = [t('Räume'), t('Seiten'), t('Farben'), t('Fertigstellen')];
	const MODES: [Look['mode'], string, string][] = [['auto', 'Automatisch', 'mdi:theme-light-dark'], ['light', 'Hell', 'mdi:weather-sunny'], ['dark', 'Dunkel', 'mdi:weather-night']];
	let step = $state(0);
	let picked = $state(rooms.map((r) => r.id));
	let wanted = $state<PageKey[]>(pages.map((p) => p.key));
	let mode = $state<Look['mode']>('auto');
	let world = $state('');
	let easy = $state(true);
	let name = $state(first ? t('Zuhause') : '');
	const look = $derived<Partial<Look>>({ mode, ...(world ? { world } : {}) });
	$effect(() => {
		[theme.trial, theme.trialWorld] = [mode, world];
		return () => ([theme.trial, theme.trialWorld] = ['', undefined]);
	});
	const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

	async function finish() {
		const title = name.trim();
		if (!title || app.saving) return;
		const next = starterDashboard(slug(title, app.list.map((d) => d.id)), title, { rooms: picked, pages: wanted, look });
		// Eine Wahl an diesem Gerät ginge sonst vor, und man sähe die gewählten Farben nicht
		if (first) theme.set('');
		app.open(next, true);
		if (first) await app.saveSettings({ language: app.settings.language, easy });
		app.setup = false;
		if (await app.save()) app.say(t('Fertig. Mit dem Stift oben rechts passt du alles an.'));
	}
</script>

{#snippet choice(on: boolean, icon: string, label: string, note: string, onclick: () => void)}
	<button type="button" class={['option', { on }]} aria-pressed={on} {onclick}><span class={['round s', { on }]}><Icon name={icon} /></span><span class="grow"><b class="cut">{label}</b><small class="cut">{note}</small></span><Icon name={on ? 'mdi:check-circle' : 'mdi:circle-outline'} size={20} /></button>
{/snippet}
<div class="glass setup">
	<ol aria-label={t('Schritt {n} von {all}', { n: step + 1, all: STEPS.length })}>{#each STEPS as s, i (s)}<li class={{ now: i === step, past: i < step }} aria-current={i === step ? 'step' : undefined}><i></i><small>{s}</small></li>{/each}</ol>
	{#if step === 0}
		<div><h2>{t('Welche Räume sollen auf die Startseite?')}</h2><p class="dim">{t('Jeder Raum wird eine Karte mit Licht und Temperatur.')}</p></div>
		<div class="options">
			{#each rooms as r (r.id)}{@render choice(picked.includes(r.id), r.icon, r.name, r.count === 1 ? t('1 Gerät') : t('{n} Geräte', { n: r.count }), () => (picked = flip(picked, r.id)))}
			{:else}<div class="empty"><Icon name="mdi:sofa-outline" />{t('Noch ist kein Gerät einem Bereich zugeordnet. Das geht in Home Assistant unter Einstellungen → Bereiche. Du kannst trotzdem weitermachen.')}</div>{/each}
		</div>
	{:else if step === 1}
		<div><h2>{t('Welche Seiten möchtest du?')}</h2><p class="dim">{t('HorizonView hat passende Geräte gefunden. Die Startseite ist immer dabei.')}</p></div>
		<div class="options">
			{#each pages as p (p.key)}{@render choice(wanted.includes(p.key), p.icon, p.name, p.key === 'energy' ? t('Sieh danach nach, ob die Werte stimmen') : p.count === 1 ? t('1 Gerät') : t('{n} Geräte', { n: p.count }), () => (wanted = flip(wanted, p.key)))}
			{:else}<div class="empty"><Icon name="mdi:view-dashboard-outline" />{t('Für weitere Seiten fehlen noch passende Geräte.')}</div>{/each}
		</div>
	{:else if step === 2}
		<div><h2>{t('Wie soll es aussehen?')}</h2><p class="dim">{t('Automatisch heißt: tagsüber hell, abends dunkel.')}</p></div>
		<div class="seg">{#each MODES as [id, label, icon] (id)}<button type="button" class={{ on: mode === id }} aria-pressed={mode === id} onclick={() => (mode = id)}><Icon name={icon} size={16} /> {t(label)}</button>{/each}</div>
		<div class="sample" aria-hidden="true">
			<div class="glass"><Icon name="mdi:weather-partly-cloudy" size={26} /><b>7°</b><small>{t('Draußen')}</small></div>
			<div class="glass"><Icon name="mdi:sofa-outline" size={26} /><b>21,8°</b><small>{t('Wohnzimmer')}</small></div>
			<div class="glass lit"><Icon name="mdi:lightbulb" size={26} /><b>{t('An')}</b><small>{t('Stehlampe')}</small></div>
		</div>
		<div class="colors">
			{#each [undefined, ...ownWorlds.all] as w (w?.id ?? '')}<button type="button" class={['swatch', { chosen: world === (w?.id ?? '') }]} aria-pressed={world === (w?.id ?? '')} onclick={() => (world = w?.id ?? '')}><span class="view">{#if w}<WorldSample world={w} light={theme.light} />{:else}<i class={['plain', { light: theme.light }]}></i>{/if}</span><span class="cut">{w ? t(w.name) : t('Standard')}</span></button>{/each}
		</div>
	{:else}
		<div><h2>{t('Fast fertig')}</h2><p class="dim">{t('Alles lässt sich später ändern.')}</p></div>
		<label class="stack"><b>{t('Name des Dashboards')}</b><input class="field" maxlength="60" placeholder={t('z. B. Zuhause oder Wandtablet')} bind:value={name} /></label>
		{#if first}
			<div class="stack">
				<b>{t('Wie viel möchtest du einstellen?')}</b>
				<div class="options two">
					{@render choice(easy, 'mdi:hand-wave-outline', t('Einfach'), t('Nur das Wichtigste'), () => (easy = true))}
					{@render choice(!easy, 'mdi:tune-variant', t('Alles'), t('Jede Einstellung zeigen'), () => (easy = false))}
				</div>
				<small>{t('Umschalten geht jederzeit beim Bearbeiten.')}</small>
			</div>
		{/if}
		<p class="sum"><Icon name="mdi:check-circle-outline" size={18} />{t('{rooms} Räume, {pages} Seiten', { rooms: picked.length, pages: wanted.length + 1 })}</p>
	{/if}
	<div class="between">
		<button type="button" class="btn" onclick={() => (step ? step-- : onback())}><Icon name="mdi:arrow-left" size={18} />{step ? t('Zurück') : t('Abbrechen')}</button>
		{#if step < STEPS.length - 1}<button type="button" class="btn primary" onclick={() => step++}>{t('Weiter')}<Icon name="mdi:arrow-right" size={18} /></button>
		{:else}<button type="button" class="btn primary" disabled={!name.trim() || app.saving} onclick={finish}><Icon name="mdi:check" size={18} />{t('Dashboard erstellen')}</button>{/if}
	</div>
</div>

<style>
	.setup {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
		width: min(100%, 640px);
		padding: clamp(18px, 3vw, 28px);
		text-align: left;
	}
	ol {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	li i {
		height: 5px;
		border-radius: 3px;
		background: var(--box);
	}
	li.now i,
	li.past i {
		background: var(--accent);
	}
	li:not(.now) small {
		opacity: 0.75;
	}
	li.now small {
		color: var(--fg);
		font-weight: 700;
	}
	.options {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
		gap: 8px;
		max-height: min(46vh, 420px);
		overflow-y: auto;
	}
	.options .empty {
		grid-column: 1 / -1;
	}
	.option {
		display: flex;
		align-items: center;
		gap: 11px;
		min-width: 0;
		padding: 10px 12px;
		border-radius: 16px;
		border: 1px solid var(--line);
		background: var(--box);
		text-align: left;
	}
	.option.on {
		border-color: var(--accent);
	}
	.option .grow > * {
		display: block;
	}
	.seg button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	.sample {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}
	.sample > div {
		display: grid;
		gap: 3px;
		padding: 14px;
	}
	.colors {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
		gap: 9px;
	}
	.swatch {
		display: grid;
		gap: 9px;
		padding: 11px;
		text-align: left;
		font-size: 12px;
		font-weight: 650;
		color: var(--fg);
		border-radius: 16px;
		border: 1px solid var(--line);
		background: var(--panel);
	}
	.view {
		display: block;
		border-radius: 10px;
	}
	.plain {
		display: block;
		height: 58px;
		border-radius: inherit;
		background: radial-gradient(ellipse at 2% 5%, #698cb6ba, transparent 46%), radial-gradient(ellipse at 79% 4%, #71353f8a, transparent 54%), linear-gradient(125deg, #1c2a48, #141526 58%, #231824);
	}
	.plain.light {
		background: linear-gradient(120deg, #bdd5ec, #fce7dc 80%, #ffcbaa);
	}
	.swatch.chosen {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.sum {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 650;
	}
</style>
