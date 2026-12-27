<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { customCards } from '$lib/custom.svelte';
	import { t } from '$lib/i18n';
	import { cardsOf } from '$lib/layout/free';
	import { allCards } from '$lib/layout/tree';
	import { shareCard, sharePage, shareSettings, takesFx, type CardPart, type SettingsPart, type Target } from '$lib/layout/share';
	import { titleOf } from '$lib/layout/title';
	import { alike, lookKeys } from '$lib/layout/transfer';
	import type { Card, Dashboard, View } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Eine Karte, eine Seite oder die Einstellungen in andere Dashboards übernehmen. `light`: nur die Lichtpunkte der Karte. */
	let { card, view, light = false }: { card?: Card; view?: View; light?: boolean } = $props();
	interface Row {
		key: string;
		icon: string;
		name: string;
		note: string;
		to?: Target;
		/** Seite, die ersetzt wird */
		replace?: string;
	}
	let open = $state(false);
	let busy = $state(false);
	let picked = $state<'all' | 'look'>('all');
	let parts = $state<Record<SettingsPart, boolean>>({ look: true, wall: true, card: true, panel: false, saver: false, hints: false, header: false });
	let chosen = $state.raw<string[]>([]);
	const part = $derived<CardPart>(light ? 'fx' : picked);
	const others = $derived(app.list.filter((d) => d.id !== app.dash?.id));
	const here = $derived(card && app.dash?.views.find((v) => allCards(v).some((c) => c.id === card.id)));
	const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

	function rowsOf(d: Dashboard): Row[] {
		const key = (x: string) => `${d.id}/${x}`;
		if (view) {
			const twin = d.views.find((v) => same(v.name, view.name));
			return [
				...(twin ? [{ key: key(`=${twin.id}`), icon: twin.icon, name: t('Seite „{name}“ ersetzen', { name: twin.name }), note: t('{n} Karten dort fallen weg', { n: cardsOf(twin).length }), replace: twin.id }] : []),
				{ key: key('+'), icon: 'mdi:plus', name: t('Als neue Seite'), note: '' }
			];
		}
		if (!card) return [{ key: key('*'), icon: 'mdi:view-dashboard-outline', name: d.name, note: '' }];
		const list: Row[] = d.views.flatMap((v) => allCards(v).filter((c) => (light ? takesFx(c) : alike(card, c))).map((c) => ({ key: key(c.id), icon: cardDef(c.type)?.icon ?? 'mdi:card-outline', name: titleOf(c) || t(cardDef(c.type)?.name ?? c.type), note: v.name, to: { card: c.id } })));
		if (light) list.push({ key: key('saver'), icon: 'mdi:weather-night', name: t('Bildschirmschoner'), note: d.panel?.saver ? '' : t('Dort noch ausgeschaltet'), to: { saver: true } });
		else if (picked === 'all') {
			const page = d.views.find((v) => here && same(v.name, here.name)) ?? d.views[0];
			if (page) list.push({ key: key('+'), icon: 'mdi:plus', name: t('Als neue Karte'), note: page.name, to: { page: page.id } });
		}
		return list;
	}
	const groups = $derived(others.map((d) => ({ d, rows: rowsOf(d) })).filter((g) => g.rows.length));
	const rows = $derived(groups.flatMap((g) => g.rows));
	const targets = $derived(rows.filter((r) => chosen.includes(r.key)));
	const asked = $derived((Object.keys(parts) as SettingsPart[]).filter((k) => parts[k]));
	const ready = $derived(targets.length > 0 && !busy && (Boolean(card || view) || asked.length > 0));

	/** Gibt es im anderen Dashboard genau ein Gegenstück, ist es wohl gemeint */
	function guess() {
		chosen = card ? groups.map((g) => g.rows.filter((r) => r.to && 'card' in r.to)).filter((r) => r.length === 1).map((r) => r[0].key) : [];
	}
	async function toggle() {
		if (open) return void (open = false);
		app.shared = [];
		await app.refreshList();
		guess();
		open = true;
	}
	function flip(r: Row) {
		// Eine Seite wird ersetzt oder neu angelegt, nicht beides
		const rest = view ? chosen.filter((k) => k.split('/')[0] !== r.key.split('/')[0]) : chosen.filter((k) => k !== r.key);
		chosen = chosen.includes(r.key) ? rest : [...rest, r.key];
	}
	async function run() {
		const source = $state.snapshot(app.dash) as Dashboard;
		const [one, page] = [$state.snapshot(card) as Card | undefined, $state.snapshot(view) as View | undefined];
		const keys = one ? lookKeys(customCards.get(one.config.kind)?.fields ?? cardDef(one.type)?.fields ?? []) : [];
		busy = true;
		const done = await app.shareTo(
			groups.map((g) => ({ id: g.d.id, rows: g.rows.filter((r) => chosen.includes(r.key)) })).filter((g) => g.rows.length).map((g) => ({
				id: g.id,
				change: (d: Dashboard) => {
					if (one) shareCard(one, source, d, g.rows.flatMap((r) => r.to ?? []), part, keys);
					else if (page) for (const r of g.rows) sharePage(page, source, d, r.replace);
					else shareSettings(source, d, asked);
				}
			}))
		);
		busy = false;
		mine = app.shared;
		if (done) open = false;
	}
	const WHAT: [SettingsPart, string, string][] = [
		['look', 'Farbe, Schrift und Menü', 'Größe, Bildschirm und Effekte bleiben, sie gehören zum Gerät.'],
		['wall', 'Hintergrund', ''],
		['card', 'Aussehen aller Karten', ''],
		['panel', 'Wandpanel', ''],
		['saver', 'Bildschirmschoner', ''],
		['hints', 'Hinweise', ''],
		['header', 'Kopfzeile und Schnellsteuerung', '']
	];
	/** Eigenes Ergebnis, sonst stünde es auch unter den anderen Knöpfen */
	let mine = $state.raw<unknown>();
