<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, iconOf, nameOf, number, stateText } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Dot from '$lib/outside/Dot.svelte';
	import Block from '$lib/outside/Block.svelte';
	import { sample } from '$lib/outside/outside.svelte';
	import type { Weather } from './data.svelte';
	import { weatherIcon, weatherName } from './forecast.svelte';
	import { KINDS, type Free, type Part } from './parts';
	import { readValues } from './values';

	/** Zeichnet die Teile an ihre Stelle. `edit`: zum Ziehen im Editor, sonst nur zum Ansehen. */
	interface Edit {
		chosen: number;
		grab: (e: PointerEvent, i: number, size: boolean) => void;
		key: (e: KeyboardEvent, i: number) => void;
	}
	let { free, data, sky, edit, demo }: { free: Omit<Free, 'on'>; data: Weather; /** liegt auf dem gemalten Himmel */ sky?: boolean; edit?: Edit; /** Vorlage: ohne echte Werte erfundene zeigen, statt schon beim Ansehen zu fragen */ demo?: boolean } = $props();
	const today = $derived(data.daily[0]);
	const out = $derived(data.out ?? (demo ? sample(app.now.getTime()) : undefined));
	const deg = (n?: number | null) => (n === undefined || n === null ? '–' : `${number(n, 0)}°`);

	function temperature(p: Part): string {
		const own = p.entity ? ha.get(p.entity) : undefined;
		const value = Number(p.entity ? (own?.attributes.current_temperature ?? own?.state) : (data.a.temperature ?? NaN));
		if (!Number.isFinite(value)) return '–';
		const unit = p.unit ? String(own?.attributes.unit_of_measurement ?? data.a.temperature_unit ?? '°C').replace('°', '') : '';
		return `${value.toLocaleString(locale(), { minimumFractionDigits: p.comma ? 1 : 0, maximumFractionDigits: p.comma ? 1 : 0 }).replace(/^-0$/, '0')}°${unit}`;
	}
	const DATES: Record<string, Intl.DateTimeFormatOptions> = {
		'': { weekday: 'long', day: 'numeric', month: 'long' }, short: { weekday: 'short', day: 'numeric', month: 'short' }, numbers: { day: '2-digit', month: '2-digit', year: 'numeric' }, weekday: { weekday: 'long' }, day: { day: 'numeric', month: 'long' }
	};
	function range(form = ''): string {
		if (!today) return '';
		const [high, low] = [deg(today.temperature), deg(today.templow)];
		return form === 'slash' ? `${high} / ${low}` : form === 'letters' ? t('H: {high} · T: {low}', { high, low }) : form === 'high' ? `↑ ${high}` : form === 'low' ? `↓ ${low}` : `↑ ${high} ↓ ${low}`;
	}
	const facts = (keys: string[]) => readValues(keys, data.a, today, data.sun?.attributes ?? {}, data.night, out);
	type Fact = ReturnType<typeof facts>[number];
	/** Mit Namen davor braucht der UV-Index keine Einheit mehr */
	const amount = (f: Fact, named: boolean) => `${typeof f.value === 'number' ? number(f.value, 0) : f.value}${named && f.key.startsWith('uv') ? '' : f.unit}`;
	const names = (p: Part) => `k-${p.kind} a-${p.align ?? 'left'} w-${p.weight || 'normal'}`;
	const dark = (date: Date) => date.getHours() < 6 || date.getHours() > 20;
</script>

