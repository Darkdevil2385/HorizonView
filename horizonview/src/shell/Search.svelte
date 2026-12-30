<script lang="ts">
	import { roomEntities } from '$cards/room/logic';
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { assist } from '$lib/assist/assist.svelte';
	import Switchable from '$lib/entity/Switchable.svelte';
	import { nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { house } from '$lib/house.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import { groupAction, parse, plain, search } from '$lib/search/query';
	import Icon from '$lib/ui/Icon.svelte';
	import { findSettings, panelOf } from '../editor/settings';

	let query = $state(app.asked);
	$effect(() => void (app.asked = query));
	const q = $derived(query.trim());
	const words = $derived(plain(q).split(/\s+/).filter(Boolean));
	const areas = $derived(new Map(ha.areas.map((a) => [a.area_id, a.name])));
	const list = $derived(house.all.map((entity) => {
		const id = entity.entity_id;
		const entry = ha.registry.get(id);
		return { entity, name: nameOf(entity, id), area: areas.get(ha.area(id) ?? '') ?? '', hidden: Boolean(entry?.hidden_by), minor: Boolean(entry?.entity_category) };
	}));
	/** „An“ kann auch in „Anbau“ stecken: Räume gehen vor */
	const taken = (word: string) => word.length > 2 && ha.areas.some((a) => plain(a.name) === word);
	const parsed = $derived(parse(q, taken));
	const hits = $derived(q ? search(parsed, list) : []);
	const all = $derived(groupAction(hits));
	const matches = (name: string) => words.length > 0 && words.every((w) => plain(name).includes(w));
	const pages = $derived((app.dash?.views ?? []).filter((v) => matches(v.name)));
	const rooms = $derived(ha.areas.filter((a) => (matches(a.name) || (parsed.words.length > 0 && !parsed.kind && !parsed.state && parsed.words.every((w) => plain(a.name).includes(w)))) && roomEntities(a.area_id, ha.registry).length));
	/** Wo man etwas einstellt */
	const places = $derived(
		(
			[
				[t('Schnellsteuerung'), 'mdi:lightning-bolt', 'schnell steuern quick', () => (app.panel = { kind: 'quick' })],
				[t('Meldungen'), 'mdi:bell-outline', 'hinweise benachrichtigung notifications', () => (app.panel = { kind: 'notices' })],
				...(assist.on ? [[assist.name, 'mdi:creation-outline', 'assistent sprachassistent reden sprechen fragen chat assist', () => ((app.panel = undefined), assist.show())]] : []),
				...(announce.on ? [[t('Durchsage'), 'mdi:bullhorn-outline', 'durchsagen rufen sprechen intercom announcement', () => (app.panel = { kind: 'announce' })]] : []),
				[t('Timer'), 'mdi:timer-outline', 'schnelltimer küchentimer eieruhr wecker countdown', () => (app.panel = { kind: 'timer' })],
				[t('Hilfe'), 'mdi:help-circle-outline', 'anleitung help', () => (app.panel = { kind: 'help', from: { kind: 'search' } })],
				...(ha.isAdmin
					? [
							[t('Einstellungen'), 'mdi:cog-outline', 'optionen settings aussehen design', () => guard.edit({ kind: 'settings' })],
							[t('Szenen und Abläufe'), 'mdi:movie-open-outline', 'szene automation routine scenes', () => (app.panel = { kind: 'flows', from: { kind: 'search' } })],
							[t('Protokoll'), 'mdi:text-box-search-outline', 'log fehler warnung system_log errors', () => (app.panel = { kind: 'log', from: { kind: 'search' } })],
							[t('Dashboard bearbeiten'), 'mdi:pencil-outline', 'ändern karten edit', () => guard.edit()]
						]
					: [])
			] as [string, string, string, () => void][]
		).filter(([name, , more]) => matches(`${name} ${more}`))
	);
	/** Einzelne Einstellungen, damit man nicht wissen muss, wo sie stehen */
	const settings = $derived(ha.isAdmin && app.dash && q.length > 1 ? findSettings(q, app.dash, 5).filter((h) => h.open?.kind !== 'quick' && h.open?.kind !== 'flows') : []);
	const EXAMPLES = [t('offene Fenster'), t('Licht an'), t('schwache Batterien'), t('Rollos'), t('Temperatur'), t('nicht erreichbar')];
	const TRY: Record<string, string> = { [t('nicht erreichbar')]: 'offline' };
	const GROUP = { off: t('Alle ausschalten'), on: t('Alle einschalten'), close: t('Alle schließen'), open: t('Alle öffnen') };
	function run() {
		if (!all) return;
		const service = { off: 'homeassistant.turn_off', on: 'homeassistant.turn_on', close: 'cover.close_cover', open: 'cover.open_cover' }[all.what];
		void app.call(service, {}, { entity_id: all.ids });
	}
	const focus = (el: HTMLInputElement) => {
		el.focus({ preventScroll: true });
		el.select();
	};
	/** Eingabetaste nimmt den ersten Treffer */
	function enter() {
		(document.activeElement as HTMLElement)?.blur();
		if (pages[0]) app.go(pages[0].id), (app.panel = undefined);
		else if (rooms[0] && !hits.length) room(rooms[0].area_id, rooms[0].name);
		else if (hits.length === 1) app.details(hits[0].entity.entity_id);
	}
	const room = (id: string, name: string) => (app.panel = { kind: 'room', name, ids: roomEntities(id, ha.registry), from: { kind: 'search' } });
</script>

<form class="bar" onsubmit={(e) => (e.preventDefault(), enter())}>
	<Icon name="mdi:magnify" size={22} />
	<input type="search" placeholder={t('Gerät, Raum oder Seite')} aria-label={t('Suche')} autocomplete="off" enterkeyhint="search" bind:value={query} {@attach focus} />
</form>
{#if !q}
	<small>{t('Zum Beispiel')}</small>
	<div class="chips">{#each EXAMPLES as x (x)}<button class="chip" onclick={() => (query = TRY[x] ?? x)}>{x}</button>{/each}</div>
	{#if ha.areas.length}
		<small>{t('Räume')}</small>
		<div class="chips">{#each ha.areas.filter((a) => roomEntities(a.area_id, ha.registry).length) as a (a.area_id)}<button class="chip" onclick={() => room(a.area_id, a.name)}><Icon name={a.icon || 'mdi:door'} size={16} />{a.name}</button>{/each}</div>
	{/if}
{:else}
	{#each pages as v (v.id)}<button class="line place" onclick={() => (app.go(v.id), (app.panel = undefined))}><Icon name={v.icon} size={20} /><span class="grow cut">{v.name}</span><small>{t('Seite')}</small></button>{/each}
	{#each rooms as a (a.area_id)}<button class="line place" onclick={() => room(a.area_id, a.name)}><Icon name={a.icon || 'mdi:door'} size={20} /><span class="grow cut">{a.name}</span><small>{t('Raum')}</small></button>{/each}
	{#each places as [name, icon, , go] (name)}<button class="line place" onclick={go}><Icon name={icon} size={20} /><span class="grow cut">{name}</span></button>{/each}
	{#if hits.length}
		<div class="between"><small>{hits.length === 1 ? t('1 Gerät') : t('{n} Geräte', { n: hits.length })}</small>{#if all}<button class="btn" onclick={run}>{GROUP[all.what]} ({all.ids.length})</button>{/if}</div>
		{#each hits as h (h.entity.entity_id)}<Switchable id={h.entity.entity_id} sub={h.area} />{/each}
	{:else if !pages.length && !rooms.length && !places.length && !settings.length}<div class="empty"><Icon name="mdi:magnify-close" />{parsed.state || parsed.kind ? t('Dazu gibt es gerade nichts') : t('Nichts gefunden')}</div>{/if}
	{#if settings.length}
		<small>{t('Einstellungen')}</small>
		{#each settings as h, i (`${h.page.id}/${h.at}/${i}`)}<button class="line place" onclick={() => guard.edit(panelOf(h, { kind: 'search' }))}><Icon name={h.page.icon} size={20} /><span class="grow cut">{h.name}</span>{#if h.at}<small>{t(h.page.name)}</small>{/if}</button>{/each}
	{/if}
{/if}

<style>
	.bar {
		position: sticky;
		top: 0;
		z-index: 2;
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 14px;
		border: 1px solid var(--line);
		border-radius: 18px;
		background: var(--sheet);
	}
	.bar:focus-within {
		border-color: var(--accent);
	}
	input {
		flex: 1;
		min-width: 0;
		min-height: 48px;
		border: 0;
		outline: 0;
		background: none;
		font-size: 16px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		min-height: 36px;
		padding: 5px 14px;
	}
	.place {
		flex: none;
	}
</style>
