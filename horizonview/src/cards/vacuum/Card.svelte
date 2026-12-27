<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import Camera from '$lib/entity/Camera.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { cardWidth } from '$lib/layout/width';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from './Map.svelte';
	import { planOf, type Plan } from './plan';
	import Link from './Link.svelte';
	import { alertsOf, away, BUTTONS, can, cleanCall, mapOf, order, ownTime, partOf, pressStation, read, roomsFor, SETTINGS, stationOf, VALUES, wearText, wornOf, type Room } from './robot.svelte';
	import { soon } from './brands';
	import { word } from './words';
	let { config }: { config: Config } = $props();

	const id = $derived(String(config.entity ?? ''));
	const modern = $derived(config.view !== 'plain');
	const now = $derived(ha.get(id));
	/** Bei einem Aussetzer der letzte Stand */
	const e = $derived(read(id, id) ?? now);
	const gone = $derived(away(id));
	const platform = $derived(ha.registry.get(id)?.platform);
	const get = $derived((domain: string, key: string) => read(id, partOf(id, domain, key)));
	const map = $derived(config.showMap === false ? '' : mapOf(id, config.map));
	const rooms = $derived.by(() => {
		if (config.showRooms === false) return [];
		const all = roomsFor(id, read(id, mapOf(id, config.map)), e);
		return config.rooms ? (config.rooms as string[]).flatMap((r) => all.find((x) => String(x.id) === r) ?? []) : all;
	});
	const settings = $derived(
		((config.settings ?? ['cleaning_mode', 'suction_level', 'mop_pad_humidity', 'cleaning_route']) as string[]).flatMap((key) => {
			const entity = get('select', key);
			return entity && !isGone(entity) ? [{ key, id: entity.entity_id, name: SETTINGS.find((s) => s[0] === key)?.[1] ?? nameOf(entity), entity }] : [];
		})
	);
	/** Hat der Sauger für die Saugkraft keine eigene Auswahl, steht sie in ihm selbst */
	const speeds = $derived(!config.settings && !ha.get(partOf(id, 'select', 'suction_level')) ? ((e?.attributes.fan_speed_list ?? []) as string[]) : []);
	const battery = $derived(e?.attributes.battery_level ?? (Number.parseFloat(get('sensor', 'battery_level')?.state ?? '') || e?.attributes.battery));
	const cleaning = $derived(e?.state === 'cleaning');
	/** Ohne eigene Auswahl nur, während er unterwegs ist */
	const values = $derived(
		((config.values ?? (cleaning ? ['current_room', 'cleaned_area', 'cleaning_time', ...(modern ? [] : ['cleaning_progress'])] : [])) as string[]).flatMap((key) => {
			const entity = get('sensor', key);
			const name = VALUES.find((v) => v[0] === key)?.[1];
			if (entity && !isGone(entity)) return [{ id: entity.entity_id, name: name ?? nameOf(entity), text: stateText(entity) }];
			const text = platform === 'roomba' && key === 'cleaning_time' ? ownTime(e) : undefined;
			return text ? [{ id: `${id}#${key}`, name: name ?? key, text }] : [];
		})
	);
	const buttons = $derived(((config.buttons ?? []) as string[]).flatMap((key) => BUTTONS.filter((b) => b[0] === key && (key === 'locate' ? can(e, 'locate') : read(id, stationOf(id, key))))));
	const alerts = $derived(config.alerts === false ? [] : alertsOf((key) => get('sensor', key)?.state ?? (key === 'error' && e?.state === 'error' ? (e.attributes.error ?? e.attributes.last_error_message) : undefined), (key) => get('binary_sensor', key)?.state === 'on'));
	const limit = $derived(config.wear === 'always' ? 100 : config.wear === 'off' ? -1 : Number(config.wearFrom ?? 20));
	const parts = $derived(limit < 0 ? [] : wornOf(id, config.life).filter((p) => soon(p.wear, limit)));

	let picked = $state<Room['id'][]>([]);
	/** Räume aus Home Assistant kennen keine Durchgänge */
	const again = $derived(config.repeat && picked.length > 0 && picked.every((r) => typeof r === 'number'));
	let repeats = $state(1);

	const call = (name: string, data = {}) => app.call(`vacuum.${name}`, data, { entity_id: id });
	const move = (name: string, label: string) => order(id, 'move', label, () => call(name));
	function start() {
		if (!picked.length) return move('start', t('Alles saugen'));
		const [segments, times] = [[...picked], repeats];
		const names = segments.map((s) => rooms.find((r) => r.id === s)?.name ?? s).join(', ');
		return order(id, 'move', names, async () => {
			if (await app.call(...cleanCall(id, segments, times), { entity_id: id })) picked = [];
		});
	}
	const toggle = (room: Room['id']) => (picked = picked.includes(room) ? picked.filter((x) => x !== room) : [...picked, room]);
	const choice = (s: { id: string; name: string }, option: string) => order(id, s.id, `${t(s.name)}: ${word(option)}`, () => app.call('select.select_option', { option }, { entity_id: s.id }));
	const label = $derived(picked.length === 1 ? t('{name} starten', { name: rooms.find((r) => r.id === picked[0])?.name ?? '' }) : picked.length ? t('{n} Räume starten', { n: picked.length }) : e?.state === 'paused' ? t('Weiter') : t('Alles saugen'));

	const LOOK: Record<string, string> = { cleaning_mode: 'mdi:broom', suction_level: 'mdi:fan', mop_pad_humidity: 'mdi:water-outline', cleaning_route: 'mdi:routes', cleangenius: 'mdi:auto-fix', selected_map: 'mdi:floor-plan', self_clean_frequency: 'mdi:washing-machine', washing_mode: 'mdi:washing-machine', water_temperature: 'mdi:thermometer-water', drying_time: 'mdi:hair-dryer-outline', auto_empty_mode: 'mdi:delete-empty-outline', carpet_cleaning: 'mdi:rug' };
	const progress = $derived.by(() => {
		const value = Number.parseFloat(get('sensor', 'cleaning_progress')?.state ?? '');
		return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : undefined;
	});
	/** Bei Aussetzern fehlen der Kartenkamera die Räume. Dann gilt die letzte Lage weiter. */
	let last: { id: string; plan: Plan } | undefined;
	const plan = $derived.by(() => {
		const fresh = planOf(read(id, map)?.attributes);
		if (fresh) last = { id: map, plan: fresh };
		return fresh ?? (last?.id === map ? last.plan : undefined);
	});
	let width = $state(0);
	/** Hochkant liegt die Karte schon bei wenig Breite besser neben den Knöpfen */
	const beside = $derived(!!map && (config.layout === 'side' || (!config.layout && width >= (plan && plan.h > plan.w * 1.25 ? 430 : 620))));
	const press = (key: string, label: string) => order(id, key, label, () => (key === 'locate' ? call('locate') : pressStation(stationOf(id, key))));
