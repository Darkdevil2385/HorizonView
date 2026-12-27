<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { cssText, designVars, FONTS, wallOf } from '$lib/design';
	import { t } from '$lib/i18n';
	import { applyDesign, designFile, designsOf, isDesign, leavesOut, readDesign, type DesignFile, type Theme } from '$lib/layout/designs';
	import { COLORS } from '$lib/particles/types';
	import { withTemplate } from '$lib/layout/transfer';
	import { ownWorlds } from '$lib/layout/ownWorlds.svelte';
	import { theme } from '$lib/theme.svelte';
	import type { Look } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import WorldSample from './WorldSample.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { allCards } from '$lib/layout/tree';

	/** Ganzes Design mit einem Tipp, als Datei sichern und laden */
	let all = $state(false);
	let read = $state.raw<DesignFile>();
	let error = $state('');
	const look = $derived(app.dash!.look);
	const templates = $derived(app.settings.templates ?? []);
	const own = $derived(app.dash!.views.flatMap(allCards).filter((c) => c.style && Object.keys(c.style).length).length);
	function use(x: Theme) {
		app.change((d) => applyDesign(d, x.look, all));
		// Eine Wahl an diesem Gerät ginge sonst vor: helle Karten auf dunklem Grund
		if (x.look.mode && theme.device) theme.set('');
	}
	function save() {
		const url = URL.createObjectURL(new Blob([designFile(app.dash!.name, $state.snapshot(look) as Look, templates)], { type: 'application/json' }));
		const a = Object.assign(document.createElement('a'), { href: url, download: `horizonview-design-${app.dash!.id}.json` });
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 5000);
	}
	async function load(file: File | undefined) {
		if (!file) return;
		error = '';
		try {
			if (file.size > 500_000) throw new Error(t('Die Datei ist kein HorizonView-Design.'));
			read = readDesign(await file.text());
		} catch (e) {
			error = (e as Error).message;
		}
	}
	async function take() {
		const next = read!;
		use(next);
		if (next.templates.length) await app.saveTemplates((list) => next.templates.reduce(withTemplate, list), t('Design übernommen'));
		else app.say(t('Design übernommen'));
		read = undefined;
	}
</script>

