<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { iconOf, isGone, isOn, nameOf, number, power, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { house } from '$lib/house.svelte';
	import { tintOf } from '$lib/entity/light';
	import { t } from '$lib/i18n';
	import { question } from '$lib/safe';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { press } from '$lib/ui/press';
	import Sky from '../weather/Sky.svelte';
	import { phaseOf } from '../weather/sky';
	import { opened, plan, readRoom, VIEW, type Floor, type Room } from './logic';

	let { config }: { config: Config } = $props();
	const uid = $props.id();
	const drawn = $derived(config.view !== 'picture');
	const src = $derived(ha.url(config.image));
	const weather = $derived(ha.get(config.weather || app.dash?.weather) ?? house.all.find((e) => e.entity_id.startsWith('weather.')));
	const phase = $derived(phaseOf(ha.get('sun.sun'), app.now, weather?.state));
	const dark = $derived(phase !== 'day');
	const tint = (e: Parameters<typeof tintOf>[0]) => {
		const c = tintOf(e);
		return c.startsWith('var') ? '#ffc766' : c;
	};
	const read = (c: Config) => readRoom(c, ha.areas, ha.registry, (id) => ha.get(id), tint);
	const list = $derived((config.rooms ?? []) as Config[]);
	const rooms = $derived(drawn ? list.map(read) : []);
	const garage = $derived(ha.get(config.garage));
	const door = $derived(ha.get(config.door));
	const car = $derived(ha.get(config.car));
	const here = $derived(Boolean(car) && ['home', 'on'].includes(car!.state));
	const charging = $derived(here && (config.plug ? ['on', 'charging', 'laden', 'lädt'].includes(ha.get(config.plug)?.state.toLowerCase() ?? '') : false));
	const solar = $derived(ha.watts(config.solar));
	const layout = $derived(plan(list.map((r) => (r.floor ?? 'down') as Floor), Boolean(config.door), Boolean(config.garage || config.car)));
	const snow = $derived(/^snowy/.test(weather?.state ?? ''));
	const wall = $derived(config.wall || '#e8e2d6');
	const roof = $derived(config.roof || '#8a4b3d');
	const shade = $derived({ day: 0, dawn: 0.32, dusk: 0.38, night: 0.6 }[phase]);
	const doorOpen = $derived(door?.entity_id.startsWith('lock.') ? ['unlocked', 'open'].includes(door.state) : isOn(door));

	function room(r: Room) {
		if (config.tap === 'light' && r.lights.length) void app.call(`homeassistant.turn_${r.on ? 'off' : 'on'}`, {}, { entity_id: r.lights });
		else details(r);
	}
	const details = (r: Room) => (app.panel = { kind: 'room', name: r.name || t('Raum'), ids: r.ids });
	/** Tore und Türen öffnen sich nie bei bloßem Antippen */
	const info = (id: string) => app.details(id);
	const say = (r: Room) => [r.name, r.lights.length ? (r.on ? t('Licht an') : t('Licht aus')) : '', r.open ? t('Fenster offen') : '', r.shut === undefined ? '' : r.shut > 0.97 ? t('Rollo zu') : '', r.temperature].filter(Boolean).join(', ');
	const keys = (run: () => void) => (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), run());
	const short = (s: string, w: number) => (s.length * 8.4 > w ? `${s.slice(0, Math.max(3, Math.floor(w / 8.4) - 1))}…` : s);
	function flipGate(id: string) {
		const ask = question(ha.get(id), id);
		if (!ask || sure(ask)) void app.toggle(id);
	}
</script>

