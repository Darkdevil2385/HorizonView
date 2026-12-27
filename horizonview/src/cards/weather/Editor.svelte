<script lang="ts">
	import { getContext } from 'svelte';
	import { t } from '$lib/i18n';
	import type { Card, Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Fields from '../../editor/Fields.svelte';
	import { Weather } from './data.svelte';
	import FreeView from './Free.svelte';
	import { anchorAt, applyLook, applyMine, applyStandard, freeFields, isFree, KINDS, largest, LOOKS, lookOf, partFields, place, resize, smallest, snap, widen, type Kind, type Part } from './parts';
	import Sky from './Sky.svelte';

	/** Vorlage wählen, dann jedes Teil auf dem Bild der Karte ziehen, vergrößern und einstellen */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const data = new Weather(() => config, () => isFree(config));
	const free = $derived(isFree(config));
	const look = $derived(lookOf(config));
	const parts = $derived((config.free?.parts ?? []) as Part[]);
	const dim = $derived(config.dim === undefined ? 10 : Number(config.dim));
	let chosen = $state(-1);
	let adding = $state(false);
	let magnet = $state(true);
	const part = $derived(free ? parts[chosen] : undefined);

	/** So groß steht die Karte auf dem Dashboard. `fixed`: frei angeordnet, die Höhe kommt von dort */
	const card = getContext<(() => Card | undefined) | undefined>('card');
	let real = $state.raw<{ w: number; h: number; fixed: boolean }>();
	$effect(() => {
		const id = card?.()?.id;
		const el = id && document.querySelector<HTMLElement>(`main [data-id="${CSS.escape(id)}"]`);
		if (!el) return;
		const read = () => el.offsetWidth && (real = { w: el.offsetWidth, h: el.offsetHeight, fixed: getComputedStyle(el).position === 'absolute' });
		const size = new ResizeObserver(read);
		size.observe(el);
		return () => size.disconnect();
	});
	const ratio = $derived(real ? real.w / real.h : (config.free?.w ?? 4) / (config.free?.h ?? 3));

	let stage = $state<HTMLDivElement>();
	let held: { i: number; size: boolean; x: number; y: number; from: Part; w: number; h: number; left: number; edges: { x: number[]; y: number[] } } | undefined;
	let lines = $state.raw<{ x?: number; y?: number }>({});
	/** Lage eines Teils in Prozent der Karte, so wie es gerade zu sehen ist */
	function boxOf(i: number) {
		const all = stage!.getBoundingClientRect();
		const box = stage!.querySelector(`[data-part="${i}"]`)!.getBoundingClientRect();
		return { left: ((box.left - all.left) / all.width) * 100, top: ((box.top - all.top) / all.height) * 100, w: (box.width / all.width) * 100, h: (box.height / all.height) * 100 };
	}
	const threes = (from: number, size: number) => [from, from + size / 2, from + size];
	function grab(e: PointerEvent, i: number, size: boolean) {
		if (e.button) return;
		e.preventDefault();
		e.stopPropagation();
		chosen = i;
		if (!size) (e.currentTarget as HTMLElement).focus({ preventScroll: true });
		const box = boxOf(i);
		const others = parts.map((_, k) => k).filter((k) => k !== i).map(boxOf);
		const edges = { x: [4, 50, 96, ...others.flatMap((b) => threes(b.left, b.w))], y: [50, ...others.flatMap((b) => threes(b.top, b.h))] };
		held = { i, size, x: e.clientX, y: e.clientY, from: { ...parts[i] }, w: box.w, h: box.h, left: box.left, edges };
		stage!.setPointerCapture(e.pointerId);
	}
	function drag(e: PointerEvent) {
		if (!held) return;
		const all = stage!.getBoundingClientRect();
		const { i, from, w, h, edges } = held;
		const [dx, dy] = [((e.clientX - held.x) / all.width) * 100, ((e.clientY - held.y) / all.height) * 100];
		if (held.size) {
			// Der Halt bleibt stehen: in der Mitte wächst das Teil nach beiden Seiten
			const wide = w + dx * (from.align === 'center' ? 2 : from.align === 'right' ? -1 : 1);
			const tall = (h + dy * 2) / h;
			const own = KINDS[from.kind].wide;
			const by = own ? tall : Math.abs(wide / w - 1) > Math.abs(tall - 1) ? wide / w : tall;
			change((c) => Object.assign(c.free.parts[i], from.kind === 'line' ? {} : { size: resize(from, from.size * by) }, own ? { w: widen(wide) } : {}), `size-${i}`);
			return;
		}
		// Ein Antippen soll nichts verrücken
		if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 3 && !lines.x && !lines.y) return;
		const top = from.y - h / 2;
		const sx = magnet ? snap(threes(held.left + dx, w), edges.x, 500 / all.width) : undefined;
		const sy = magnet ? snap(threes(top + dy, h), edges.y, 500 / all.height) : undefined;
		lines = { x: sx?.line, y: sy?.line };
		change((c) => Object.assign(c.free.parts[i], place(from.x + dx + (sx?.by ?? 0), from.y + dy + (sy?.by ?? 0))), `move-${i}`);
	}
	const drop = () => ((held = undefined), (lines = {}));
	/** Pfeiltasten verschieben genau, Plus und Minus ändern die Größe */
	function key(e: KeyboardEvent, i: number) {
		const [x, y] = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key] ?? [0, 0];
		const grow = e.key === '+' ? 1 : e.key === '-' ? -1 : 0;
		if (e.key === 'Enter' || e.key === ' ') chosen = i;
		else if (e.key === 'Delete' || e.key === 'Backspace') remove(i);
		else if (x || y) change((c) => Object.assign(c.free.parts[i], place(parts[i].x + x, parts[i].y + y)), `move-${i}`);
		else if (grow) change((c) => (c.free.parts[i].size = resize(parts[i], parts[i].size + grow)), `size-${i}`);
		else return;
		e.preventDefault();
		e.stopPropagation();
	}
	function remove(i: number) {
		change((c) => c.free.parts.splice(i, 1));
		chosen = -1;
	}
	function add(kind: Kind) {
		change((c) => c.free.parts.push({ kind, x: 50, y: 50, align: 'center', ...KINDS[kind].make, ...(kind === 'text' && { text: t('Zuhause') }) }));
		chosen = parts.length - 1;
		adding = false;
	}
	/** Halt wechseln, ohne dass das Teil springt */
	function align(to: 'center' | 'right' | undefined) {
		const box = boxOf(chosen);
		change((c) => {
			const p = c.free.parts[chosen];
			p.x = anchorAt(to, box.left, box.w);
			if (to) p.align = to;
			else delete p.align;
		});
	}
	const nameOf = (p: Part) => (p.kind === 'text' && p.text) || t(KINDS[p.kind]?.name ?? '');
	const pick = (fn: (c: Config) => void) => ((chosen = -1), (adding = false), change(fn));
