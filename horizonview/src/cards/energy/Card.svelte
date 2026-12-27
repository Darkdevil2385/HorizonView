<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf, number, power, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { priceNow, show, today as todayBill, watchMeters } from './bill.svelte';
	import Modern from './Modern.svelte';
	import Money from './Money.svelte';
	import { balance, colorOf, limitOf, selfShare, solarOf, speed, type FlowNode } from './logic';
	import Devices from './Devices.svelte';
	import Scene from './Scene.svelte';
	let { config }: { config: Config } = $props();

	const r = $derived(balance({ solar: solarOf(config, (id) => ha.watts(id)), battery: ha.watts(config.battery), gridIn: ha.watts(config.gridIn), gridOut: ha.watts(config.gridOut), home: ha.watts(config.home) }, config.batterySign === 'discharge'));
	watchMeters(() => config);
	const soc = $derived(ha.num(config.soc));
	const share = $derived(selfShare(r));
	/** Die Wärmepumpe hat nur ihren einen Sensor, alles andere ein eigenes Fenster */
	const open = (n: { key: string; id?: string }) => (n.key === 'heatpump' ? app.details(n.id) : app.more('energy', config, n.key));
	const LIMIT = $derived(limitOf(config));
	const nodes = $derived(
		[
			{ key: 'solar', id: config.solar, x: 50, y: 20, icon: 'mdi:solar-power-variant', color: colorOf(config, 'solar'), watts: r.solar, inward: true, label: t('Solar') },
			{ key: 'grid', id: config.gridIn || config.gridOut, x: 14, y: 70, icon: 'mdi:transmission-tower', color: colorOf(config, 'grid'), watts: r.grid, inward: (r.grid ?? 0) > 0, label: (r.grid ?? 0) < -LIMIT ? t('Einspeisung') : t('Netz') },
			{ key: 'battery', id: config.battery, x: 86, y: 70, icon: 'mdi:home-battery-outline', color: colorOf(config, 'battery'), watts: r.battery, inward: (r.battery ?? 0) < 0, label: (r.battery ?? 0) > LIMIT ? t('Lädt') : (r.battery ?? 0) < -LIMIT ? t('Entlädt') : t('Akku') }
		].filter((n) => n.watts !== undefined)
	);
	/** Für die Bilder kommen Haus, Wärmepumpe und Wallbox als eigene Punkte dazu */
	const scene = $derived<FlowNode[]>([
		...nodes,
		{ key: 'home', id: config.home, watts: r.home, inward: false, label: t('Verbrauch') },
		...(config.heatpump ? [{ key: 'heatpump', id: config.heatpump, watts: ha.watts(config.heatpump), inward: false, label: t('Wärmepumpe') }] : []),
		...(config.wallbox ? [{ key: 'wallbox', id: config.wallbox, watts: ha.watts(config.wallbox), inward: false, label: t('Wallbox') }] : [])
	]);
	const picture = $derived(config.view !== 'circles');
	const extras = $derived(([...(picture ? [] : [{ entity: config.heatpump, name: t('Wärmepumpe'), icon: 'mdi:heat-pump-outline' }, { entity: config.wallbox, name: t('Wallbox'), icon: 'mdi:ev-station' }]), ...(config.extras ?? [])] as Config[]).filter((x) => x.entity));
	const wanted = $derived((config.badges ?? ['share']) as string[]);
	/** Kleine Schilder neben der Überschrift */
	const badges = $derived.by(() => {
		const bill = wanted.some((b) => ['autarky', 'cost', 'saving', 'earning'].includes(b)) ? todayBill(config) : {};
		const price = wanted.includes('price') ? priceNow(config) : undefined;
		return wanted.flatMap((key) => {
			if (key === 'share') return share === undefined ? [] : [{ key, icon: 'mdi:leaf', text: t('{n} % eigener Strom', { n: share }) }];
			if (key === 'price') return price === undefined ? [] : [{ key, icon: 'mdi:cash-clock', text: `${number(price, 1)} ct` }];
			if (key === 'soc') return soc === undefined ? [] : [{ key, icon: 'mdi:battery-high', text: `${number(soc, 0)} %` }];
			if (key === 'autarky') return bill.autarky === undefined ? [] : [{ key, icon: 'mdi:leaf', text: t('Heute {n} % autark', { n: bill.autarky }) }];
			if (key === 'cost') return bill.cost === undefined ? [] : [{ key, icon: 'mdi:cash-minus', text: t('Heute {n}', { n: show('cost', bill.cost, config) }) }];
			if (key === 'saving') return bill.saving === undefined ? [] : [{ key, icon: 'mdi:piggy-bank-outline', text: t('{n} gespart', { n: show('saving', bill.saving, config) }) }];
			return [];
		});
	});
	const blocks = $derived((config.blocks ?? ['extras', 'today']) as string[]);
	const devices = $derived(['tiles', 'panels', 'classic'].includes(config.view as string));
	/** Was schon im Bild steht, kommt darunter nicht noch einmal */
	const inside = $derived(devices ? [config.solarToday, config.homeToday, config.gridToday] : []);
	const today = $derived(((config.today ?? []) as string[]).filter((id) => ha.get(id) && !inside.includes(id)));
