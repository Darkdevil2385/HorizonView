<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import Select from '$lib/ui/Select.svelte';
	import { cardDef } from '$cards/index';
	import { app, type CardTab } from '$lib/app.svelte';
	import { customCards } from '$lib/custom.svelte';
	import { designFields } from './designFields';
	import type { Field } from '$cards/types';
	import { glowFields, isVisible, visibleFields, whenFields } from '$lib/frame';
	import { ha } from '$lib/ha/ha.svelte';
	import { house } from '$lib/house.svelte';
	import type { Config } from '$lib/types';
	import { t } from '$lib/i18n';
	import { singleFields } from '$lib/entries';
	import { mergeCards, partsOf, splitCard } from '$lib/layout/free';
	import { duplicateCard, findCard, moveToView, removeCard, takeOut } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import { easyKeys, EASY, EASY_DESIGN, EASY_GLOW, EASY_VISIBLE, EASY_WHEN } from './easy';
	import DevicePick from './DevicePick.svelte';
	import Fields from './Fields.svelte';
	import Level from './Level.svelte';
	import Templates from './Templates.svelte';
	import ToDashboards from './ToDashboards.svelte';
	import Transfer from './Transfer.svelte';
	import UserPick from './UserPick.svelte';
	const WHEN: Field[] = [...whenFields, { key: 'users', label: 'Nur für diese Benutzer', hint: 'Ohne Auswahl für alle. Das blendet nur aus: Wer Home Assistant direkt öffnet, kommt trotzdem an das Gerät.', type: 'custom', component: UserPick }];
	let { id, tab = 'content' }: { id: string; tab?: CardTab } = $props();
	const place = $derived(app.dash && findCard(app.dash, id));
	const card = $derived(place?.column.cards[place.index]);
	// Einstellungen tief in der Karte wollen manchmal die ganze Karte übertragen
	setContext('card', () => card);
	const def = $derived(card && cardDef(card.type));
	const own = $derived(card?.type === 'custom' ? customCards.get(card.config.kind) : undefined);
	/** Womit eine neue Karte anfängt, gilt nicht als geändert */
	const base = $derived.by(() => (def ? untrack(() => JSON.parse(JSON.stringify(def.create?.() ?? {})) as Config) : {}));
	const phone = new MediaQuery('max-width: 820px');
	const limited = $derived(Boolean(card?.frame && (card.frame.visible?.length || card.frame.screen || card.frame.time)));
	const visible = $derived(Boolean(card && isVisible(card, (x) => ha.get(x), phone.current, house.moment)));
	/** Aufgeteilt lässt sich jeder Eintrag frei verschieben */
	const parts = $derived(card?.type === 'buttons' ? 'buttons' : def?.entries?.key);
	const mates = $derived(parts && place ? partsOf(place.view, id, parts).length : 0);
	const others = $derived((app.dash?.views ?? []).filter((v) => v.id !== place?.view.id));
	/** Alle Seiten aller Dashboards, das offene zuerst. Nur eine Seite in einem Dashboard: ohne „Dashboard ·“ davor */
	const pages = $derived([
		...others.map((v) => [`${app.dash!.id}/${v.id}`, v.name] as const),
		...app.list.filter((d) => d.id !== app.dash?.id).flatMap((d) => d.views.map((v) => [`${d.id}/${v.id}`, `${d.name} · ${v.name}`] as const))
	]);
</script>