</script>

{#snippet back(sky: boolean)}{#if sky && data.entity}<Sky condition={data.entity.state} phase={data.phase} live={false} {dim} />{/if}{/snippet}
<div class="looks">
	<button type="button" class={{ on: !free }} aria-pressed={!free} onclick={() => pick(applyStandard)}><span class="thumb plain"><Icon name="mdi:auto-fix" size={26} /></span><small>{t('Standard')}</small></button>
	{#each LOOKS as l (l.id)}
		<button type="button" class={{ on: look === l.id }} aria-pressed={look === l.id} onclick={() => pick((c) => applyLook(c, l.id))}>
			<span class="thumb"><span class="mini" style:width="{Math.min(100, (l.free.w / l.free.h / 1.25) * 100)}%">{@render back(Boolean(config.sky || l.sky))}<FreeView free={l.free} {data} demo sky={Boolean(config.sky || l.sky)} /></span></span><small>{t(l.name)}</small>
		</button>
	{/each}
	{#if (free && !look) || config.free?.mine}
		{const mine = $derived(free && !look ? config.free : config.free.mine)}
		<button type="button" class={{ on: free && !look }} aria-pressed={free && !look} onclick={() => !(free && !look) && pick(applyMine)}>
			<span class="thumb"><span class="mini" style:width="{Math.min(100, (mine.w / mine.h / 1.25) * 100)}%">{@render back(Boolean(config.sky))}<FreeView free={mine} {data} sky={Boolean(config.sky)} /></span></span><small>{t('Eigene')}</small>
		</button>
	{/if}
</div>

{#if free}
	<div class="desk">
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class={['stage', { glass: !config.sky }]} bind:this={stage} style:--ratio={ratio} onpointerdown={() => (chosen = -1)} onpointermove={drag} onpointerup={drop} onpointercancel={drop}>
			{@render back(Boolean(config.sky))}
			<FreeView free={config.free} {data} sky={Boolean(config.sky)} edit={{ chosen, grab, key }} />
			{#if lines.x !== undefined}<i class="v" style:left="{lines.x}%"></i>{/if}
			{#if lines.y !== undefined}<i class="h" style:top="{lines.y}%"></i>{/if}
		</div>
		{#if part}
			<div class="size"><Icon name={KINDS[part.kind].icon} size={18} /><b class="cut">{nameOf(part)}</b><Slider label={t('Größe')} min={smallest(part)} max={largest(part)} value={part.size} oninput={(size) => change((c) => (c.free.parts[chosen].size = size), `size-${chosen}`)} onset={(size) => change((c) => (c.free.parts[chosen].size = size), `size-${chosen}`)} /><small>{part.size}</small></div>
		{:else}<small>{t('Zieh ein Teil an seine Stelle. An der Ecke wird es größer.')}</small>{/if}
	</div>

	<div class="chips">
		{#each parts as p, i (i)}<button type="button" class={['chip', { on: chosen === i }]} aria-pressed={chosen === i} onclick={() => (chosen = chosen === i ? -1 : i)}><Icon name={KINDS[p.kind]?.icon} size={15} />{nameOf(p)}</button>{/each}
	</div>
	<div class="tools">
		<button type="button" class={['btn', { on: adding }]} aria-expanded={adding} onclick={() => (adding = !adding)}><Icon name="mdi:plus" size={18} />{t('Teil hinzufügen')}</button>
		<button type="button" class={['round s', { on: magnet }]} aria-pressed={magnet} aria-label={t('An Linien einrasten')} title={t('An Linien einrasten')} onclick={() => (magnet = !magnet)}><Icon name="mdi:magnet" /></button>
	</div>
	{#if adding}
		<div class="chips new">{#each Object.entries(KINDS) as [kind, k] (kind)}<button type="button" class="chip" onclick={() => add(kind as Kind)}><Icon name={k.icon} size={15} />{t(k.name)}</button>{/each}<small>{t('Pollen, Luftqualität und Warnungen kommen von Open-Meteo und dem Deutschen Wetterdienst. Dorthin geht dein Standort, auf wenige Kilometer gerundet.')}</small></div>
	{/if}

	{#if part}
		<div class="item">
			<div class="between">
				<div class="flex" role="group" aria-label={t('Ausrichtung')}>
					{#each [[undefined, 'left', 'Links'], ['center', 'center', 'Mitte'], ['right', 'right', 'Rechts']] as [to, icon, label] (icon)}<button type="button" class={['round s', { on: part.align === to }]} aria-pressed={part.align === to} aria-label={t(label!)} title={t(label!)} onclick={() => align(to as 'center' | 'right' | undefined)}><Icon name="mdi:format-align-{icon}" /></button>{/each}
				</div>
				<div class="flex">
					<button type="button" class="round s" aria-label={t('Nach vorn holen')} title={t('Nach vorn holen')} disabled={chosen === parts.length - 1} onclick={() => { change((c) => c.free.parts.push(...c.free.parts.splice(chosen, 1))); chosen = parts.length - 1; }}><Icon name="mdi:arrange-bring-to-front" /></button>
					<button type="button" class="round s" aria-label={t('Kopieren')} title={t('Kopieren')} onclick={() => { change((c) => c.free.parts.push({ ...JSON.parse(JSON.stringify(part)), ...place(part.x + 3, part.y + 5) })); chosen = parts.length - 1; }}><Icon name="mdi:content-copy" /></button>
					<button type="button" class="round s bad" aria-label={t('Entfernen')} title={t('Entfernen')} onclick={() => remove(chosen)}><Icon name="mdi:trash-can-outline" /></button>
				</div>
			</div>
			{#if KINDS[part.kind].wide}<div class="size"><b>{t('Breite')}</b><Slider label={t('Breite')} min={10} max={100} value={part.w ?? 92} oninput={(w) => change((c) => (c.free.parts[chosen].w = w), `w-${chosen}`)} onset={(w) => change((c) => (c.free.parts[chosen].w = w), `w-${chosen}`)} /><small>{Math.round(part.w ?? 92)} %</small></div>{/if}
			{#key chosen}<Fields fields={partFields} config={part} change={(fn, k) => change((c) => fn(c.free.parts[chosen]), k && `part-${chosen}-${k}`)} />{/key}
		</div>
	{/if}
	<Fields fields={real?.fixed ? freeFields.filter((f) => f.key !== 'h') : freeFields} config={config.free} change={(fn, k) => change((c) => fn(c.free), k && `free-${k}`)} />
{/if}

<style>
	.looks {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
		gap: 8px;
	}
	.looks button {
		display: grid;
		gap: 4px;
		justify-items: center;
		min-width: 0;
	}
	.looks .on small {
		color: var(--fg);
		font-weight: 700;
	}
	.thumb {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1.25;
		padding: 5px;
		border: 2px solid transparent;
		border-radius: 14px;
		background: var(--box);
	}
	.on .thumb {
		border-color: var(--accent);
	}
	.mini,
	.stage {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		border-radius: 9px;
	}
	.mini {
		display: block;
		pointer-events: none;
	}
	/* Bleibt stehen, während die Einstellungen darunter rollen */
	.desk {
		position: sticky;
		z-index: 3;
		top: -4px;
		display: grid;
		justify-items: center;
		gap: 8px;
		margin: 0 -8px;
		padding: 8px;
		border-radius: 16px;
		background: var(--sheet);
		backdrop-filter: blur(20px);
	}
	.stage {
		width: min(100%, 38dvh * var(--ratio));
		aspect-ratio: var(--ratio);
		padding: 0;
		border-radius: 16px;
		touch-action: none;
	}
	.stage > :global(.free) {
		aspect-ratio: auto;
		height: 100%;
		overflow: visible;
	}
	.stage > i {
		position: absolute;
		z-index: 4;
		background: #ff5ea8;
		pointer-events: none;
	}
	.v {
		inset: 0 auto;
		width: 1px;
	}
	.h {
		inset: auto 0;
		height: 1px;
	}
	.size {
		display: flex;
		align-items: center;
		gap: 9px;
		width: 100%;
		min-height: 24px;
	}
	.size b {
		flex: none;
		max-width: 45%;
	}
	.size small {
		min-width: 30px;
		text-align: right;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.new {
		padding: 10px;
		border-radius: 14px;
		background: var(--box);
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.tools .btn {
		flex: 1;
	}
	.item {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		padding: 12px;
		border-radius: 16px;
		background: var(--box);
	}
</style>