{#snippet pane(r: Room, x: number, y: number, w: number, h: number, key: string)}
	{#if r.on}<ellipse cx={x + w / 2} cy={y + h / 2} rx={w * 0.95} ry={h * 1.05} fill="url(#{uid}-{key})" opacity={(dark ? 0.75 : 0.25) * (0.35 + 0.65 * r.level)} />{/if}
	<rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx="4" fill="#f7f4ee" />
	<rect {x} {y} width={w} height={h} fill={dark ? '#1c2740' : '#8fb7d3'} />
	{#if r.on}<rect {x} {y} width={w} height={h} fill={r.color} opacity={0.45 + 0.55 * r.level} />{:else}<path d="M{x} {y + h * 0.75}L{x + w * 0.6} {y}H{x + w * 0.85}L{x} {y + h}Z" fill="#fff" opacity="0.13" />{/if}
	<path d="M{x + w / 2} {y}V{y + h}M{x} {y + h * 0.36}H{x + w}" stroke="#f7f4ee" stroke-width="3" />
	{#if r.open}<path d="M{x} {y}L{x - 17} {y + 9}V{y + h + 9}L{x} {y + h}Z" fill="#cfe6f5" fill-opacity="0.75" stroke="#ff9d3c" stroke-width="3" />{/if}
	{#if r.shut}<rect class="shutter" {x} {y} width={w} height={h} fill="url(#{uid}-slats)" style:transform="scaleY({r.shut})" style:transform-origin="0 {y}px" />{/if}
{/snippet}

{#if drawn}
	<Sky condition={weather?.state ?? (dark ? 'clear-night' : 'sunny')} {phase} live={config.live !== false} dim={0} />
	{#if config.title}<h3 class="sky">{config.title}</h3>{/if}
	<svg viewBox="0 0 {VIEW.w} {VIEW.h}" preserveAspectRatio="xMidYMax meet" role="group" aria-label={config.title || t('Hausansicht')} style:--shade={shade}>
		<defs>
			<pattern id="{uid}-slats" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#b9bec6" /><rect y="6" width="8" height="2" fill="#8b919b" /></pattern>
			{#each rooms as r, i (i)}{#if r.on}<radialGradient id="{uid}-{i}"><stop offset="0.3" stop-color={r.color} stop-opacity="0.9" /><stop offset="1" stop-color={r.color} stop-opacity="0" /></radialGradient>{/if}{/each}
		</defs>
		<!-- Garten -->
		<path d="M-1600 {VIEW.ground - 14}H0Q200 {VIEW.ground - 40} 400 {VIEW.ground - 16}T800 {VIEW.ground - 22}H2400V470H-1600Z" fill={snow ? '#e8eef4' : '#4f7d4b'} />
		<path d="M-1600 {VIEW.ground}H2400V470H-1600Z" fill={snow ? '#f3f6fa' : '#5f9159'} />
		<g fill={snow ? '#dfe8ef' : '#3f6d45'}><circle cx={layout.x - 34} cy="372" r="30" /><circle cx={layout.x - 50} cy="396" r="25" /><circle cx={layout.x - 18} cy="398" r="24" /></g>
		<!-- Dach und Mauern -->
		<path d="M{layout.x + layout.w - 118} {layout.ridge + 4}V{layout.ridge - 32}H{layout.x + layout.w - 86}V{layout.ridge + 40}Z" fill="#9c5a4a" />
		<path d="M{layout.x - 22} {layout.top}L{layout.x + 66} {layout.ridge}H{layout.x + layout.w - 66}L{layout.x + layout.w + 22} {layout.top}Z" fill={roof} />
		{#if snow}<path d="M{layout.x + 60} {layout.ridge + 8}L{layout.x + 66} {layout.ridge - 5}H{layout.x + layout.w - 66}L{layout.x + layout.w - 60} {layout.ridge + 8}Q{layout.x + layout.w * 0.7} {layout.ridge + 20} {layout.x + layout.w / 2} {layout.ridge + 10}T{layout.x + 60} {layout.ridge + 8}Z" fill="#fff" />{/if}
		<rect x={layout.x} y={layout.top} width={layout.w} height={VIEW.ground - layout.top} fill={wall} />
		<rect x={layout.x} y={VIEW.ground - 9} width={layout.w} height="9" fill="#0002" />
		{#if config.garage}
			<path d="M{layout.x + layout.w + 22} {VIEW.ground - 124}H774V{VIEW.ground - 112}H{layout.x + layout.w + 22}Z" fill={roof} />
			<rect x={layout.x + layout.w + 28} y={VIEW.ground - 112} width="154" height="112" fill={wall} />
		{/if}
		<rect class="night" x="-1600" y="-1200" width="4000" height="1670" />
		<!-- Ab hier leuchtet es auch nachts -->
		{#if config.solar}
			{const from = $derived(layout.x + layout.w * 0.52)}
			<g role="button" tabindex="0" aria-label="{t('Solar')} {power(solar)}" onclick={() => info(config.solar)} onkeydown={keys(() => info(config.solar))}>
				{#each [0, 1, 2, 3] as n (n)}{#each [0, 1] as m (m)}<rect x={from + n * 41} y={layout.ridge + 20 + m * 33} width="38" height="30" rx="2" fill="#1c3f78" stroke="#7ea3d8" stroke-width="1.5" />{/each}{/each}
				{#if solar && solar > 20}<path class="shine" d="M{from} {layout.ridge + 83}L{from + 40} {layout.ridge + 20}H{from + 62}L{from + 22} {layout.ridge + 83}Z" fill="#fff" /><text class="badge" x={from + 82} y={layout.ridge + 58} text-anchor="middle">{power(solar)}</text>{/if}
			</g>
		{/if}
		{#each layout.cells as c (`${c.floor}${c.i}`)}
			{#if c.i < 0}
				<g role="button" tabindex="0" aria-label="{nameOf(door, config.door)}, {stateText(door)}" onclick={() => info(config.door)} onkeydown={keys(() => info(config.door))}>
					<rect x={c.x - 4} y={c.y - 4} width={c.w + 8} height={c.h + 4} rx="3" fill="#f7f4ee" />
					<rect x={c.x} y={c.y} width={c.w} height={c.h} fill={doorOpen && !door?.entity_id.startsWith('lock.') ? '#2a2f3d' : '#5c4332'} />
					{#if doorOpen && !door?.entity_id.startsWith('lock.')}<path d="M{c.x} {c.y}L{c.x + c.w * 0.45} {c.y + 7}V{c.y + c.h + 5}L{c.x} {c.y + c.h}Z" fill="#6f523e" />{/if}
					<circle cx={c.x + c.w - 9} cy={c.y + c.h * 0.55} r="5" fill={isGone(door) ? '#aab' : doorOpen ? '#ff9d3c' : '#4fd889'} />
				</g>
			{:else if rooms[c.i]}
				{const r = $derived(rooms[c.i])}
				<g role="button" tabindex="0" aria-label={say(r)} {@attach press(() => room(r), () => details(r))} onkeydown={keys(() => room(r))}>
					<rect x={c.cx - c.room / 2} y={c.y - 14} width={c.room} height={c.floor === 'roof' ? 60 : 104} fill="transparent" />
					{@render pane(r, c.x, c.y, c.w, c.h, String(c.i))}
					{#if c.floor !== 'roof' && (config.names !== false || config.temps !== false)}<text class={{ bright: phase === 'night' || phase === 'dusk' || phase === 'dawn' }} x={c.cx} y={c.y + c.h + 23} text-anchor="middle">{[config.names === false ? '' : short(r.name, c.room - (config.temps === false || !r.temperature ? 6 : 52)), config.temps === false ? '' : r.temperature].filter(Boolean).join(' ')}</text>{/if}
				</g>
			{/if}
		{/each}
		{#if config.garage}
			{const [gx, gy, gw, gh] = $derived([layout.x + layout.w + 42, VIEW.ground - 92, 126, 92])}
			<g role="button" tabindex="0" aria-label="{nameOf(garage, config.garage)}, {stateText(garage)}" {@attach press(() => info(config.garage), () => flipGate(config.garage))} onkeydown={keys(() => info(config.garage))}>
				<rect x={gx} y={gy} width={gw} height={gh} fill="#232936" />
				<rect class="shutter" x={gx} y={gy} width={gw} height={gh} fill="url(#{uid}-slats)" style:transform="scaleY({1 - opened(garage) * 0.88})" style:transform-origin="0 {gy}px" />
				{#if opened(garage) > 0}<rect x={gx} y={gy} width={gw} height={gh} fill="none" stroke="#ff9d3c" stroke-width="3" />{/if}
			</g>
		{/if}
		{#if here}
			<g role="button" tabindex="0" aria-label="{nameOf(car, config.car)}, {stateText(car)}" transform="translate({layout.x + layout.w + 44} 396)" onclick={() => info(config.car)} onkeydown={keys(() => info(config.car))}>
				{#if charging}<path class="cable" d="M-14 -30Q-30 6 6 22" />{/if}
				<path d="M4 40V26Q4 18 14 16L30 13L46 -2Q50 -6 57 -6H88Q95 -6 100 0L112 13Q132 15 134 26V40Z" fill="#3f7fd0" />
				<path d="M40 13L52 1Q54 -1 58 -1H70V13ZM76 -1H87Q91 -1 94 2L103 13H76Z" fill={dark ? '#ffe2a0' : '#cfe6f5'} />
				<g fill="#1c212c" stroke="#c9d0da" stroke-width="3"><circle cx="34" cy="40" r="11" /><circle cx="106" cy="40" r="11" /></g>
				{#if !isGone(ha.get(config.soc))}<text class="badge" x="70" y="34" text-anchor="middle">{number(Number(ha.get(config.soc)?.state), 0)} %</text>{/if}
			</g>
		{/if}
	</svg>
	{#if !list.length}<div class="empty"><Icon name="mdi:home-plus-outline" />{t('Füge Räume hinzu, dann leuchten hier ihre Fenster')}</div>{/if}
{:else}
	{#if config.title}<h3>{config.title}</h3>{/if}
	{#if src}
		<div class={['photo', { dim: dark && config.dark !== false }]}>
			<img {src} alt={config.title ?? ''} />
			{#each (config.parts ?? []) as Config[] as p, i (i)}
				{const r = $derived(read(p))}
				{const id = $derived((p.kind === 'gate' ? p.gate : p.entity) as string | undefined)}
				{const e = $derived(ha.get(id))}
				<button class={['part', p.kind ?? 'window', { on: p.kind === 'light' ? isOn(e) : r.on, open: r.open }]} style:left="{p.x ?? 40}%" style:top="{p.y ?? 40}%" style:width={p.kind === 'icon' ? undefined : `${p.w ?? 14}%`} style:height={p.kind === 'icon' ? undefined : `${p.h ?? 12}%`} style:--c={p.kind === 'light' ? tint(e) : r.color || '#ffc766'} style:--l={p.kind === 'light' ? (e?.attributes.brightness ?? 255) / 255 : r.level} aria-label={id ? `${p.name || nameOf(e, id)}, ${stateText(e)}` : say({ ...r, name: p.name || r.name })} {@attach press(() => (p.kind === 'light' && id ? void app.toggle(id) : id ? info(id) : room(r)), () => (id ? info(id) : details(r)))}>
					{#if p.kind === 'gate'}<i style:height="{100 - opened(e) * 88}%"></i>
					{:else if p.kind === 'icon'}<span class={['round s', { on: isOn(e) }]}><Icon name={iconOf(e, id)} /></span>
					{:else if r.shut && (p.kind ?? 'window') === 'window'}<i style:height="{r.shut * 100}%"></i>{/if}
				</button>
			{/each}
		</div>
	{:else}<div class="empty"><Icon name="mdi:image-outline" />{t('Wähle ein Bild')}</div>{/if}
{/if}

<style>
	h3 {
		margin-bottom: 8px;
	}
	svg {
		display: block;
		/* Der Garten reicht bis an den Rand der Karte */
		width: calc(100% + 2 * var(--pad, 16px));
		margin: 0 calc(-1 * var(--pad, 16px)) calc(-1 * var(--pad, 16px));
		/* Ist die Karte höher, steht das Haus unten und der Himmel wird größer */
		flex: 1 0 auto;
		border-radius: 0 0 var(--round) var(--round);
		overflow: hidden;
	}
	.sky {
		color: #fff;
	}
	g[role='button'] {
		cursor: pointer;
		outline: 0;
		-webkit-tap-highlight-color: transparent;
		-webkit-touch-callout: none;
		user-select: none;
	}
	g[role='button']:focus-visible {
		filter: drop-shadow(0 0 5px var(--accent));
	}
	.night {
		fill: #0a1226;
		opacity: var(--shade);
		pointer-events: none;
		transition: opacity 2s;
	}
	.shutter {
		transition: transform 1.2s ease-in-out;
	}
	text {
		font: 650 14px var(--font);
		fill: #37322a;
	}
	.bright {
		fill: #fff;
	}
	.badge {
		fill: #fff;
		font-size: 15px;
		font-weight: 750;
		paint-order: stroke;
		stroke: #0c1d3bcc;
		stroke-width: 5px;
		stroke-linejoin: round;
	}
	.shine {
		opacity: 0.16;
		animation: shine 6s ease-in-out infinite;
	}
	@keyframes shine {
		50% {
			opacity: 0.02;
			transform: translateX(96px);
		}
	}
	.cable {
		fill: none;
		stroke: #4fe39a;
		stroke-width: 4;
		stroke-dasharray: 9 7;
		animation: flow 1.1s linear infinite;
	}
	@keyframes flow {
		to {
			stroke-dashoffset: -16;
		}
	}
	:global(.low) .shine,
	:global(.low) .cable {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.shine,
		.cable,
		.shutter {
			animation: none;
			transition: none;
		}
	}
	.photo {
		position: relative;
		border-radius: 16px;
		overflow: hidden;
	}
	.photo img {
		display: block;
		width: 100%;
		transition: filter 2s;
	}
	.dim img {
		filter: brightness(0.45) saturate(0.8);
	}
	.part {
		position: absolute;
		overflow: visible;
		border-radius: 4px;
		-webkit-touch-callout: none;
		user-select: none;
	}
	.window.on {
		background: color-mix(in srgb, var(--c) calc(35% + 45% * var(--l)), transparent);
		box-shadow: 0 0 26px 6px color-mix(in srgb, var(--c) calc(60% * var(--l)), transparent);
		mix-blend-mode: hard-light;
	}
	.window.open {
		outline: 2px solid #ff9d3c;
	}
	.light {
		border-radius: 50%;
	}
	.light.on {
		background: radial-gradient(circle, var(--c), transparent 70%);
		opacity: calc(0.4 + 0.6 * var(--l));
		mix-blend-mode: screen;
	}
	.icon {
		translate: -50% -50%;
	}
	.icon .round {
		background: #1b2233cc;
		color: #fff;
	}
	.icon .on {
		background: var(--amber);
		color: #1c2330;
	}
	i {
		display: block;
		border-radius: 3px;
		background: repeating-linear-gradient(#b9bec6 0 6px, #8b919b 6px 8px);
		transition: height 1.2s ease-in-out;
	}
	:global([data-fit]) svg {
		flex: 1;
		min-height: 0;
	}
	:global([data-fit]) .photo {
		flex: 1;
		min-height: 0;
	}
</style>