</script>

{#snippet times()}
	<div class="seg repeat" role="group" aria-label={t('Durchgänge')}>{#each [1, 2, 3] as n (n)}<button class={{ on: repeats === n }} aria-pressed={repeats === n} onclick={() => (repeats = n)}>{n === 1 ? t('Einmal') : n === 2 ? t('Zweimal') : t('Dreimal')}</button>{/each}</div>
{/snippet}
{#snippet facts()}
	{#if values.length}<div class="values">{#each values as v (v.id)}<button onclick={() => app.details(v.id.split('#')[0])}><small>{t(v.name)}</small><b class="cut">{v.text}</b></button>{/each}</div>{/if}
{/snippet}
{#snippet choose()}
	{#if rooms.length}
		<div class="rooms">{#each rooms as r (r.id)}<button class={['chip', { on: picked.includes(r.id) }]} aria-pressed={picked.includes(r.id)} onclick={() => toggle(r.id)}>{#if r.icon}<Icon name={r.icon} size={16} />{/if}{r.name}</button>{/each}</div>
		{#if again}{@render times()}{/if}
	{/if}
{/snippet}
{#snippet worn()}
	{#if parts.length}
		<div class="parts">{#each parts as p (p.id)}<button onclick={() => app.more('vacuum', config)}><span class="between"><small>{t(p.name)}</small><b>{wearText(p.wear)}</b></span>{#if p.wear.percent !== undefined}<span class="bar"><i style:width="{p.wear.percent}%" style:background={p.wear.percent <= 10 ? 'var(--bad)' : p.wear.percent <= 20 ? 'var(--warn)' : undefined}></i></span>{/if}</button>{/each}</div>
	{/if}
{/snippet}

{#if !now}
	<div class="empty"><Icon name="mdi:robot-vacuum" />{config.entity ? t('Sauger nicht gefunden') : t('Wähle deinen Saugroboter')}</div>
{:else}
	{#if modern}
		<div class="between">
			<div class="flex">
				<span class={['face', { cleaning }]}>
					{#if battery != null}<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" /><circle class="level" cx="22" cy="22" r="20" pathLength="100" stroke-dasharray="{battery} 100" style:stroke={battery <= 15 ? 'var(--bad)' : battery <= 30 ? 'var(--warn)' : undefined} /></svg>{/if}
					<Icon name={config.icon || 'mdi:robot-vacuum'} size={22} />
				</span>
				<div><h2>{config.name || nameOf(e, id)}</h2><small>{stateText(e)}{#if battery != null}{` · ${battery} %`}{/if}{#if gone && e !== now}{` · ${t('verbindet neu …')}`}{/if}</small></div>
			</div>
			<button class="round s" aria-label={t('Reinigung einstellen')} title={t('Reinigung einstellen')} onclick={() => app.more('vacuum', config)}><Icon name="mdi:tune-variant" /></button>
		</div>
	{:else}
		<div class="between">
			<div class="flex"><span class={['round', { on: cleaning }]}><Icon name={config.icon || 'mdi:robot-vacuum'} /></span><div><h2>{config.name || nameOf(e, id)}</h2><small>{stateText(e)}{#if gone && e !== now}{` · ${t('verbindet neu …')}`}{/if}</small></div></div>
			<div class="flex">{#if battery != null}<span class="chip"><Icon name="mdi:battery" size={15} />{battery} %</span>{/if}<button class="round s" aria-label={t('Reinigung einstellen')} title={t('Reinigung einstellen')} onclick={() => app.more('vacuum', config)}><Icon name="mdi:tune-variant" /></button></div>
		</div>
	{/if}
	<Link {id} grace={Number(config.grace ?? 5)} />
	{#each alerts as a (a.key)}<button class="alert" onclick={() => app.details([partOf(id, a.flag ? 'binary_sensor' : 'sensor', a.key)].find((x) => ha.get(x)) ?? id)}><Icon name="mdi:alert-circle-outline" size={18} />{t(a.name)}{#if a.text}: {word(a.text)}{/if}</button>{/each}
	{#if modern}
		{#if cleaning && progress !== undefined}<div class="flex done"><span class="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style:width="{progress}%"></i></span><b>{Math.round(progress)} %</b></div>{/if}
		<div class={['body', { beside }]} data-look={beside ? 'side' : 'top'} {@attach cardWidth((w) => (width = w))}>
			{#if map}<div class="hero" style:--map="{Number(config.mapHeight ?? 340)}px"><Map id={map} {plan} {rooms} {picked} moving={cleaning} ontoggle={toggle} /></div>{/if}
			<div class="side">
				{@render facts()}
				<div class={{ onmap: map && plan && typeof rooms[0]?.id === 'number' }}>{@render choose()}</div>
				{#if map && plan && again}<div class="onlymap">{@render times()}</div>{/if}
				{#if settings.length}
					<div class="tiles">{#each settings as s (s.id)}
						<div class="cell"><Select class="tile" label={t(s.name)} value={s.entity.state} options={(s.entity.attributes.options ?? []).map((o: string) => [o, word(o)] as const)} onchange={(v) => choice(s, v)}>{#snippet children(text)}<Icon name={LOOK[s.key] ?? 'mdi:tune'} size={18} /><span class="cut grow"><small>{t(s.name)}</small><b class="cut">{text}</b></span>{/snippet}</Select></div>
					{/each}</div>
				{/if}
				{#if speeds.length}
					<div class="seg setting">{#each speeds as s (s)}<button class={['cut', { on: e?.attributes.fan_speed === s }]} onclick={() => order(id, 'speed', word(s), () => call('set_fan_speed', { fan_speed: s }))}>{word(s)}</button>{/each}</div>
				{/if}
				<div class="bar-of-buttons">
					{#if cleaning}<button class="btn primary go" onclick={() => move('pause', t('Pause'))}><Icon name="mdi:pause" size={20} />{t('Pause')}</button>
					{:else}<button class="btn primary go" onclick={start}><Icon name="mdi:play" size={20} /><span class="cut">{label}</span></button>{/if}
					{#if can(e, 'home')}<button class="btn only" aria-label={t('Zur Station')} title={t('Zur Station')} onclick={() => move('return_to_base', t('Zur Station'))}><Icon name="mdi:home-import-outline" size={20} /></button>{/if}
					{#each buttons as [key, name, icon] (key)}<button class="btn only extra" aria-label={t(name)} title={t(name)} onclick={() => press(key, t(name))}><Icon name={icon} size={20} /></button>{/each}
				</div>
				{@render worn()}
			</div>
		</div>
	{:else}
		{#if map}<div class="map" style:--map={config.mapHeight ? `${Number(config.mapHeight)}px` : undefined}><Camera id={map} every={cleaning ? 5 : 30} fit="contain" /></div>{/if}
		{@render facts()}
		{@render choose()}
		<div class="actions">
			{#if cleaning}<button class="btn primary" onclick={() => move('pause', t('Pause'))}><Icon name="mdi:pause" />{t('Pause')}</button>
			{:else}<button class="btn primary" onclick={start}><Icon name="mdi:play" />{label}</button>{/if}
			{#if can(e, 'home')}<button class="btn" onclick={() => move('return_to_base', t('Zur Station'))}><Icon name="mdi:home-import-outline" />{t('Zur Station')}</button>{/if}
			{#each buttons as [key, name, icon] (key)}<button class="btn extra" onclick={() => press(key, t(name))}><Icon name={icon} />{t(name)}</button>{/each}
		</div>
		{#each settings as s (s.id)}
			<div class="line setting"><span class="grow dim">{t(s.name)}</span><Select label={t(s.name)} value={s.entity.state} options={(s.entity.attributes.options ?? []).map((o: string) => [o, word(o)] as const)} onchange={(v) => choice(s, v)} /></div>
		{/each}
		{#if speeds.length}
			<div class="seg setting">{#each speeds as s (s)}<button class={['cut', { on: e?.attributes.fan_speed === s }]} onclick={() => order(id, 'speed', word(s), () => call('set_fan_speed', { fan_speed: s }))}>{word(s)}</button>{/each}</div>
		{/if}
		{@render worn()}
	{/if}
{/if}

<style>
	.alert {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		margin-top: 9px;
		padding: 8px 11px;
		border-radius: 13px;
		background: color-mix(in srgb, var(--bad) 22%, transparent);
		font-size: 13px;
		font-weight: 650;
		text-align: left;
	}
	.map {
		position: relative;
		height: var(--map, 240px);
		margin-top: 14px;
		border-radius: 18px;
		overflow: hidden;
	}
	.values,
	.parts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(94px, 1fr));
		gap: 8px 14px;
		padding-top: 14px;
	}
	.values > button,
	.parts > button {
		min-width: 0;
		text-align: left;
	}
	.values b {
		display: block;
	}
	.parts {
		grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
	}
	.parts b {
		white-space: nowrap;
	}
	.bar {
		display: block;
		height: 6px;
		margin-top: 4px;
		border-radius: 6px;
		background: var(--box);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 6px;
		background: var(--accent);
	}
	.rooms {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		padding-top: 14px;
	}
	.repeat {
		margin-top: 9px;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		padding: 14px 0 8px;
	}
	.setting :global(.select) {
		width: 58%;
	}

	/* Ansicht „Modern“ */
	.face {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		background: var(--box);
	}
	.face.cleaning {
		color: var(--accent);
		box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 45%, transparent);
	}
	.face svg {
		position: absolute;
		inset: 0;
		rotate: -90deg;
		fill: none;
		stroke: var(--line);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.face .level {
		stroke: var(--good);
		transition: stroke-dasharray 0.8s;
	}
	.done {
		flex: none;
		margin-top: 9px;
		font-size: 12px;
	}
	.progress {
		flex: 1;
		height: 5px;
		border-radius: 5px;
		background: var(--box);
		overflow: hidden;
	}
	.progress i {
		display: block;
		height: 100%;
		border-radius: 5px;
		background: var(--accent);
		transition: width 0.8s;
	}
	.body {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.beside {
		flex-direction: row;
		gap: 18px;
	}
	.hero {
		position: relative;
		flex: none;
		height: var(--map);
		margin-top: 12px;
	}
	.beside > .hero {
		flex: 1 1 0;
		height: auto;
		min-height: var(--least, var(--map));
	}
	.side {
		display: flex;
		flex-direction: column;
		justify-content: center;
		min-width: 0;
	}
	.beside > .side {
		flex: 1 1 0;
	}
	/* Die Räume stehen schon auf der Karte */
	.onmap {
		display: none;
	}
	.side .values {
		grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
		gap: 8px;
	}
	.side .values > button {
		padding: 8px 10px;
		border-radius: 15px;
		background: var(--box);
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(124px, 1fr));
		gap: 8px;
		padding-top: 14px;
	}
	.tiles + .setting {
		margin-top: 8px;
	}
	.cell {
		display: grid;
		min-width: 0;
	}
	.cell > :global(.tile) {
		padding: 8px 10px 8px 12px;
		border: 1px solid transparent;
		border-radius: 16px;
		background: var(--box);
	}
	.cell small,
	.cell b {
		display: block;
		line-height: 1.3;
	}
	.cell b {
		font-size: 13px;
	}
	.bar-of-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 14px 0 6px;
	}
	.go {
		flex: 1 1 96px;
		min-width: 0;
		min-height: 48px;
		border-radius: 18px;
		font-size: 14px;
		box-shadow: 0 6px 20px -6px color-mix(in srgb, var(--accent) 70%, transparent);
	}
	.only {
		flex: 0 0 48px;
		min-height: 48px;
		padding: 0;
		border-radius: 18px;
	}
	:global([data-fit]) .body {
		flex: 1 1 0;
	}
	:global([data-fit]) .hero {
		flex: 1 1 0;
		height: auto;
		--least: 190px;
		min-height: var(--least);
	}
	:global([data-fit~='1']) .hero {
		--least: 120px;
		margin-top: 6px;
	}
	:global([data-fit~='1']) .tiles {
		display: none;
	}
	:global([data-fit~='1']) .bar-of-buttons {
		padding: 7px 0 0;
	}
	:global([data-fit~='1']) :is(.go, .only) {
		min-height: 36px;
		border-radius: 14px;
	}
	:global([data-fit~='1']) .only {
		flex-basis: 40px;
	}
	:global([data-fit~='1']) .face {
		width: 36px;
		height: 36px;
	}
	:global([data-fit~='2']) :is(.hero, .onlymap) {
		display: none;
	}
	:global([data-fit~='2']) .onmap {
		display: block;
	}
	:global([data-fit~='4']) .bar-of-buttons {
		display: none;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .map {
		flex: 1 1 0;
		height: auto;
		min-height: var(--map, 170px);
	}
	:global([data-fit~='1']) .map {
		min-height: 96px;
		margin-top: 8px;
	}
	:global([data-fit~='1']) .rooms,
	:global([data-fit~='1']) .values {
		padding-top: 7px;
		gap: 5px;
	}
	:global([data-fit~='1']) .actions {
		padding: 8px 0 0;
	}
	:global([data-fit~='1']) .parts,
	:global([data-fit~='1']) .setting {
		display: none;
	}
	:global([data-fit~='2']) .map,
	:global([data-fit~='2']) .extra,
	:global([data-fit~='2']) .values {
		display: none;
	}
	:global([data-fit~='3']) .repeat,
	:global([data-fit~='3']) .rooms {
		display: none;
	}
	:global([data-fit~='3']) .actions {
		padding-top: 5px;
	}
	:global([data-fit~='4']) .actions {
		display: none;
	}
</style>
