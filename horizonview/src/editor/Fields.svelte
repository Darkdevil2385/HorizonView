<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import type { Field } from '$cards/types';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { move } from '$lib/layout/tree';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { flash } from '$lib/ui/spot';
	import { untrack } from 'svelte';
	import { ruleText } from '$lib/states';
	import ActionInput from './ActionInput.svelte';
	import Condition from './Condition.svelte';
	import EntityPicker from './EntityPicker.svelte';
	import Fields from './Fields.svelte';
	import ImageInput from './ImageInput.svelte';
	import IconPicker from './IconPicker.svelte';
	import { matching, reachable } from './reachable';
	import { isChanged, resetField } from './changed';

	/** `change` bekommt eine Funktion, die die Einstellung ändert. So landet jeder Schritt in „Rückgängig“. */
	let { fields, easy, find, base, search = false, config, parent, change }: { /** Bei vielen Feldern oben eine Suche zeigen */ search?: boolean; /** Startwerte. Mit Angabe zeigt jedes geänderte Feld einen Knopf zum Zurücksetzen. */ base?: Config; fields: Field[]; /** Dieses Feld ins Bild holen */ find?: string; /** Bei Einträgen einer Liste: was darüber steht */ parent?: Config; /** Nur diese gleich zeigen, der Rest steht unter „Weitere Einstellungen“ */ easy?: string[]; config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();

	const visible = $derived(fields.filter((f) => !f.when || f.when(config, parent)));
	const basic = $derived(visible.filter((f) => (easy ? easy.includes(f.key) : !f.advanced)));
	const extra = $derived(visible.filter((f) => !basic.includes(f)));
	const used = $derived(extra.filter((f) => config[f.key] !== undefined && config[f.key] !== '' && !(Array.isArray(config[f.key]) && !config[f.key].length)).length);
	const sought = untrack(() => (find ? reachable(fields, config, find)?.key : undefined));
	let more = $state(untrack(() => extra.some((f) => f.key === sought)));
	const spot = (f: Field) => f.key === sought && flash;
	let query = $state('');
	const hits = $derived(search && query.trim() ? matching(visible, query, t) : undefined);
	let openItem = $state<Record<string, number>>({});

	function set(key: string, value: unknown, typing = false) {
		change((c) => {
			// Zustände des alten Geräts passen nicht zum neuen
			if (key === 'entity' && value !== c.entity && fields.some((f) => f.type === 'condition')) for (const k of ['is', 'above', 'below', 'not']) delete c[k];
			if (value === '' || value === undefined) delete c[key];
			else c[key] = value;
		}, typing ? key : '');
	}
	/** Zu einem anderen Bild passt der alte Ausschnitt nicht mehr */
	function setImage(f: Field & { type: 'image' }, value: string | undefined, typing = false) {
		change((c) => {
			if (f.crop && value !== c[f.key]) delete c[f.crop];
			if (value) c[f.key] = value;
			else delete c[f.key];
		}, typing ? f.key : '');
	}
	const COLORS = ['#83ead1', '#6aa8ff', '#a58bff', '#e874b4', '#ef4754', '#f69929', '#ffcf61', '#5fdc9c', '#aeb4bf'];
	function itemName(item: Config, f: Field & { type: 'list' }, i: number): string {
		const own = f.say?.(item);
		if (own) return own;
		const test = f.fields.find((x) => x.type === 'condition');
		const id = item.entity || (test?.own ? config.entity : undefined);
		const what = test && ruleText(item, ha.get(id), id);
		const name = item.name || (item.entity ? nameOf(ha.get(item.entity), item.entity) : what ? '' : `${t(f.item)} ${i + 1}`);
		return [name, what].filter(Boolean).join(': ');
	}
	function step(f: Field & { type: 'number' }, by: number) {
		const s = f.step ?? 1;
		const now = Number(config[f.key] ?? f.start ?? f.min);
		set(f.key, Math.min(f.max, Math.max(f.min, Math.round((now + by * s) / s) * s)));
	}
</script>

{#snippet undo(f: Field)}{#if base && isChanged(f, config, base)}<button type="button" class="undo" aria-label={t('{name} zurücksetzen', { name: t(f.label) })} title={t('Geändert. Antippen setzt es zurück.')} onclick={() => change((c) => resetField(f.key, c, base))}><Icon name="mdi:restore" size={17} /></button>{/if}{/snippet}
{#snippet input(f: Field)}
	{#if f.type === 'toggle'}
		<div class="between row" {@attach spot(f)}><span><b>{t(f.label)}</b>{#if f.hint}<br /><small>{t(f.hint)}</small>{/if}</span><span class="flex side">{@render undo(f)}<Switch on={f.on ? config[f.key] !== false : config[f.key] === true} label={t(f.label)} onchange={(on) => set(f.key, on === Boolean(f.on) ? undefined : on)} /></span></div>
	{:else}
		<div class="row" {@attach spot(f)}>
			<div class="between name"><b>{t(f.label)}</b>{@render undo(f)}</div>
			{#if f.hint}<small>{t(f.hint)}</small>{/if}
			{#if f.type === 'entity'}<EntityPicker label={t(f.label)} value={config[f.key]} domains={f.domains} cls={f.class} onset={(v) => set(f.key, v)} />
			{:else if f.type === 'entities'}<EntityPicker many label={t(f.label)} value={config[f.key]} domains={f.domains} cls={f.class} onset={(v) => set(f.key, v)} />
			{:else if f.type === 'text' && f.long}<textarea class="field" aria-label={t(f.label)} placeholder={f.placeholder && t(f.placeholder)} value={config[f.key] ?? ''} oninput={(e) => set(f.key, e.currentTarget.value, true)}></textarea>
			{:else if f.type === 'text'}<input class="field" aria-label={t(f.label)} placeholder={f.placeholder && t(f.placeholder)} value={config[f.key] ?? ''} oninput={(e) => set(f.key, e.currentTarget.value, true)} />
			{:else if f.type === 'image'}<ImageInput label={t(f.label)} placeholder={f.placeholder} value={config[f.key]} onset={(v, typing) => setImage(f, v, typing)} round={Boolean(f.crop)} other={f.from?.(config)} crop={f.crop && config[f.crop]} oncrop={(c) => set(f.crop!, c)} />
			{:else if f.type === 'number'}
				<div class="flex"><button type="button" class="round s" aria-label={t('Weniger')} onclick={() => step(f, -1)}><Icon name="mdi:minus" /></button><input class="field num" type="number" aria-label={t(f.label)} min={f.min} max={f.max} step={f.step ?? 1} value={config[f.key] ?? f.start ?? ''} onchange={(e) => set(f.key, e.currentTarget.value === '' ? undefined : Math.min(f.max, Math.max(f.min, Number(e.currentTarget.value))))} /><button type="button" class="round s" aria-label={t('Mehr')} onclick={() => step(f, 1)}><Icon name="mdi:plus" /></button>{#if f.unit}<small>{t(f.unit)}</small>{/if}</div>
			{:else if f.type === 'select'}
				{#if f.options.length <= 3 && f.options.map((o) => t(o[1])).join('').length < 34}
					<div class="seg">{#each f.options as [id, label], i (id)}<button class={{ on: (config[f.key] ?? f.options[0][0]) === id }} type="button" aria-pressed={(config[f.key] ?? f.options[0][0]) === id} onclick={() => set(f.key, i || id ? id : undefined)}>{t(label)}</button>{/each}</div>
				{:else}<Select label={t(f.label)} value={config[f.key] ?? f.options[0][0]} options={f.options.map(([id, label]) => [id, t(label)] as const)} onchange={(v) => set(f.key, v)} />{/if}
			{:else if f.type === 'area'}
				<Select label={t(f.label)} placeholder={t('Raum wählen')} value={config[f.key]} options={ha.areas.map((a) => [a.area_id, a.name] as const)} onchange={(v) => set(f.key, v)} />
			{:else if f.type === 'view'}
				<Select label={t(f.label)} value={config[f.key] ?? ''} options={[['', t('Erste Seite')], ...(app.dash?.views ?? []).map((v) => [v.id, v.name] as const)]} onchange={(v) => set(f.key, v)} />
			{:else if f.type === 'time' || f.type === 'date'}<input class="field" type={f.type} aria-label={t(f.label)} value={config[f.key] ?? ''} onchange={(e) => set(f.key, e.currentTarget.value)} />
			{:else if f.type === 'icon'}<IconPicker value={config[f.key]} onset={(v) => set(f.key, v)} />
			{:else if f.type === 'color'}
				<div class="colors">
					<button type="button" class={['none', { sel: !config[f.key] }]} aria-label={t('Automatisch')} title={t('Automatisch')} onclick={() => set(f.key, undefined)}><Icon name="mdi:auto-fix" size={15} /></button>
					{#each COLORS as c (c)}<button class={{ sel: config[f.key] === c }} type="button" aria-label={c} style:background={c} onclick={() => set(f.key, c)}></button>{/each}
					<label style:background={config[f.key]} title={t('Eigene Farbe')}><Icon name="mdi:eyedropper" size={15} /><input type="color" aria-label={t('Eigene Farbe')} value={/^#[0-9a-f]{6}$/i.test(config[f.key] ?? '') ? config[f.key] : '#83ead1'} onchange={(e) => set(f.key, e.currentTarget.value)} /></label>
				</div>
			{:else if f.type === 'chips'}
				{const chosen = $derived((config[f.key] ?? (typeof f.start === 'function' ? f.start(config) : f.start) ?? []) as string[])}
				<div class="chips">
					{#each f.options ?? f.from?.(config, parent) ?? [] as [id, label] (id)}
						{const place = $derived(chosen.indexOf(id) + 1)}
						<button type="button" class={['chip', { on: place }]} aria-pressed={place > 0} onclick={() => change((c) => (c[f.key] = place ? chosen.filter((x) => x !== id) : [...chosen, id]))}>{t(label)}{#if place && !f.loose}<small>{place}</small>{/if}</button>
					{:else}<small>{t('Wähle zuerst das Gerät')}</small>{/each}
					{#if config[f.key] && !base}<button type="button" class="chip" aria-label={t('Automatisch')} title={t('Automatisch')} onclick={() => set(f.key, undefined)}><Icon name="mdi:auto-fix" size={15} /></button>{/if}
				</div>
			{:else if f.type === 'condition'}<Condition {config} {change} on={f.on} trigger={f.trigger} own={f.own ? parent?.entity : undefined} />
			{:else if f.type === 'custom'}<f.component {config} {parent} {change} />
			{:else if f.type === 'action'}<ActionInput value={config[f.key]} onset={(v) => set(f.key, v)} />
			{:else if f.type === 'list'}
				{const items = $derived((config[f.key] ?? []) as Config[])}
				{#each items as item, i (i)}
					<div class={['item', { open: openItem[f.key] === i }]}>
						<div class="flex">
							<button type="button" class="flex grow" aria-expanded={openItem[f.key] === i} onclick={() => (openItem[f.key] = openItem[f.key] === i ? -1 : i)}>
								{#if item.color}<i style:background={item.color}></i>{/if}<b class="cut">{itemName(item, f, i)}</b><Icon name={openItem[f.key] === i ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />
							</button>
							<button type="button" class="round s" aria-label={t('Nach oben')} disabled={!i} onclick={() => (change((c) => move(c[f.key], i, i - 1)), (openItem[f.key] = -1))}><Icon name="mdi:arrow-up" /></button>
							<button type="button" class="round s" aria-label={t('Nach unten')} disabled={i === items.length - 1} onclick={() => (change((c) => move(c[f.key], i, i + 1)), (openItem[f.key] = -1))}><Icon name="mdi:arrow-down" /></button>
							<button type="button" class="round s" aria-label={t('Entfernen')} onclick={() => (change((c) => c[f.key].splice(i, 1)), (openItem[f.key] = -1))}><Icon name="mdi:close" /></button>
						</div>
						{#if openItem[f.key] === i}<Fields fields={f.fields} base={base && (f.create?.() ?? {})} config={item} parent={config} change={(fn, key) => change((c) => fn(c[f.key][i]), key && `${f.key}.${i}.${key}`)} />{/if}
					</div>
				{/each}
				<button type="button" class="btn" onclick={() => (change((c) => (c[f.key] = [...(c[f.key] ?? []), f.create?.() ?? {}])), (openItem[f.key] = config[f.key].length - 1))}><Icon name="mdi:plus" size={18} />{t('{item} hinzufügen', { item: t(f.item) })}</button>
			{/if}
		</div>
	{/if}
{/snippet}

<div class="fields">
	{#if search && visible.length > 10}<input class="field" type="search" placeholder={t('Einstellung dieser Karte suchen')} aria-label={t('Einstellung dieser Karte suchen')} bind:value={query} />{/if}
	{#if hits}
		{#each hits as f (f.key)}{@render input(f)}{:else}<small>{t('Nichts gefunden')}</small>{/each}
	{:else}
	{#each basic as f (f.key)}{@render input(f)}{/each}
	{#if extra.length}
		<button type="button" class="more" aria-expanded={more} onclick={() => (more = !more)}><Icon name={more ? 'mdi:chevron-up' : 'mdi:chevron-down'} />{t('Weitere Einstellungen')}{#if used && !more}<small>{t('{n} eingestellt', { n: used })}</small>{/if}</button>
		{#if more}{#each extra as f (f.key)}{@render input(f)}{/each}{/if}
	{/if}
	{/if}
</div>

<style>
	.fields {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 7px;
		font-size: 13px;
	}
	.between.row {
		display: flex;
	}
	.side {
		flex: none;
	}
	.name {
		min-height: 18px;
	}
	/* Größer zum Tippen, ohne die Zeile höher zu machen */
	.undo {
		flex: none;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		margin: -8px 0;
		border-radius: 50%;
		color: var(--accent);
	}
	.undo:hover {
		background: var(--hover);
	}
	.num {
		text-align: center;
	}
	.more {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 700;
		font-size: 13px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chips .on small {
		color: inherit;
		opacity: 0.7;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.colors > * {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		cursor: pointer;
	}
	.colors .none,
	.colors label {
		border: 1px solid var(--line);
		position: relative;
	}
	.colors input {
		position: absolute;
		inset: 0;
		opacity: 0;
		width: 100%;
		height: 100%;
		cursor: pointer;
	}
	.sel {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.item {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		padding: 8px 8px 8px 13px;
		border-radius: 15px;
		background: var(--box);
	}
	.item.open {
		padding: 8px 12px 15px 13px;
	}
	.item i {
		width: 11px;
		height: 11px;
		border-radius: 50%;
		flex: none;
	}
	.item .flex {
		gap: 5px;
	}
</style>