{#snippet sample(x: Theme, onclick: () => void, chosen = false)}
	{const light = $derived(x.look.mode ? x.look.mode === 'light' : theme.light)}
	<button type="button" class={['sample', { chosen }]} aria-pressed={chosen} style:background={wallOf(x.look.wall) ?? (light ? 'linear-gradient(120deg, #dfe8f1, #c9d8e8)' : 'linear-gradient(120deg, #16202f, #26364d)')} style:font-family={x.look.font ? FONTS[x.look.font] : undefined} {onclick}>
		<span class="mini" style="--panel: {light ? '#ffffffb3' : '#141d2bb3'}; --fg: {light ? '#172137' : '#fff'}; --rail: {light ? '#f2ecf6' : '#252b3a'}; color: var(--fg); --accent: {x.look.accent ?? '#83ead1'}; {cssText(designVars({ ...x.look.card, pad: undefined }))}"><i></i><b class="cut">{t(x.name)}</b></span>
	</button>
{/snippet}
<div class="designs">
	<b>{t('Fertige Designs')}</b>
	<small>{t('Jedes Design gibt es hell und dunkel. Es ändert Farben, Hintergrund und Schrift auf einmal, „Rückgängig“ holt das alte zurück.')}</small>
	<div class="grid">
		{#each designsOf(ownWorlds.all) as x (x.look.world ?? '')}
			{const world = $derived(ownWorlds.find(x.look.world))}
			{const chosen = $derived(isDesign(look, x))}
			<button type="button" class={['world', { chosen }]} aria-pressed={chosen} onclick={() => use(x)}>
				<span class="view">{#if world}<WorldSample {world} light={theme.light} />{:else}<i class={['plain', { light: theme.light }]}></i>{/if}{#if chosen}<span class="tick"><Icon name="mdi:check" size={15} /></span>{/if}</span>
				<span class="between"><b class="cut">{t(x.name)}</b><span class="dots">{#each world?.dots ?? COLORS as c (c)}<i style:background={c}></i>{/each}</span></span>
			</button>
		{/each}
	</div>
	{#if own}<div class="between"><span><b>{t('Auch für Karten mit eigenem Aussehen')}</b><br /><small>{t('{n} Karten haben eigene Farben, sie gehen dabei verloren.', { n: own })}</small></span><Switch on={all} label={t('Auch für Karten mit eigenem Aussehen')} onchange={(on) => (all = on)} /></div>{/if}
	{#if read}
		<div class="found">
			{@render sample(read, () => void take())}
			<span class="grow"><b>{read.name}</b><br /><small>{read.templates.length ? t('Mit {n} Vorlagen für Karten', { n: read.templates.length }) : t('Aus deiner Datei')}</small></span>
			<button type="button" class="btn primary" onclick={take}>{t('Übernehmen')}</button><button type="button" class="round s" aria-label={t('Abbrechen')} onclick={() => (read = undefined)}><Icon name="mdi:close" /></button>
		</div>
	{/if}
	<div class="flex wrap">
		<button type="button" class="btn" onclick={save}><Icon name="mdi:download" size={18} />{t('Design als Datei sichern')}</button>
		<label class="btn"><Icon name="mdi:upload" size={18} />{t('Design laden')}<input type="file" accept=".json" onchange={(e) => { void load(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label>
	</div>
	{#if leavesOut(look, templates)}<small>{t('Eigene Bilder und eigenes CSS kommen nicht mit in die Datei.')}</small>{/if}
	{#if error}<small class="bad">{error}</small>{/if}
</div>

<style>
	.designs {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
		font-size: 13px;
		margin-bottom: 18px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
		gap: 9px;
	}
	.sample {
		padding: 16px 11px 11px;
		border-radius: 16px;
		border: 1px solid var(--line);
	}
	.world {
		display: grid;
		gap: 7px;
		min-width: 0;
		text-align: left;
	}
	.view {
		position: relative;
		display: block;
		border-radius: 13px;
		border: 1px solid var(--line);
	}
	.world.chosen {
		outline: none;
		color: var(--accent);
	}
	.world.chosen .view {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.plain {
		display: block;
		height: 58px;
		border-radius: inherit;
		background:
			radial-gradient(ellipse at 2% 5%, #698cb6ba, transparent 46%),
			radial-gradient(ellipse at 79% 4%, #71353f8a, transparent 54%),
			radial-gradient(ellipse at 90% 83%, #af672963, transparent 42%),
			linear-gradient(125deg, #1c2a48, #141526 58%, #231824);
	}
	.plain.light {
		background: linear-gradient(120deg, #bdd5ec, #fce7dc 80%, #ffcbaa);
	}
	.tick {
		position: absolute;
		top: 6px;
		right: 6px;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--accent);
		color: var(--on-accent);
	}
	.dots {
		display: flex;
		flex: none;
		gap: 3px;
	}
	.dots i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
	.chosen {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.mini {
		display: grid;
		gap: 9px;
		padding: 11px;
		text-align: left;
		font-size: 12px;
		border-radius: min(var(--round, 16px), 22px);
		border: var(--rim-width, 0) solid var(--rim, transparent);
		background: var(--panel);
		box-shadow: var(--shadow);
	}
	.mini i {
		width: 34px;
		height: 7px;
		border-radius: 4px;
		background: var(--accent);
	}
	.found {
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 11px;
		border: 1px solid var(--accent);
		border-radius: 16px;
	}
	.found .sample {
		width: 118px;
	}
	.wrap {
		flex-wrap: wrap;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	label input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
</style>