</script>

<div class="between"><button onclick={() => app.more('energy', config, 'all')}><h2>{config.title || t('Energie')}</h2><small class={['mini', { early: picture }]}>{[r.solar === undefined ? '' : `${t('Solar')} ${power(r.solar)}`, `${t('Verbrauch')} ${power(r.home)}`, soc === undefined ? '' : `${t('Akku')} ${number(soc, 0)} %`].filter(Boolean).join(' · ')}</small></button><div class="flex badges">{#each badges as b (b.key)}<span class="chip"><Icon name={b.icon} size={15} />{b.text}</span>{/each}</div></div>
{#if !nodes.length && r.home === undefined}
	<div class="empty"><Icon name="mdi:lightning-bolt-outline" />{t('Wähle deine Sensoren für Solar, Netz oder Verbrauch')}</div>
{:else if picture && !devices && config.view !== 'house'}
	<Modern nodes={scene} reading={r} {config} {soc} {share} onopen={open} />
{:else if picture}
	<div class={['pic', { still: config.motion === false }]}>{#if config.view === 'house'}<Scene nodes={scene} {config} {soc} onopen={open} />{:else}<Devices nodes={scene} {config} {soc} onopen={open} />{/if}</div>
{:else}
	<div class={['flow', { still: config.motion === false }]}>
		<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			{#each nodes as n (n.key)}<line class={{ idle: Math.abs(n.watts!) < LIMIT }} x1={n.x} y1={n.y} x2="50" y2="70" stroke={n.color} />{/each}
		</svg>
		{#each nodes as n (n.key)}
			{#if Math.abs(n.watts!) >= LIMIT}
				<i class="dot" style:--c={n.color} style:--x0="{n.inward ? n.x : 50}%" style:--y0="{n.inward ? n.y : 70}%" style:--x1="{n.inward ? 50 : n.x}%" style:--y1="{n.inward ? 70 : n.y}%" style:--t="{speed(n.watts!)}s"></i>
			{/if}
			<button class="node" style:left="{n.x}%" style:top="{n.y}%" style:--c={n.color} onclick={() => open(n)}>
				<span><Icon name={n.icon} size={25} /></span><b>{power(Math.abs(n.watts!))}</b><small>{n.label}{n.key === 'battery' && soc !== undefined ? ` · ${number(soc, 0)} %` : ''}</small>
			</button>
		{/each}
		<button class="node home" style:--c={colorOf(config, 'home') || undefined} onclick={() => app.more('energy', config, 'home')}><span><Icon name="mdi:home-lightning-bolt-outline" size={30} /></span><b>{power(r.home)}</b><small>{t('Verbrauch')}</small></button>
	</div>
{/if}
{#each blocks as block (block)}
{#if block === 'money'}<div class="today"><Money {config} /></div>{/if}
{#if block === 'extras' && extras.length}
	<div class="tiles">{#each extras as x (x.entity)}<button onclick={() => app.details(x.entity)}><Icon name={x.icon || iconOf(ha.get(x.entity), x.entity)} /><span class="grow"><b class="cut">{ha.watts(x.entity) !== undefined && /W$/.test(ha.get(x.entity)?.attributes.unit_of_measurement ?? '') ? power(ha.watts(x.entity)) : stateText(ha.get(x.entity))}</b><small class="cut">{x.name || nameOf(ha.get(x.entity), x.entity)}</small></span></button>{/each}</div>
{/if}
{#if block === 'today' && today.length}
	<div class="label today">{t('Heute')}</div>
	<div class="tiles today">{#each today as id (id)}<button onclick={() => app.details(id)}><span class="grow"><b class="cut">{stateText(ha.get(id))}</b><small class="cut">{nameOf(ha.get(id), id)}</small></span></button>{/each}</div>
{/if}
{/each}

<style>
	.flow {
		position: relative;
		width: min(100%, 560px);
		margin: 4px auto 14px;
		height: 300px;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	line {
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
		opacity: 0.55;
	}
	.idle {
		stroke: var(--line);
		opacity: 1;
	}
	.dot {
		position: absolute;
		width: 9px;
		height: 9px;
		margin: -4.5px;
		border-radius: 50%;
		background: var(--c);
		box-shadow: 0 0 10px var(--c);
		left: var(--x0);
		top: var(--y0);
		animation: run var(--t) linear infinite;
	}
	.still .dot {
		animation-play-state: paused;
		opacity: 0;
	}
	@keyframes run {
		to {
			left: var(--x1);
			top: var(--y1);
		}
	}
	.node {
		position: absolute;
		transform: translate(-50%, -50%);
		display: grid;
		place-content: center;
		justify-items: center;
		width: 108px;
		height: 108px;
		border-radius: 50%;
		background: var(--rail);
		border: 2px solid var(--c);
		text-align: center;
		font-size: 13px;
	}
	.node small {
		font-size: 10.5px;
	}
	.node span {
		color: var(--c);
		display: grid;
	}
	:global(.light) .node span {
		filter: brightness(0.65);
	}
	.home {
		left: 50%;
		top: 70%;
		--c: var(--accent);
		width: 124px;
		height: 124px;
		font-size: 16px;
	}
	:global(.light) .home span {
		filter: none;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 8px;
		margin: 8px 0;
	}
	.tiles button {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 11px 13px;
		border-radius: 15px;
		background: var(--box);
		min-width: 0;
		font-size: 14px;
	}
	.badges {
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
	}
	.grow > * {
		display: block;
	}
	@container (max-width: 380px) {
		.node {
			width: 90px;
			height: 90px;
			font-size: 12px;
		}
		.home {
			width: 104px;
			height: 104px;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	/* Das Bild nimmt die Höhe, die übrig bleibt, und behält sein Seitenverhältnis */
	.pic.still :global(path) {
		animation: none;
	}
	:global([data-fit]) .pic {
		flex: 1 1 0;
		min-height: 230px;
		display: grid;
		place-items: center;
		container-type: size;
		margin: 8px 0;
	}
	:global([data-fit]) .pic > :global(*) {
		width: min(100cqw, 150cqh, 1100px);
		margin: 0;
	}
	:global([data-fit]) .flow {
		flex: none;
		margin-block: auto;
	}
	:global([data-fit~='1']) .pic {
		min-height: 170px;
		margin: 5px 0;
	}
	:global([data-fit~='1']) .flow {
		height: 236px;
	}
	:global([data-fit~='1']) .node {
		width: 84px;
		height: 84px;
		font-size: 12px;
	}
	:global([data-fit~='1']) .home {
		width: 96px;
		height: 96px;
		font-size: 14px;
	}
	:global([data-fit~='1']) .tiles {
		margin: 5px 0;
		gap: 6px;
	}
	:global([data-fit~='1']) .tiles button {
		padding: 5px 11px;
		border-radius: 12px;
	}
	:global([data-fit~='2']) .badges .chip + .chip,
	:global([data-fit~='2']) .today {
		display: none;
	}
	:global([data-fit~='2']) .pic {
		min-height: 150px;
	}
	:global([data-fit~='2']) .flow {
		height: 176px;
	}
	:global([data-fit~='2']) .node {
		width: 66px;
		height: 66px;
		font-size: 11px;
	}
	:global([data-fit~='2']) .node small {
		font-size: 9px;
	}
	:global([data-fit~='2']) .node span {
		display: none;
	}
	:global([data-fit~='2']) .home {
		width: 74px;
		height: 74px;
		font-size: 12.5px;
	}
	:global([data-fit~='3']) .tiles {
		display: none;
	}
	:global([data-fit~='3']) .pic {
		display: none;
	}
	:global([data-fit~='3']) .early {
		display: block;
	}
	:global([data-fit~='4']) .flow,
	:global([data-fit~='4']) .pic,
	:global([data-fit~='4']) .chip {
		display: none;
	}
	:global([data-fit~='4']) .mini {
		display: block;
	}
</style>
