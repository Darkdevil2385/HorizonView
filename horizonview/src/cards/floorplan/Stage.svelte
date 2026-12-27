<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { domainOf, iconOf, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { tintOf } from '$lib/entity/light';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { press } from '$lib/ui/press';
	import { tapAction } from '../buttons/logic';
	import { opened, readRoom } from '../house/logic';
	import { roomInfo, roomSensor } from '../room/logic';
	import { SHAPES } from './furniture';
	import Mark from './Mark.svelte';
	import Piece from './Piece.svelte';
	import { areaOf, asksValue, boundsOf, cornersOf, ends, frameOf, imageTurn, inside, leaf, middle, OPENINGS, roomAt, sizeAt, wallsOf, type Floor, type Item, type Opening, type PlanRoom, type Point } from './plan';
	import { depth, face, FLAT, HIGH, outline, path, show, TILTED, warmth, wetness, windowOf } from './view';

	/** Ein Stockwerk, passt sich dem Platz an. `floor` ist schon gedreht, `ratio` ist die Höhe zur Breite des höchsten Stockwerks. */
	let { floor, config, ratio = 0 }: { floor: Floor; config: Config; ratio?: number } = $props();
	const uid = $props.id();
	let [width, height] = $state([0, 0]);
	const tilt = $derived(config.view === 'tilt');
	const v = $derived(tilt ? TILTED : FLAT);
	const box = $derived(windowOf(v, frameOf(floor)));
	const scale = $derived(Math.min(width / box.w, height / box.h) || 0);
	/** Von Zentimetern auf dem Plan zu Bildpunkten auf der Karte */
	const at = (x: number, y: number, z = 0) => {
		const p = show(v, [x, y], z);
		return `left:${(p[0] - box.x - box.w / 2) * scale + width / 2}px;top:${(p[1] - box.y - box.h / 2) * scale + height / 2}px`;
	};
	const dot = $derived(Math.min(42, Math.max(scale > 0.24 ? 21 : 16, 56 * scale)) * ((Number(config.size) || 100) / 100));

	const tint = (e: Parameters<typeof tintOf>[0]) => {
		const c = tintOf(e);
		return c.startsWith('var') ? '#ffc766' : c;
	};
	const get = (id: string) => ha.get(id);
	const lamps = $derived(floor.things.filter((x) => x.glow !== false && domainOf(x.entity) === 'light'));
	function read(r: PlanRoom) {
		const area = ha.areas.find((a) => a.area_id === r.area);
		const now = readRoom(r as unknown as Config, ha.areas, ha.registry, get, tint);
		const wet = ha.num(r.humidity || area?.humidity_entity_id || (r.area && roomSensor('humidity', r.area, ha.registry, get)));
		const warm = ha.num(r.temperature || area?.temperature_entity_id || (r.area && roomSensor('temperature', r.area, ha.registry, get)));
		// Lampen mit eigenem Platz leuchten dort, die übrigen erhellen den ganzen Raum
		const placed = new Set(lamps.map((x) => x.entity));
		const rest = now.lights.filter((id) => !placed.has(id) && isOn(get(id)));
		return { ...now, warm, wet, rest: rest.length ? Math.max(...rest.map((id) => (get(id)!.attributes.brightness ?? 255) / 255)) : 0, restColor: rest.length ? tint(get(rest[0])) : '' };
	}
	/** Dem weicht die Beschriftung aus */
	const solid = $derived([...floor.things, ...(floor.items ?? []).filter((x) => x.kind !== 'area' && x.kind !== 'image' && SHAPES[x.shape ?? '']?.high !== 0)]);
	const rooms = $derived(floor.rooms.map((r) => ({ r, now: read(r), at: middle(r.points, solid.filter((x) => inside([x.x, x.y], r.points)).map((x) => [x.x, x.y])), size: boundsOf(r.points) })));
	const info = $derived((config.info ?? ['motion', 'open']) as string[]);
	const details = (x: (typeof rooms)[number]) => (app.panel = { kind: 'room', name: x.now.name || t('Raum'), ids: x.now.ids });
	const lights = (x: (typeof rooms)[number]) => (x.now.lights.length ? void app.call(`light.turn_${x.now.on ? 'off' : 'on'}`, {}, { entity_id: x.now.lights }) : details(x));
	const tapRoom = (x: (typeof rooms)[number]) => (x.r.action?.type ? void app.run(x.r.action) : config.tap === 'lights' ? lights(x) : config.tap === 'none' ? undefined : details(x));
	const holdRoom = (x: (typeof rooms)[number]) => (config.tap === 'lights' || x.r.action?.type ? details(x) : config.tap === 'none' ? undefined : lights(x));
	const toneOf = (now: (typeof rooms)[number]['now']) => (config.tone === 'temp' && now.warm !== undefined ? warmth(now.warm) : config.tone === 'wet' && now.wet !== undefined ? wetness(now.wet) : undefined);

	function stateOf(o: Opening) {
		const [e, c] = [ha.get(o.entity), ha.get(o.cover)];
		const lock = domainOf(o.entity) === 'lock';
		const open = domainOf(o.entity) === 'cover' ? opened(e) : lock ? 0 : isOn(e) ? 1 : 0;
		const position = c && !isGone(c) ? Number(c.attributes.current_position ?? (c.state === 'closed' ? 0 : 100)) / 100 : 1;
		return { open, shut: 1 - Math.min(1, Math.max(0, position)), warn: open > 0 || (lock && !isGone(e) && e!.state !== 'locked'), known: Boolean(e || c) };
	}
	const openings = $derived(floor.openings.map((o) => ({ o, ...stateOf(o), line: ends(o) })));
	const walls = $derived(wallsOf(floor.rooms, floor.openings));
	/** Schräg: alle aufrechten Flächen, die hinteren zuerst */
	const solids = $derived(
		!tilt
			? []
			: [
					...walls.map((w, i) => ({ key: `w${i}`, z: depth(v, w.a, w.b), wall: w, gate: undefined })),
					...openings.map((x) => ({ key: x.o.id, z: depth(v, ...x.line) + 0.1, wall: undefined, gate: x }))
				].sort((a, b) => a.z - b.z)
	);
	const say = (o: Opening) => [t(OPENINGS[o.kind].name), ...[o.entity, o.cover].filter(Boolean).map((id) => `${nameOf(ha.get(id), id)}: ${stateText(ha.get(id))}`)].join(', ');
	const tapOpening = (o: Opening) => (o.cover || o.entity) && app.details((o.cover || o.entity)!);
	const keys = (fn: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fn());
	const matrix = $derived(`matrix(${v.m.join(' ')} 0 0)`);
	/** Farbe eines Elements, wenn sein Gerät an ist */
	const onOf = (x: Item) => (x.entity && isOn(ha.get(x.entity)) ? x.onColor || (domainOf(x.entity) === 'light' ? tint(ha.get(x.entity)) : x.kind === 'area' ? '#ffb347' : 'var(--accent)') : undefined);
	const valueOf = (x: Item) => (x.entity && asksValue(x) ? stateText(ha.get(x.entity)) : '');
	const useOf = (x: Item) => (x.entity || x.action?.type ? { name: [x.name || x.text || (x.entity ? nameOf(ha.get(x.entity), x.entity) : t(SHAPES[x.shape ?? '']?.name ?? 'Element')), x.entity && stateText(ha.get(x.entity))].filter(Boolean).join(', '), tap: () => void app.run(tapAction(x as unknown as Config), x.entity) } : undefined);
	/** Schräg: Möbel stehen auf dem Boden und haben Seiten */
	function sidesOf(x: Item, high: number): string[] {
		const round = SHAPES[x.shape ?? '']?.round;
		const points: Point[] = round ? Array.from({ length: 20 }, (_, i) => [Math.cos((i / 10) * Math.PI) * (x.w / 2) * 0.94, Math.sin((i / 10) * Math.PI) * (x.h / 2) * 0.94] as Point).map(([px, py]) => [x.x + px, x.y + py]) : cornersOf(x, x);
		return points.map((p, i) => face(v, p, points[(i + 1) % points.length], 0, high));
	}
	const free = $derived(lamps.filter((l) => !roomAt(floor.rooms, [l.x, l.y])));
	const src = $derived(floor.image?.keep ? ha.url(floor.image.src) : undefined);
</script>

{#snippet ground(kind: string)}
	{#if kind === 'wood'}<pattern id="{uid}-wood" width="120" height="40" patternUnits="userSpaceOnUse" patternTransform={matrix}><rect width="120" height="40" fill="#b07a45" /><path d="M0 0H120M0 20H120M40 0V20M100 20V40" stroke="#6b4524" stroke-width="1.6" /></pattern>
	{:else if kind === 'tiles'}<pattern id="{uid}-tiles" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform={matrix}><rect width="40" height="40" fill="#a9b8c6" /><path d="M0 0H40M0 0V40" stroke="#66778a" stroke-width="2" /></pattern>
	{:else if kind === 'stone'}<pattern id="{uid}-stone" width="60" height="40" patternUnits="userSpaceOnUse" patternTransform={matrix}><rect width="60" height="40" fill="#8d8f96" /><path d="M0 0H60M0 20H60M15 0V20M45 20V40" stroke="#5d5f66" stroke-width="2.4" /></pattern>
	{:else}<pattern id="{uid}-grass" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform={matrix}><rect width="34" height="34" fill="#5f9f58" /><path d="M6 12l3-7 3 7M22 28l3-7 3 7" stroke="#3b7440" stroke-width="2" fill="none" /></pattern>{/if}
{/snippet}

<div class={['stage', { tilt }]} style:--shape={1 / Math.max(ratio, box.h / box.w)} style:--most="{Number(config.height) || 560}px" style:--wall-own={config.wallColor} bind:clientWidth={width} bind:clientHeight={height}>
	{#if scale}
		<svg viewBox="{box.x} {box.y} {box.w} {box.h}" role="group" aria-label={floor.name}>
			<defs>
				{#each new Set(floor.rooms.map((r) => r.ground).filter(Boolean)) as g (g)}{@render ground(g!)}{/each}
				{#each rooms as x (x.r.id)}<clipPath id="{uid}-{x.r.id}"><path d={outline(v, x.r.points)} /></clipPath>{/each}
				{#each lamps as l (l.id)}{const e = $derived(ha.get(l.entity))}{#if isOn(e)}<radialGradient id="{uid}-{l.id}"><stop offset="0" stop-color={l.color || tint(e)} stop-opacity={0.35 + 0.55 * ((e!.attributes.brightness ?? 255) / 255)} /><stop offset="1" stop-color={l.color || tint(e)} stop-opacity="0" /></radialGradient>{/if}{/each}
			</defs>
			{#if src && floor.image}{const i = $derived(floor.image)}<image href={src} x={i.x} y={i.y} width={i.w} height={i.w * (i.ratio ?? 1)} transform="{matrix} {imageTurn(i) ?? ''}" opacity={(i.fade ?? 100) / 100} preserveAspectRatio="none" />{/if}
			{#each rooms as x (x.r.id)}
				{const tone = $derived(toneOf(x.now))}
				{const shape = $derived(outline(v, x.r.points))}
				<g role="button" tabindex="0" aria-label={[x.now.name || t('Raum'), x.now.temperature].filter(Boolean).join(', ')} class={['room', { quiet: config.tap === 'none' && !x.r.action?.type }]} {@attach press(() => tapRoom(x), () => holdRoom(x))} onkeydown={keys(() => tapRoom(x))}>
					<path class={['floor', { clear: src }]} d={shape} style:fill={x.r.color || config.floorColor} />
					{#if x.r.ground}<path d={shape} fill="url(#{uid}-{x.r.ground})" opacity="0.5" />{/if}
					{#if tone}<path d={shape} fill={tone} opacity="0.42" />{/if}
					{#if config.glow !== false}
						{#if x.now.rest}<path class="light" d={shape} fill={x.now.restColor} opacity={0.18 + 0.42 * x.now.rest} />{/if}
						<g clip-path="url(#{uid}-{x.r.id})">
							{#each lamps as l (l.id)}{#if isOn(ha.get(l.entity)) && roomAt(floor.rooms, [l.x, l.y])?.id === x.r.id}<circle class="light" cx={l.x} cy={l.y} r={l.reach || Math.max(220, Math.min(420, Math.max(x.size.w, x.size.h) * 0.8))} transform={matrix} fill="url(#{uid}-{l.id})" />{/if}{/each}
						</g>
					{/if}
				</g>
			{/each}
			{#if config.glow !== false}{#each free as l (l.id)}{#if isOn(ha.get(l.entity))}<circle class="light" cx={l.x} cy={l.y} r={l.reach || 220} transform={matrix} fill="url(#{uid}-{l.id})" />{/if}{/each}{/if}
			{#each floor.items ?? [] as x (x.id)}
				{const high = $derived(tilt && x.kind === 'furniture' ? (SHAPES[x.shape ?? '']?.high ?? 0) : 0)}
				{const on = $derived(onOf(x))}
				{const use = $derived(useOf(x))}
				{const value = $derived(valueOf(x))}
				{const size = $derived(sizeAt(x, value))}
				{#snippet body()}
					{#if high}<g fill="color-mix(in srgb, {on ?? x.color ?? SHAPES[x.shape ?? ''].color} 62%, #10131a)" opacity={(x.fade ?? 100) / 100}>{#each sidesOf(x, high) as d, i (i)}<path {d} />{/each}</g>{/if}
					<g transform={x.kind === 'text' ? `translate(${show(v, [x.x, x.y]).join(' ')}) rotate(${x.a ?? 0})` : `translate(0 ${-v.up * high}) ${matrix} translate(${x.x} ${x.y}) rotate(${x.a ?? 0})`}>
						<Piece item={x} {on} {value} />
						{#if use}<rect class="hit" x={-size.w / 2} y={-size.h / 2} width={size.w} height={size.h} rx="6" />{/if}
					</g>
				{/snippet}
				{#if use}<g class="item" role="button" tabindex="0" aria-label={use.name} {@attach press(use.tap, x.entity ? () => app.details(x.entity!) : undefined)} onkeydown={keys(use.tap)}>{@render body()}</g>
				{:else}<g class="item still">{@render body()}</g>{/if}
			{/each}
			{#if !tilt}
				<g class="walls">
					{#each walls as w, i (i)}<path class={{ outer: w.outer }} d="M{w.a.join(' ')}L{w.b.join(' ')}" />{/each}
				</g>
			{/if}
			{#snippet hit(x: (typeof openings)[number], d: string)}{#if x.known}<path class="hit" {d} style:stroke-width={Math.max(36, 26 / scale)} role="button" tabindex="0" aria-label={say(x.o)} onclick={() => tapOpening(x.o)} onkeydown={keys(() => tapOpening(x.o))} />{/if}{/snippet}
			{#if tilt}
				{#each solids as s (s.key)}
					{#if s.wall}
						<path class={['solid', { outer: s.wall.outer }]} d={face(v, s.wall.a, s.wall.b, 0, HIGH)} />
						<path class="top" d={path([show(v, s.wall.a, HIGH), show(v, s.wall.b, HIGH)])} />
					{:else if s.gate}
						{const g = $derived(s.gate)}
						{const [a, b] = $derived(g.line)}
						{#if g.o.kind === 'window'}
							<path class="solid outer" d={face(v, a, b, 0, 30)} />
							<path class={['glass-pane', { warn: g.warn }]} d={face(v, a, b, 30, HIGH - 5)} />
							{#if g.shut > 0.02}<path class="blind" d={face(v, a, b, HIGH - 5 - (HIGH - 35) * g.shut, HIGH - 5)} />{/if}
						{:else if g.o.kind === 'gate'}
							{#if g.open < 0.98}<path class={['blind', { warn: g.warn }]} d={face(v, a, b, HIGH * g.open, HIGH - 3)} />{/if}
						{:else if g.o.kind === 'door'}
							{const [p, q] = $derived(leaf(g.o, g.open))}
							<path class={['door', { warn: g.warn }]} d={face(v, p, q, 0, HIGH - 8)} />
						{/if}
						{@render hit(g, face(v, a, b, 10, HIGH - 10))}
					{/if}
				{/each}
			{:else}
				{#each openings as x (x.o.id)}
					{const [a, b] = $derived(x.line)}
					{#if x.o.kind === 'door'}
						{const [p, q] = $derived(leaf(x.o, x.open || (x.o.entity ? 0 : 1)))}
						{const end = $derived(leaf(x.o, 1)[1])}
						{const shutAt = $derived(leaf(x.o, 0)[1])}
						<path class="swing" d="M{shutAt.join(' ')}A{x.o.len} {x.o.len} 0 0 {Boolean(x.o.flip) === Boolean(x.o.swap) ? 0 : 1} {end.join(' ')}" />
						<path class={['leaf', { warn: x.warn }]} d="M{p.join(' ')}L{q.join(' ')}" />
					{:else if x.o.kind === 'gap'}<path class="swing" d="M{a.join(' ')}L{b.join(' ')}" />
					{:else}
						<path class={['pane', x.o.kind, { warn: x.warn }]} d="M{a.join(' ')}L{b.join(' ')}" />
						{#if x.o.kind === 'window' && x.shut > 0.02}<path class="shade" d="M{a.join(' ')}L{a[0] + (b[0] - a[0]) * x.shut} {a[1] + (b[1] - a[1]) * x.shut}" />{/if}
					{/if}
					{@render hit(x, `M${a.join(' ')}L${b.join(' ')}`)}
				{/each}
			{/if}
		</svg>
		{#each rooms as x (x.r.id)}
			{const wide = $derived(x.size.w * scale)}
			{const line = $derived([config.temps === false ? '' : x.now.temperature, config.wets && x.now.wet !== undefined ? `${number(x.now.wet, 0)} %` : '', config.square ? `${number(areaOf(x.r.points))} m²` : ''].filter(Boolean))}
			{const marks = $derived(roomInfo(info, x.now.ids, x.now.lights, get))}
			{#if wide > 34 && (scale > 0.24 || !floor.things.some((k) => inside([k.x, k.y], x.r.points)))}
				<div class="caption" style="{at(...x.at)};max-width:{Math.max(44, wide - 8)}px">
					{#if config.names !== false && x.now.name}<b class="cut">{x.now.name}</b>{/if}
					{#if line.length}<span>{line.join(' · ')}</span>{/if}
					{#if marks.length}<span class="marks">{#each marks as m (m.key)}<i class={{ warn: m.warn, move: m.key === 'motion' }} title={m.text}><Icon name={m.icon} size={13} /></i>{/each}</span>{/if}
				</div>
			{/if}
		{/each}
		{#each floor.things as x (x.id)}
			{const e = $derived(ha.get(x.entity))}
			<button class="thing" style={at(x.x, x.y, tilt ? 30 : 0)} aria-label={[x.name || nameOf(e, x.entity), x.entity && stateText(e)].filter(Boolean).join(', ')} title={x.name || nameOf(e, x.entity)} {@attach press(() => void app.run(tapAction(x as Config), x.entity), x.entity ? () => app.details(x.entity!) : undefined)}>
				<Mark thing={x} {dot} tint={domainOf(x.entity) === 'light' && isOn(e) ? tint(e) : undefined} />
			</button>
		{/each}
	{/if}
</div>

<style>
	.stage {
		--wall: var(--wall-own, color-mix(in srgb, var(--fg) 80%, transparent));
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
	}
	/* Hält die Höhe frei. Über das Seitenverhältnis, weil eine gemessene Höhe beim Verkleinern hängen bleibt. */
	.stage::before {
		content: '';
		display: block;
		width: 100%;
		max-height: var(--most);
		aspect-ratio: var(--shape);
	}
	:global([data-fit]) .stage::before {
		content: none;
	}
	:global([data-fit]) .stage {
		flex: 1 1 0;
		min-height: 90px;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.room {
		cursor: pointer;
		outline: 0;
		-webkit-tap-highlight-color: transparent;
		-webkit-touch-callout: none;
		user-select: none;
	}
	.quiet {
		cursor: default;
	}
	.floor {
		fill: var(--box);
		transition: fill 0.4s;
	}
	.clear {
		fill: transparent;
	}
	.room:focus-visible .floor {
		stroke: var(--accent);
		stroke-width: 12;
	}
	@media (hover: hover) {
		.room:not(.quiet):hover .floor {
			filter: brightness(1.12);
		}
	}
	.light {
		pointer-events: none;
		transition: opacity 0.5s;
	}
	.walls path {
		fill: none;
		stroke: var(--wall);
		stroke-width: 8;
		stroke-linecap: round;
		pointer-events: none;
	}
	.walls .outer {
		stroke-width: 14;
	}
	.pane {
		stroke: #7dbdf5;
		stroke-width: 9;
		stroke-linecap: butt;
	}
	.pane.gate {
		stroke: var(--dim);
		stroke-width: 10;
		stroke-dasharray: 22 5;
	}
	.shade {
		stroke: var(--fg);
		stroke-width: 15;
		opacity: 0.85;
	}
	.leaf {
		stroke: var(--wall);
		stroke-width: 7;
		stroke-linecap: round;
	}
	.swing {
		fill: none;
		stroke: var(--wall);
		stroke-width: 2.5;
		stroke-dasharray: 7 8;
		opacity: 0.6;
	}
	.pane.warn,
	.leaf.warn {
		stroke: #ff9d3c;
	}
	.hit {
		fill: transparent;
		stroke: transparent;
		pointer-events: all;
		cursor: pointer;
		outline: 0;
	}
	.item {
		outline: 0;
		user-select: none;
		-webkit-touch-callout: none;
	}
	/* Durch bloße Zierde hindurch bleibt der Raum antippbar */
	.still {
		pointer-events: none;
	}
	.item:focus-visible .hit {
		stroke: var(--accent);
		stroke-width: 6;
	}
	.hit:focus-visible {
		stroke: color-mix(in srgb, var(--accent) 45%, transparent);
	}
	/* Schräg */
	.solid {
		fill: color-mix(in srgb, var(--wall) 26%, transparent);
		pointer-events: none;
	}
	.solid.outer {
		fill: color-mix(in srgb, var(--wall) 38%, transparent);
	}
	.top {
		fill: none;
		stroke: var(--wall);
		stroke-width: 6;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
	}
	.glass-pane {
		fill: #8fc9ff55;
		stroke: #8fc9ff;
		stroke-width: 3;
	}
	.blind {
		fill: color-mix(in srgb, var(--fg) 62%, #7a8291);
		stroke: #0003;
		stroke-width: 2;
	}
	.door {
		fill: #9a6b42cc;
		stroke: #6d4726;
		stroke-width: 2;
	}
	.glass-pane.warn,
	.blind.warn,
	.door.warn {
		stroke: #ff9d3c;
		stroke-width: 6;
	}
	.caption {
		position: absolute;
		translate: -50% -50%;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 1px;
		font-size: 11.5px;
		line-height: 1.2;
		text-align: center;
		pointer-events: none;
	}
	.caption b {
		max-width: 100%;
		font-size: 12px;
	}
	.caption span {
		white-space: nowrap;
	}
	.marks {
		display: flex;
		gap: 4px;
	}
	.marks i {
		display: flex;
		color: var(--dim);
	}
	.marks .warn {
		color: #ff9d3c;
	}
	.marks .move {
		color: var(--good);
		animation: move 1.6s ease-in-out infinite;
	}
	@keyframes move {
		50% {
			opacity: 0.35;
		}
	}
	.thing {
		position: absolute;
		translate: -50% -50%;
		display: grid;
		justify-items: center;
		gap: 1px;
		-webkit-touch-callout: none;
		user-select: none;
	}
	/* Für Finger größer, als es aussieht */
	.thing::after {
		content: '';
		position: absolute;
		inset: 50% auto auto 50%;
		translate: -50% -50%;
		width: max(100%, 34px);
		height: max(100%, 34px);
	}
	:global(.low) .move {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.move {
			animation: none;
		}
	}
</style>