{#snippet dot(f: Fact)}{#if f.level !== undefined}<Dot level={f.level} />{/if}{/snippet}
{#snippet forecast(p: Part)}
	{const hours = $derived(p.kind === 'hours')}
	{const list = $derived((hours ? data.hourly : data.daily).slice(0, Number(p.count) || (hours ? 6 : 5)))}
	{#if list.length}
		<div class={['cast', p.look === 'rows' ? 'rows' : 'cols']} style:--n={list.length}>
			{#each list as f (f.datetime)}
				{const date = $derived(new Date(f.datetime))}
				<div>
					<span class="soft">{hours ? clock(date) : date.toLocaleDateString(locale(), { weekday: p.look === 'rows' ? 'long' : 'short' })}</span>
					<img src={weatherIcon(f.condition, hours && dark(date))} alt={t(weatherName(f.condition))} />
					{#if p.risk !== false && (p.look === 'rows' || (f.precipitation_probability ?? 0) >= 20)}<small class="rain">{(f.precipitation_probability ?? 0) >= 20 ? `${f.precipitation_probability} %` : ''}</small>{/if}
					<b>{deg(f.temperature)}</b>
					{#if !hours && p.low !== false}<span class="soft low">{deg(f.templow)}</span>{/if}
				</div>
			{/each}
		</div>
	{:else if edit}{t('Keine Vorhersage')}{/if}
{/snippet}
{#snippet one(p: Part)}
	{#if p.kind === 'temp'}{temperature(p)}
	{:else if p.kind === 'icon'}<img class="art" src={weatherIcon(data.entity?.state, data.night)} alt="" />
	{:else if p.kind === 'state'}{t(weatherName(data.entity?.state))}
	{:else if p.kind === 'range'}{range(p.form) || (edit ? '↑ – ↓ –' : '')}
	{:else if p.kind === 'time'}{p.twelve ? app.now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : clock(app.now)}
	{:else if p.kind === 'date'}{app.now.toLocaleDateString(locale(), DATES[p.form ?? ''] ?? DATES[''])}
	{:else if p.kind === 'text'}{p.text || (edit ? t('Eigener Text') : '')}
	{:else if p.kind === 'value'}
		{const f = $derived(facts([p.key ?? 'feels'])[0])}
		{#if f}<span class="fact">{#if p.icons !== false}<Icon name={f.icon} size="1.2em" />{/if}{#if p.names}<span class="soft">{p.name || t(f.name)}</span>{/if}<span>{@render dot(f)}{amount(f, p.names)}</span></span>{:else if edit}–{/if}
	{:else if p.kind === 'sensor'}
		{const e = $derived(ha.get(p.entity))}
		{#if e}<span class="fact">{#if p.icons !== false}<Icon name={iconOf(e, p.entity)} size="1.2em" />{/if}{#if p.names}<span class="soft">{p.name || nameOf(e, p.entity)}</span>{/if}<span>{stateText(e)}</span></span>{:else if edit}{t('Sensor wählen')}{/if}
	{:else if p.kind === 'facts'}
		{const list = $derived(facts(p.values ?? ['humidity', 'wind', 'pressure', 'uv']))}
		{#if p.look === 'grid'}<div class="grid" style:--n={Math.min(Number(p.columns) || 4, list.length || 1)}>{#each list as f (f.key)}<span class="fact">{#if p.icons !== false}<Icon name={f.icon} size="1.7em" />{/if}<span class="pair">{#if p.names}<small class="soft">{t(f.name)}</small>{/if}<span>{@render dot(f)}{amount(f, p.names)}</span></span></span>{/each}</div>
		{:else}<div class="flow">{#each list as f (f.key)}<span class="fact">{#if p.icons !== false}<Icon name={f.icon} size="1.2em" />{/if}{#if p.names}<span class="soft">{t(f.name)}</span>{/if}<span>{@render dot(f)}{amount(f, p.names)}</span></span>{/each}</div>{/if}
		{#if edit && !list.length}–{/if}
	{:else if p.kind === 'pollen' || p.kind === 'air' || p.kind === 'warnings'}<Block kind={p.kind} data={out} only={p.only} all={p.all} days={p.days} long={p.long} explain={Boolean(edit || p.calm)} />
	{:else if p.kind === 'line'}<hr />
	{:else}{@render forecast(p)}{/if}
{/snippet}

<div class={['free', `f-${free.font}`, `s-${free.shadow || (sky ? 'soft' : 'none')}`, { sky }]} style:--w={free.w} style:--h={free.h}>
	<div class="area">
		{#each free.parts as p, i (i)}
			{const css = $derived(`left:${p.x}%;top:${p.y}%;font-size:calc(var(--u) * ${p.size});${KINDS[p.kind]?.wide ? `width:${p.w ?? 92}%;` : ''}${p.color ? `color:${p.color};--dim:${p.color};` : ''}${p.alpha && p.alpha < 100 ? `opacity:${p.alpha / 100};` : ''}`)}
			{#if edit}
				<div role="button" tabindex="0" class={['part edit', names(p), { chosen: edit.chosen === i }]} style={css} data-part={i} aria-label={t(KINDS[p.kind]?.name ?? '')} aria-pressed={edit.chosen === i} onpointerdown={(e) => edit.grab(e, i, false)} onkeydown={(e) => edit.key(e, i)}>
					{@render one(p)}
					{#if edit.chosen === i}<i role="presentation" onpointerdown={(e) => edit.grab(e, i, true)}></i>{/if}
				</div>
			{:else if KINDS[p.kind]}<div class={['part', names(p)]} style={css}>{@render one(p)}</div>{/if}
		{/each}
	</div>
</div>

<style>
	.free {
		position: relative;
		width: 100%;
		aspect-ratio: var(--w) / var(--h);
		container-type: size;
		overflow: hidden;
		border-radius: inherit;
	}
	/* Auf dem Himmel: helle Schrift, egal ob das Dashboard hell oder dunkel ist */
	.sky {
		--fg: var(--own-text, #fff);
		--dim: color-mix(in srgb, var(--fg) 92%, transparent);
		--line: #ffffff3d;
		--cold: #d3e9ff;
		color: var(--fg);
	}
	.s-soft {
		text-shadow: 0 1px 3px #0007;
	}
	.s-strong {
		text-shadow: 0 1px 2px #000a, 0 2px 8px #0009, 0 4px 16px #0006;
	}
	.s-none {
		text-shadow: none;
	}
	.f-round {
		font-family: ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Quicksand, 'Arial Rounded MT Bold', Nunito, var(--font);
	}
	.f-narrow {
		font-family: 'Roboto Condensed', 'Arial Narrow', 'Avenir Next Condensed', 'Bahnschrift SemiCondensed', 'Bahnschrift', sans-serif-condensed, var(--font);
		font-stretch: condensed;
	}
	.f-serif {
		font-family: Georgia, 'Noto Serif', 'Times New Roman', serif;
	}
	.f-mono {
		font-family: ui-monospace, Consolas, 'Roboto Mono', Menlo, monospace;
	}
	.f-hand {
		font-family: 'Segoe Print', 'Bradley Hand', 'Marker Felt', 'Comic Neue', 'Comic Sans MS', cursive;
	}
	/* Ein Schritt der Entwurfsfläche. So sieht die Karte in jeder Größe gleich aus. */
	.area {
		--u: min(100cqw / var(--w), 100cqh / var(--h));
		position: absolute;
		inset: 0;
	}
	.part {
		position: absolute;
		translate: 0 -50%;
		line-height: 1.15;
		white-space: nowrap;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.a-center {
		translate: -50% -50%;
		text-align: center;
	}
	.a-right {
		translate: -100% -50%;
		text-align: right;
	}
	.k-temp,
	.k-time {
		line-height: 1;
		letter-spacing: -0.04em;
	}
	.w-thin {
		font-weight: 200;
	}
	.w-light {
		font-weight: 300;
	}
	.w-bold {
		font-weight: 700;
	}
	.w-black {
		font-weight: 800;
	}
	.part :global(b),
	.part small {
		font-weight: inherit;
	}
	.art {
		display: block;
		width: 1em;
		height: 1em;
	}
	/* Kein Text darin, sonst käme die Zeilenhöhe dazu */
	.k-icon {
		line-height: 0;
	}
	hr {
		margin: 0;
		border: 0;
		border-top: 1em solid var(--line);
	}
	.k-line[style*='--dim'] hr {
		border-color: currentColor;
	}
	.k-line {
		line-height: 0;
	}
	.soft {
		color: var(--dim);
		text-shadow: inherit;
	}
	small {
		font-size: 0.82em;
	}
	.rain {
		color: var(--cold);
	}
	.fact {
		display: inline-flex;
		align-items: center;
		gap: 0.35em;
		min-width: 0;
	}
	.flow {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35em 1em;
	}
	.a-center .flow {
		justify-content: center;
	}
	.a-right .flow {
		justify-content: flex-end;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.6em 0.5em;
		text-align: left;
	}
	.pair {
		display: grid;
		min-width: 0;
		line-height: 1.2;
	}
	.pair > * {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.cols > div {
		display: grid;
		justify-items: center;
		align-content: start;
	}
	.cast img {
		width: 2.6em;
		height: 2.6em;
	}
	.rows {
		display: grid;
		text-align: left;
	}
	.rows > div {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 2.8em 2.4em 2.4em;
		align-items: center;
		gap: 0.3em;
	}
	.rows img {
		width: 2.1em;
		height: 2.1em;
		margin: -0.1em 0;
	}
	.rows :is(b, .low) {
		grid-column: 4;
		text-align: right;
	}
	.rows .low {
		grid-column: 5;
	}

	.edit {
		cursor: grab;
		touch-action: none;
		user-select: none;
		border-radius: 4px;
		outline: 1px dashed #8a93a8aa;
		outline-offset: 1px;
	}
	/* Dünne Linien wären mit dem Finger nicht zu treffen */
	.edit::after {
		content: '';
		position: absolute;
		inset: min(0px, (100% - 26px) / 2) 0;
	}
	.chosen {
		z-index: 1;
		outline: 2px solid var(--accent);
	}
	.edit > i {
		position: absolute;
		z-index: 2;
		right: -9px;
		bottom: -9px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid #fff;
		background: var(--accent);
		cursor: nwse-resize;
	}
	.a-right.edit > i {
		right: auto;
		left: -9px;
		cursor: nesw-resize;
	}
	/* Für Finger größer, als er aussieht */
	.edit > i::after {
		content: '';
		position: absolute;
		inset: -12px;
	}
</style>