</script>

{#if others.length}
	<div class="share">
		<button type="button" class="btn" aria-expanded={open} disabled={busy} onclick={toggle}><Icon name="mdi:monitor-share" size={18} />{light ? t('Lichtpunkte auf andere Dashboards übertragen') : view ? t('Seite auf andere Dashboards übertragen') : card ? t('Karte auf andere Dashboards übertragen') : t('Auf andere Dashboards übertragen')}</button>
		{#if open}
			<div class="box">
				{#if card && !light}
					<b>{t('Was übertragen?')}</b>
					<div class="seg">{#each [['all', 'Ganze Karte'], ['look', 'Nur Aussehen']] as const as [id, label] (id)}<button type="button" class={{ on: picked === id }} aria-pressed={picked === id} onclick={() => ((picked = id), guess())}>{t(label)}</button>{/each}</div>
					<small>{picked === 'all' ? t('Sie ist dort danach genau wie hier, mit Geräten und Einstellungen. Platz und Größe bleiben.') : t('Geräte und Namen bleiben dort, wie sie sind.')}</small>
				{:else if !card && !view}
					<b>{t('Was übertragen?')}</b>
					{#each WHAT as [id, label, hint] (id)}<div class="between"><span>{t(label)}{#if hint}<br /><small>{t(hint)}</small>{/if}</span><Switch on={parts[id]} label={t(label)} onchange={(on) => (parts[id] = on)} /></div>{/each}
				{/if}
				<div class="between"><b>{t('Wohin?')}</b>{#if !view && rows.some((r) => !r.to || !('page' in r.to))}<button type="button" class="chip" onclick={() => (chosen = rows.filter((r) => !r.to || !('page' in r.to)).map((r) => r.key))}>{t('Alle')}</button>{/if}</div>
				<div class="list">
					{#each groups as g (g.d.id)}
						{#if card || view}<b class="dash"><Icon name="mdi:view-dashboard-outline" size={16} />{g.d.name}</b>{/if}
						{#each g.rows as r (r.key)}
							{const on = $derived(chosen.includes(r.key))}
							<button type="button" class={['target', { on }]} aria-pressed={on} onclick={() => flip(r)}><Icon name={r.icon} size={18} /><span><b class="cut">{r.name}</b>{#if r.note}<small class="cut">{r.note}</small>{/if}</span><Icon name={on ? 'mdi:check-circle' : 'mdi:circle-outline'} size={18} /></button>
						{/each}
					{/each}
				</div>
				<button type="button" class="btn primary" disabled={!ready} onclick={run}><Icon name="mdi:check" size={18} />{busy ? t('Speichert …') : t('Übertragen')}</button>
				<small>{t('In andere Dashboards wird sofort gespeichert.')}</small>
			</div>
		{:else if mine === app.shared && app.shared.length}
			<div class="done" role="status"><Icon name="mdi:check-circle" size={18} /><span>{t('Übertragen auf {names}. Offene Geräte zeigen es nach dem Neuladen.', { names: app.shared.map((s) => s.saved.name).join(', ') })}</span><button type="button" class="chip" onclick={() => app.takeBack()}><Icon name="mdi:undo" size={16} />{t('Zurücknehmen')}</button></div>
		{/if}
	</div>
{/if}

<style>
	.share,
	.box,
	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}
	.box {
		padding: 14px;
		border-radius: 17px;
		background: var(--box);
		font-size: 13px;
	}
	.list {
		gap: 4px;
		max-height: 330px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.dash {
		display: flex;
		align-items: center;
		gap: 7px;
		margin-top: 7px;
	}
	.target {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-height: 42px;
		padding: 6px 10px;
		border-radius: 12px;
		text-align: left;
	}
	.target:hover {
		background: var(--hover);
	}
	.target.on {
		background: color-mix(in srgb, var(--accent) 22%, transparent);
	}
	.target span {
		display: grid;
	}
	.target b {
		font-weight: 650;
	}
	.done {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 8px 10px;
		padding: 11px 13px;
		border-radius: 14px;
		background: color-mix(in srgb, var(--accent) 16%, transparent);
		font-size: 13px;
	}
	.done .chip {
		grid-column: 2;
		justify-self: start;
	}
</style>
