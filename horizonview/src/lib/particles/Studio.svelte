<script lang="ts">
	import { getContext } from 'svelte';
	import type { Field } from '$cards/types';
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { shrink } from '$lib/images';
	import type { Card, Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Fields from '../../editor/Fields.svelte';
	import Cutout from './Cutout.svelte';
	import { dress, LIVE_START, SITUATIONS, type Situation } from './live';
	import { liveNow } from './live.svelte';
	import { MOTIFS } from './motifs';
	import Particles from './Particles.svelte';
	import { keep } from './save';
	import type { Stage } from './stage';
	import { theme } from '$lib/theme.svelte';
	import { areaOf, AREAS, chosen, COLORS, COUNT, ENTER, HOLD, itemsOf, LEAVE, LEVEL, MODES, showOf, singleOf, THEMES, type Area, type Fx, type Item } from './types';

	/** Alles rund um die Lichtpunkte: Motive, eigene Bilder, Wege und Farben. Schreibt nach `config.fx`. */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const fx = $derived((config.fx ?? {}) as Fx);
	const show = $derived(fx.show === 'live' ? 'live' : showOf(fx));
	const single = $derived(show === 'mix' ? undefined : singleOf(fx, show === 'live' ? 'motif' : show));
	const items = $derived(show === 'mix' ? (fx.items ?? []) : []);
	const ready = $derived(itemsOf(fx).length);
	/** fehlt beim Bildschirmschoner, der wird mit den Einstellungen übertragen */
	const card = getContext<(() => Card | undefined) | undefined>('card');
	let stage = $state<Stage>();
	let open = $state(-1);
	let cutting = $state(false);
	let busy = $state(false);
	let over = $state(false);
	let problem = $state('');
	/** Eintrag, der in der Vorschau gerade läuft */
	let now = $state(0);
	/** Lage nur zum Ansehen, `''`: ohne besondere Lage */
	let trial = $state<Situation | ''>();
	const lage = $derived(show !== 'live' ? undefined : trial === undefined ? liveNow(fx) : trial || undefined);
	const LIVE: Field[] = [
		{ key: 'order', label: 'Darauf achten', hint: 'Antippen wählt aus. Trifft mehreres zu, gewinnt die kleinere Zahl.', type: 'chips', start: LIVE_START, options: Object.entries(SITUATIONS).map(([key, [name]]) => [key, name]) },
		{ key: 'tint', label: 'Farben passend zur Lage', hint: 'Aus: immer die Farben, die du unten wählst.', type: 'toggle', on: true },
		{ key: 'solar', label: 'Sensor für die Solarleistung', hint: 'Leer: aus deiner Energie-Karte', type: 'entity', domains: ['sensor'], class: 'power' },
		{ key: 'from', label: 'Sonnenstrom ab', type: 'number', min: 100, max: 20000, step: 100, start: 1500, unit: 'W' },
		{
			key: 'own', label: 'Eigenes statt des Motivs', hint: 'Zum Beispiel dein Text zu Weihnachten', type: 'list', item: 'Eigenes', create: () => ({ when: 'christmas' }),
			fields: [
				{ key: 'when', label: 'Bei', type: 'select', options: Object.entries(SITUATIONS).map(([key, [name]]) => [key, name]) },
				{ key: 'text', label: 'Text', type: 'text' },
				{ key: 'icon', label: 'Oder Symbol', type: 'icon' },
				{ key: 'image', label: 'Oder Bild', type: 'image' }
			]
		}
	];

	const SHOW: Record<Area | 'mix' | 'live', [name: string, icon: string, help: string]> = {
		motif: ['Motiv', 'mdi:creation-outline', 'Such dir eins aus.'],
		image: ['Eigenes Bild', 'mdi:image-outline', 'Nur dieses Bild ist zu sehen.'],
		text: ['Text', 'mdi:format-text', 'Nur dieser Text ist zu sehen.'],
		icon: ['Symbol', 'mdi:shape-outline', 'Nur dieses Symbol ist zu sehen.'],
		clock: ['Uhrzeit', 'mdi:clock-outline', 'Die Uhrzeit, immer aktuell. Mit „Stehen bleiben“ wechselt nur die Minute.'],
		mix: ['Im Wechsel', 'mdi:repeat', 'Diese Einträge laufen nacheinander, von oben nach unten.'],
		live: ['Nach Lage', 'mdi:home-lightning-bolt-outline', 'Regen, Musik, Sonnenstrom oder Weihnachten: Das Bild passt sich von selbst an.']
	};
	const edit = (fn: (fx: Fx) => void, key?: string) => {
		problem = '';
		change((c) => {
			c.fx ??= {};
			fn(c.fx);
			if (!Object.keys(c.fx).length) delete c.fx;
		}, key && `fx.${key}`);
	};
	const copy = <T,>(value: T) => structuredClone($state.snapshot(value)) as T;
	/** Eintrag des Bereichs ändern. Er wird damit auch der gezeigte. */
	function set(area: Area, fn: (item: Item) => void, key?: string) {
		const start = copy(singleOf(fx, area)) ?? {};
		edit((f) => {
			f.show = area;
			f.one ??= {};
			fn((f.one[area] ??= start));
		}, key && `${area}.${key}`);
	}
	const list = (fn: (items: Item[]) => void, key?: string) => edit((f) => {
		f.show = 'mix';
		f.items ??= [];
		fn(f.items);
	}, key);
	function choose(next: Area | 'mix' | 'live') {
		if (next === show) return;
		[open, cutting] = [-1, false];
		trial = undefined;
		const start = copy(chosen(fx));
		edit((f) => {
			// Was bisher nur in der Liste stand, bekommt seinen Bereich, bevor sich die Liste ändert
			for (const i of start) (f.one ??= {})[areaOf(i)] ??= structuredClone(i);
			if (next === 'mix' && (f.items?.length ?? 0) < 2) f.items = start;
			f.show = next;
		});
	}
	function add(item: Item) {
		cutting = false;
		open = item.motif ? -1 : items.length;
		list((l) => l.push(item));
	}
	/** `at`: in der Liste ersetzen. Sonst kommt es in den Bereich für das eigene Bild, im Wechsel ans Ende. */
	async function upload(files: FileList | undefined | null, at = -1) {
		const all = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
		if (!all.length) return;
		const mix = show === 'mix';
		busy = true;
		try {
			for (const file of mix && at < 0 ? all : all.slice(0, 1)) {
				const image = await keep(file.name, await shrink(file));
				const swap = (i: Item) => (delete i.cut, (i.image = image));
				if (!mix) set('image', swap);
				else if (at < 0) add({ image });
				else list((l) => swap(l[at]));
			}
			cutting = false;
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			busy = false;
		}
	}
	const nameOf = (i: Item) => (areaOf(i) === 'motif' ? t(MOTIFS[i.motif!]?.[0] ?? 'Motiv') : i.text || t(SHOW[areaOf(i)][0]));

	const IMAGE: Field[] = [
		{ key: 'photo', label: 'Am Ende das echte Foto zeigen', hint: 'Die Lichtpunkte werden zu deinem Bild.', type: 'toggle' },
		{ key: 'mode', label: 'Was die Punkte zeigen', type: 'select', options: MODES },
		{ key: 'level', label: 'Schwelle', hint: 'Höher lässt schwache Stellen weg.', type: 'number', min: 0, max: 90, step: 5, start: LEVEL, unit: '%' },
		{ key: 'count', label: 'Anzahl der Punkte', type: 'number', min: 1000, max: 15000, step: 500, start: COUNT }
	];
	const TEXT: Field[] = [{ key: 'text', label: 'Text', type: 'text', placeholder: 'z. B. Willkommen' }];
	const ICON: Field[] = [{ key: 'icon', label: 'Symbol', type: 'icon' }];
	const FX: Field[] = [
		{ key: 'enter', label: 'So entsteht das Bild', type: 'select', options: ENTER },
		{ key: 'leave', label: 'So geht es wieder', hint: 'Bei „Stehen bleiben“ verwandelt sich ein Motiv direkt ins nächste.', type: 'select', options: LEAVE },
		{ key: 'hold', label: 'Bleibt stehen', type: 'number', min: 2, max: 300, step: 1, start: HOLD, unit: 's' },
		{ key: 'size', label: 'Größe der Punkte', type: 'number', min: 50, max: 200, step: 10, start: 100, unit: '%' },
		{ key: 'real', label: 'Eigene Bilder in echten Farben', hint: 'Aus: in den Farben darunter.', type: 'toggle' },
		{ key: 'direction', label: 'Farbverlauf', type: 'select', options: [['horizontal', 'Von links nach rechts'], ['vertical', 'Von oben nach unten'], ['diagonal', 'Schräg'], ['radial', 'Von innen nach außen']] }
	];
	/** Gilt ohne eigene Auswahl */
	const usual = $derived(theme.world?.dots ?? COLORS);
	const sets = $derived<[string, string[]][]>(theme.world ? [['Wie das Design', usual], ...THEMES] : THEMES);
	const colors = $derived(usual.map((c, i) => fx.colors?.[i] ?? c));
	const paint = (next: string[], typing = false) => edit((f) => (next.join() === usual.join() ? delete f.colors : (f.colors = next)), typing ? 'colors' : undefined);
	const bar = (c: string[]) => `linear-gradient(100deg, ${c.join(', ')})`;
</script>

{#snippet drawing(id: string)}<svg viewBox="0 240 1024 470" aria-hidden="true"><path d={MOTIFS[id].slice(1).join('')} /></svg>{/snippet}
{#snippet picker(label: string, icon: string, many: boolean, at = -1)}
	<label class={['btn', { busy }]}><Icon name={icon} size={18} />{busy ? t('Lädt …') : label}<input type="file" accept="image/*" multiple={many} disabled={busy} onchange={async (e) => { const el = e.currentTarget; await upload(el.files, at); el.value = ''; }} /></label>
{/snippet}
{#snippet details(item: Item, update: (fn: (item: Item) => void, key?: string) => void, at: number)}
	{#if item.image && cutting}
		<Cutout image={item.image} cut={item.cut} onset={(cut) => update((i) => (cut ? (i.cut = cut) : delete i.cut))} onclose={() => (cutting = false)} />
	{:else}
		{#if item.image}
			<div class="two">
				<button type="button" class="btn primary" onclick={() => (cutting = true)}><Icon name="mdi:content-cut" size={18} />{item.cut ? t('Motiv ändern') : t('Motiv freistellen')}</button>
				{@render picker(t('Anderes Bild'), 'mdi:swap-horizontal', false, at)}
			</div>
			{#if !item.cut}<small>{t('Stört der Hintergrund? Stelle das Motiv frei, dann zeigen die Punkte nur noch das.')}</small>{/if}
		{/if}
		<Fields fields={item.image ? IMAGE : areaOf(item) === 'text' ? TEXT : ICON} config={item as Config} change={(fn, key) => update((i) => fn(i as Config), key)} />
	{/if}
{/snippet}

<div class="studio" role="group" ondragover={(e) => (e.preventDefault(), (over = true))} ondragleave={() => (over = false)} ondrop={(e) => (e.preventDefault(), (over = false), void upload(e.dataTransfer?.files))}>
	<div class={['preview', { over }]}>
		<Particles fx={show === 'live' ? dress(fx, fx.live, lage) : fx} bind:stage onproblem={(m) => (problem = m)} onnow={(i) => ((now = i), (problem = ''))} />
		<span class="label"><Icon name={SHOW[show][1]} size={15} />{t(SHOW[show][0])}{#if show === 'mix' && ready > 1}<b>{now + 1}/{ready}</b>{/if}</span>
		<span class="tools">
			{#if ready}<button type="button" class="round s" aria-label={t('Von vorn abspielen')} title={t('Von vorn abspielen')} onclick={() => stage?.again()}><Icon name="mdi:replay" /></button>{/if}
			{#if ready > 1}<button type="button" class="round s" aria-label={t('Nächstes Motiv')} title={t('Nächstes Motiv')} onclick={() => stage?.next()}><Icon name="mdi:skip-next" /></button>{/if}
		</span>
	</div>
	{#if problem}<small class="problem" role="alert">{problem}</small>{/if}

	<b>{t('Was soll zu sehen sein?')}</b>
	<div class="areas" role="radiogroup" aria-label={t('Was soll zu sehen sein?')}>
		{#each [...AREAS, 'mix', 'live'] as const as id (id)}<button type="button" role="radio" aria-checked={show === id} class={{ on: show === id }} onclick={() => choose(id)}><Icon name={SHOW[id][1]} size={22} /><span class="cut">{t(SHOW[id][0])}</span></button>{/each}
	</div>

	<section class="area">
		<div><b>{t(SHOW[show][0])}</b><small>{t(SHOW[show][2])}</small></div>
		{#if show === 'live'}
			<div class="tries">
				<button type="button" class={['chip', { on: trial === undefined }]} aria-pressed={trial === undefined} onclick={() => (trial = undefined)}>{t('Jetzt')}: {lage && trial === undefined ? t(SITUATIONS[lage][0]) : t('Nichts Besonderes')}</button>
				{#each Object.entries(SITUATIONS) as [id, [name]] (id)}<button type="button" class={['chip', { on: trial === id }]} aria-pressed={trial === id} onclick={() => (trial = id as Situation)}>{t(name)}</button>{/each}
			</div>
			<small>{t('Antippen zeigt es oben in der Vorschau.')}</small>
			<Fields fields={LIVE} config={(fx.live ?? {}) as Config} change={(fn, key) => edit((f) => { const live = (f.live ?? {}) as Config; fn(live); if (Object.keys(live).length) f.live = live; else delete f.live; }, key && `live.${key}`)} />
			<b>{t('Wenn nichts davon zutrifft')}</b>
			<div class="motifs">
				{#each Object.entries(MOTIFS) as [id, [name]] (id)}<button type="button" class={{ on: single?.motif === id }} aria-pressed={single?.motif === id} onclick={() => ((trial = ''), edit((f) => ((f.one ??= {}).motif = { motif: id })))}>{@render drawing(id)}<span class="cut">{t(name)}</span></button>{/each}
			</div>
		{:else if show === 'motif'}
			<div class="motifs">
				{#each Object.entries(MOTIFS) as [id, [name]] (id)}<button type="button" class={{ on: single?.motif === id }} aria-pressed={single?.motif === id} onclick={() => set('motif', (i) => (i.motif = id))}>{@render drawing(id)}<span class="cut">{t(name)}</span></button>{/each}
			</div>
		{:else if show === 'image' && !single?.image}
			{@render picker(t('Bild auswählen'), 'mdi:image-plus-outline', false)}
		{:else if show === 'mix'}
			{#each items as item, i (i)}
				<div class={['item', { open: open === i }]}>
					<div class="flex">
						<button type="button" class="flex grow" disabled={Boolean(item.motif)} aria-expanded={item.motif ? undefined : open === i} onclick={() => ((open = open === i ? -1 : i), (cutting = false))}>
							<small>{i + 1}</small>
							{#if item.image}<img src={item.cut || item.image} alt="" />{:else if areaOf(item) === 'motif' && MOTIFS[item.motif!]}<span class="mini">{@render drawing(item.motif!)}</span>{:else}<span class="mini"><Icon name={item.icon || SHOW[areaOf(item)][1]} size={20} /></span>{/if}
							<b class="cut">{nameOf(item)}</b>{#if !item.motif}<Icon name={open === i ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />{/if}
						</button>
						<button type="button" class="round s" aria-label={t('Nach oben')} disabled={!i} onclick={() => (list((l) => l.splice(i - 1, 0, l.splice(i, 1)[0])), (open = -1))}><Icon name="mdi:arrow-up" /></button>
						<button type="button" class="round s" aria-label={t('Entfernen')} onclick={() => ((open = -1), list((l) => l.splice(i, 1)))}><Icon name="mdi:close" /></button>
					</div>
					{#if open === i && !item.motif}{@render details(item, (fn, key) => list((l) => fn(l[i]), key && `${i}.${key}`), i)}{/if}
				</div>
			{/each}
			{#if items.length < 2}<small>{t('Füge mindestens zwei Einträge hinzu.')}</small>{/if}
			<b>{t('Hinzufügen')}</b>
			<div class="two">
				{@render picker(t('Eigenes Bild'), 'mdi:image-plus-outline', true)}
				<button type="button" class="btn" onclick={() => add({ text: '' })}><Icon name="mdi:format-text" size={18} />{t('Text')}</button>
				<button type="button" class="btn" onclick={() => add({ icon: 'mdi:heart' })}><Icon name="mdi:shape-plus-outline" size={18} />{t('Symbol')}</button>
				<button type="button" class="btn" onclick={() => add({ motif: 'clock' })}><Icon name="mdi:clock-outline" size={18} />{t('Uhrzeit')}</button>
			</div>
			<div class="motifs">
				{#each Object.entries(MOTIFS) as [id, [name]] (id)}<button type="button" onclick={() => add({ motif: id })}>{@render drawing(id)}<span class="cut">{t(name)}</span></button>{/each}
			</div>
		{:else if show !== 'clock'}
			{#if single?.image}<img class="big" src={single.cut || single.image} alt="" />{/if}
			{@render details(single ?? { text: '' }, (fn, key) => set(show as Area, fn, key), -1)}
		{/if}
	</section>

	<b>{t('Bewegung')}</b>
	<Fields fields={FX} config={fx as Config} change={(fn, key) => edit((f) => fn(f as Config), key)} />

	<b>{t('Farben')}</b>
	<div class="themes">{#each sets as [name, c] (name)}<button type="button" class={{ sel: c.join() === colors.join() }} aria-label={t(name)} title={t(name)} aria-pressed={c.join() === colors.join()} style:background={bar(c)} onclick={() => paint([...c])}></button>{/each}</div>
	<div class="own" style:background={bar(colors)}>
		{#each ['Farbe am Anfang', 'Farbe in der Mitte', 'Farbe am Ende'] as label, i (label)}<label title={t(label)} style:background={colors[i]}><input type="color" aria-label={t(label)} value={colors[i]} oninput={(e) => paint(colors.with(i, e.currentTarget.value), true)} /></label>{/each}
		<button type="button" class="round s" aria-label={t('Farben umkehren')} title={t('Farben umkehren')} onclick={() => paint(colors.toReversed())}><Icon name="mdi:swap-horizontal" /></button>
	</div>
	<!-- Erst bei Bedarf: Die Übertragung kennt alle Karten, und zwei davon enthalten dieses Fenster -->
	{#if card?.()}{#await import('../../editor/ToDashboards.svelte') then { default: ToDashboards }}<ToDashboards card={card()} light />{/await}{/if}
</div>

<style>
	.tries {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.tries .chip {
		min-height: 32px;
	}
	.studio {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
	}
	.studio > b {
		margin-top: 7px;
	}
	.studio > :global(.fields) {
		margin-top: 9px;
	}
	.preview {
		position: relative;
		aspect-ratio: 2.1;
		border-radius: 14px;
		overflow: hidden;
		background: radial-gradient(ellipse, #0e1929, #04070f 77%);
	}
	.over {
		outline: 3px dashed var(--accent);
	}
	.tools {
		position: absolute;
		right: 7px;
		bottom: 7px;
		display: flex;
		gap: 6px;
	}
	.tools .round {
		background: #ffffff24;
		color: #fff;
	}
	.motifs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(82px, 1fr));
		gap: 7px;
	}
	.motifs button {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		align-content: end;
		gap: 4px;
		min-height: 70px;
		padding: 8px 5px;
		border-radius: 13px;
		background: var(--box);
		font-size: 12px;
		font-weight: 600;
	}
	.areas {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 7px;
	}
	.areas button {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 4px;
		padding: 10px 4px;
		border-radius: 13px;
		background: var(--box);
		font-size: 12px;
		font-weight: 650;
	}
	.motifs .cut,
	.areas .cut {
		max-width: 100%;
	}
	.area {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 11px;
		padding: 13px;
		border-radius: 17px;
		border: 2px solid var(--accent);
	}
	.area > div:first-child {
		display: grid;
		gap: 2px;
	}
	.label {
		position: absolute;
		left: 9px;
		top: 9px;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		border-radius: 99px;
		background: #ffffff24;
		color: #fff;
		font-size: 12px;
		font-weight: 650;
	}
	.mini {
		display: grid;
		place-items: center;
		width: 46px;
		height: 32px;
	}
	.item .grow:disabled {
		opacity: 1;
	}
	.big {
		width: 100%;
		max-height: 130px;
		object-fit: contain;
		border-radius: 12px;
		background: #0a1220;
	}
	.motifs .on,
	.areas .on {
		background: var(--accent);
		color: var(--on-accent);
	}
	svg {
		width: 100%;
		height: 32px;
		fill: none;
		stroke: currentColor;
		stroke-width: 22;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.item {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 13px;
		padding: 8px;
		border-radius: 15px;
		background: var(--box);
	}
	.item.open {
		padding: 8px 11px 14px;
	}
	.item .flex {
		gap: 7px;
	}
	.item img {
		width: 46px;
		height: 32px;
		object-fit: contain;
		border-radius: 7px;
		background: #0a1220;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
		gap: 8px;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	label input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
	.busy {
		opacity: 0.6;
	}
	.themes {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 8px;
	}
	.themes button {
		height: 30px;
		border-radius: 10px;
	}
	.sel {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.own {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 7px 9px;
		border-radius: 14px;
	}
	.own label {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: 3px solid #fff;
		box-shadow: 0 1px 6px #0006;
	}
	.own .round {
		background: #0b1322b0;
		color: #fff;
	}
	.problem {
		color: var(--bad);
	}
</style>