{#snippet frame(fields: Field[], easy: string[])}
	<Fields {fields} base={{}} easy={easyKeys(easy)} config={(card?.frame ?? {}) as Config} change={(fn, key) => app.change(() => { if (!card) return; card.frame ??= {}; fn(card.frame as Config); if (!Object.keys(card.frame).length) delete card.frame; }, key && `${id}.frame.${key}`)} />
{/snippet}
{#if card && def}
	{const change = (fn: (c: Config) => void, key?: string) => app.change(() => fn(card.config), key && `${id}.${key}`)}
	{#if tab === 'content'}
		{const Editor = $derived(def.editor)}
		<small>{own?.help || t(def.help)}</small>
		{#if def.pick}<DevicePick type={def.type} pick={def.pick} fields={def.fields} config={card.config} {change} />{/if}
		{#if Editor}<Editor config={card.config} {change} />{/if}
		{#if card.type === 'legacy'}<pre>{JSON.stringify(card.config.original, null, 2)}</pre>{/if}
		<Fields fields={own?.fields ?? [...singleFields(def), ...def.fields]} {base} search easy={easyKeys(own ? undefined : EASY[card.type])} config={card.config} {change} />
	{:else if tab === 'look'}
		<Templates value={card.style} apply={(next) => app.change(() => { if (next) card.style = next; else delete card.style; })} />
		<Fields fields={designFields} base={{}} easy={easyKeys(EASY_DESIGN)} config={(card.style ?? {}) as Config} change={(fn, key) => app.change(() => { card.style ??= {}; fn(card.style as Config); if (!Object.keys(card.style).length) delete card.style; }, key && `${id}.style.${key}`)} />
		{#if card.style}<button class="btn" onclick={() => app.change(() => delete card.style)}><Icon name="mdi:restore" size={18} />{t('Aussehen zurücksetzen')}</button>{/if}
		<section>{@render frame(glowFields, EASY_GLOW)}</section>
		<section><Transfer {card} /></section>
	{:else if tab === 'when'}
		<small>{t('Ohne Angabe ist die Karte immer da. Beim Bearbeiten siehst du alle Karten.')}</small>
		{#if limited}<p class="now"><Icon name={visible ? 'mdi:eye-outline' : 'mdi:eye-off-outline'} size={18} />{visible ? t('Für dich gerade zu sehen') : t('Für dich gerade ausgeblendet')}</p>{/if}
		{@render frame(visibleFields, EASY_VISIBLE)}
		<section>
			<h3>{t('Zeit und Personen')}</h3>
			<Fields fields={WHEN} base={{}} easy={easyKeys(EASY_WHEN)} config={(card.frame?.time ?? {}) as Config} change={(fn, key) => app.change(() => { const time = (card.frame?.time ?? {}) as Config; fn(time); for (const k of Object.keys(time)) if (Array.isArray(time[k]) && !time[k].length) delete time[k]; card.frame ??= {}; if (Object.keys(time).length) card.frame.time = time; else delete card.frame.time; if (!Object.keys(card.frame).length) delete card.frame; }, key && `${id}.time.${key}`)} />
		</section>
	{:else}
		<div class="actions">
			{#if parts && place?.view.free && !place.stack && card.config[parts]?.length > 1}<button class="btn wide" onclick={() => (app.change(() => splitCard(place.view, id, parts)), (app.panel = undefined))}><Icon name="mdi:view-grid-outline" size={18} />{t('In einzelne Karten aufteilen')}</button>{/if}
			{#if parts && mates > 1}<button class="btn wide" onclick={() => app.change(() => { const merged = place && mergeCards(place.view, id, parts); if (merged) app.panel = { kind: 'card', id: merged.id }; })}><Icon name="mdi:view-stream-outline" size={18} />{t('{n} Karten wieder zusammenfügen', { n: mates })}</button>{/if}
			<button class="btn" onclick={() => app.change((d) => { const copy = duplicateCard(d, id); if (copy) app.panel = { kind: 'card', id: copy.id }; })}><Icon name="mdi:content-copy" size={18} />{t('Kopieren')}</button>
			<button class="btn bad" onclick={() => { const home = place?.stack?.id; app.change((d) => removeCard(d, id)); app.panel = home ? { kind: 'card', id: home } : undefined; }}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>
			{#if place?.stack}<button class="btn wide" onclick={() => app.change((d) => takeOut(d, id))}><Icon name="mdi:tray-arrow-up" size={18} />{t('Aus dem Stapel nehmen')}</button>{/if}
			<div class="wide"><ToDashboards {card} /></div>
			{#if others.length}
				<div class="wide"><Select label={t('Auf andere Seite verschieben')} placeholder={t('Auf andere Seite verschieben …')} value="" options={others.map((v) => [v.id, v.name] as const)} onchange={(target) => { app.change((d) => moveToView(d, id, target)); app.go(target); }} /></div>
			{/if}
			{#if pages.length}
				<div class="wide"><Select label={t('Auf andere Seite kopieren')} placeholder={t('Auf andere Seite kopieren …')} value="" options={pages} onchange={(to) => { const [dash, page] = to.split('/'); void app.copyTo(card, dash, page); }} />{#if app.list.some((d) => d.id !== app.dash?.id)}<small class="note">{t('In andere Dashboards wird sofort gespeichert.')}</small>{/if}</div>
			{/if}
		</div>
		<section><b>{t('Wie viel möchtest du einstellen?')}</b><Level /></section>
	{/if}
{:else}<div class="empty">{t('Diese Karte gibt es nicht mehr')}</div>{/if}

<style>
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		margin-top: 6px;
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}
	.now {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		font-weight: 650;
	}
	.note {
		display: block;
		margin-top: 6px;
	}
	.wide {
		grid-column: 1 / -1;
	}
	pre {
		font-size: 11px;
		padding: 12px;
		border-radius: 12px;
		background: var(--box);
		overflow: auto;
		max-height: 320px;
	}
</style>
