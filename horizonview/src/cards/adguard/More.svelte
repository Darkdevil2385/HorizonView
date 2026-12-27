<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { arrives, pending, setList, setServices } from './change.svelte';
	import { byCategory, findPro, listName, topList, type Service } from './pro';

	let { config }: { config: Config } = $props();
	const pro = $derived(findPro(ha.ids().filter((id) => id.includes('adguard')).map((id) => ha.get(id))));
	const services = $derived((pro.services?.attributes.services ?? []) as Service[]);
	const tabs = $derived([
		['home', t('Überblick')],
		...(pro.lists.length ? [['lists', t('Filterlisten')]] : []),
		...(pro.blocked && services.length ? [['services', t('Dienste')]] : []),
		...(pro.rules ? [['rules', t('Regeln')]] : []),
		...(pro.top ? [['top', t('Statistik')]] : [])
	] as [string, string][]);
	let tab = $state('home');
	const facts = $derived(([['Abfragen', config.queries, ''], ['Blockiert', config.blocked, ''], ['Anteil', config.percent, ' %'], ['Antwortzeit', config.speed, ' ms']] as const).map(([name, id, unit]) => ({ name, id: id as string, unit, value: ha.num(id) })).filter((f) => f.value !== undefined));

	/** Der Sensor meldet eine Änderung erst nach dem nächsten Abruf, bis dahin gilt die eigene */
	let wanted = $state.raw<string[]>();
	/** Mehrmals schnell getippt: Es zählt der letzte Wunsch */
	let turn = 0;
	const current = () => (pro.blocked?.attributes.blocked_ids ?? []) as string[];
	const blocked = $derived(wanted ?? current());
	const refresh = () => ha.quiet('adguard_pro.refresh').catch(() => {});
	async function block(ids: string[], on: boolean) {
		wanted = on ? [...new Set([...blocked, ...ids])] : blocked.filter((id) => !ids.includes(id));
		const mine = ++turn;
		await setServices(wanted, current, () => mine === turn);
		if (mine === turn) wanted = undefined;
	}
	let search = $state('');
	const groups = $derived(byCategory(services.filter((s) => s.name.toLowerCase().includes(search.trim().toLowerCase())), t('Sonstige')));

	const saved = $derived(String(pro.rules?.attributes.rules ?? ''));
	let text = $state<string>();
	async function saveRules() {
		if (text === undefined || !(await app.call('adguard_pro.set_custom_rules', { rules: text }))) return;
		await refresh();
		const lines = (s = '') => s.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
		if (!(await arrives(() => lines(saved) === lines(text)))) return app.say(t('AdGuard hat die Regeln nicht übernommen. Bitte direkt in AdGuard prüfen.'), true);
		app.say(t('Gespeichert'));
		text = undefined;
	}
	const tops = $derived(([['Am meisten blockiert', 'top_blocked_domains'], ['Am meisten gefragt', 'top_queried_domains'], ['Aktivste Geräte', 'top_clients']] as const).map(([name, key]) => ({ name, list: topList(pro.top?.attributes[key]) })).filter((x) => x.list.length));
</script>

{#if tabs.length > 1}<Tabs {tabs} bind:value={tab} />{/if}
{#if tab === 'home'}
	<section class="glass sheet">
		{#if config.switch}<Row id={config.switch} name={config.title ? t('Schutz') : t('AdGuard-Schutz')} icon="mdi:shield-check-outline" />{/if}
		{#each config.switches ?? [] as id (id)}<Row {id} name={nameOf(ha.get(id), id).replace(/^adguard( home)?\s*/i, '')} />{/each}
	</section>
	{#if facts.length}<section class="glass sheet facts">{#each facts as f (f.name)}<button onclick={() => app.details(f.id)}><b class="big">{number(f.value!, f.unit === ' %' ? 1 : 0)}{f.unit}</b><br /><small>{t(f.name)}</small></button>{/each}</section>{/if}
{:else if tab === 'lists'}
	<section class="glass sheet">
		{#each pro.lists as l (l.entity_id)}{const on = $derived(pending[l.entity_id] ?? l.state === 'on')}{const n = $derived(Number(l.attributes.rules_count))}<div class="line"><span class="grow">{listName(l)}<br /><small>{l.entity_id in pending ? t('Wird umgestellt …') : n ? t('{n} Regeln', { n: number(n, 0) }) : t('Nicht geladen')}</small></span><Switch {on} label={listName(l)} disabled={l.state === 'unavailable' || l.entity_id in pending} onchange={() => setList(l, !on)} /></div>{/each}
	</section>
{:else if tab === 'services'}
	<input class="field" type="search" placeholder={t('Dienst suchen')} aria-label={t('Dienst suchen')} bind:value={search} />
	<small>{t('{n} gesperrt. Antippen sperrt oder erlaubt einen Dienst im ganzen Netz.', { n: blocked.length })}</small>
	<div class="cols">
	{#each groups as [name, list] (name)}
		{const ids = $derived(list.map((s) => s.id))}
		{const full = $derived(ids.every((id) => blocked.includes(id)))}
		<section class="glass sheet">
			<div class="between"><b>{name}</b><button class="chip" onclick={() => block(ids, !full)}>{full ? t('Alle erlauben') : t('Alle sperren')}</button></div>
			<div class="services">{#each list as s (s.id)}{const off = $derived(blocked.includes(s.id))}<button class={['chip', { off }]} aria-pressed={off} onclick={() => block([s.id], !off)}>{#if off}<Icon name="mdi:cancel" size={14} />{/if}{s.name}</button>{/each}</div>
		</section>
	{:else}<div class="empty">{t('Nichts gefunden')}</div>{/each}
	</div>
{:else if tab === 'rules'}
	<section class="glass sheet">
		<small>{t('Eine Regel je Zeile, z. B. ||werbung.de^ zum Sperren oder @@||shop.de^ zum Erlauben.')}</small>
		<textarea class="field" rows="14" spellcheck="false" aria-label={t('Regeln')} value={text ?? saved} oninput={(e) => (text = e.currentTarget.value)}></textarea>
		<button class="btn primary" disabled={text === undefined || text === saved} onclick={saveRules}>{t('Speichern')}</button>
	</section>
{:else}
	<div class="cols">
	{#each tops as x (x.name)}
		<section class="glass sheet"><span class="label">{t(x.name)}</span>
			{#each x.list as [name, n] (name)}<div class="top"><i style:width="{(n / x.list[0][1]) * 100}%"></i><span class="cut" title={name}>{name}</span><b>{number(n, 0)}</b></div>{/each}
		</section>
	{/each}
	</div>
{/if}

<style>
	.sheet {
		gap: 4px 10px;
	}
	.facts {
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.big {
		font-size: 22px;
	}
	.services {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding-top: 6px;
	}
	.off {
		background: color-mix(in srgb, var(--bad) 28%, transparent);
	}
	textarea {
		font-family: ui-monospace, monospace;
		font-size: 12px;
	}
	.top {
		position: relative;
		display: flex;
		justify-content: space-between;
		gap: 10px;
		padding: 5px 8px;
		font-size: 13px;
	}
	.top i {
		position: absolute;
		inset: 1px auto 1px 0;
		border-radius: 7px;
		background: var(--box);
	}
	.top > :not(i) {
		position: relative;
	}
</style>
