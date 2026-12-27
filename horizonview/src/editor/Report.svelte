<script lang="ts">
	import { cardDef, cards } from '$cards/index';
	import { devicesOf, here, nameOfDevice } from '$cards/device';
	import { app } from '$lib/app.svelte';
	import { nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { makeReport, reportName, reportText, without } from '$lib/report';
	import { issueUrl, repository } from '$lib/project';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import { untrack } from 'svelte';

	/** Ein Gerät ohne private Daten in eine Datei schreiben. Es wird nichts verschickt. */
	let { card = '' }: { card?: string } = $props();
	/** Karten, die ein bestimmtes Gerät zeigen */
	const TYPES = ['appliance', 'vehicle', 'vacuum', 'cameras', 'printer', 'adguard', 'energy', 'climate', 'heating', 'wallbox', 'garden', 'network', 'covers', 'media', 'lights'];
	const kinds = $derived([...TYPES.flatMap((type) => cards.find((c) => c.type === type) ?? []).map((c) => [c.type, t(c.name)] as const), ['other', t('Etwas anderes')] as const]);
	let type = $state(untrack(() => (card ? (TYPES.includes(card) ? card : 'other') : '')));
	let device = $state('');
	let query = $state('');
	let note = $state('');
	let left = $state.raw(new Set<string>());
	let allow = $state.raw(new Set<string>());
	let error = $state('');

	/** Einmal lesen: Die Datei soll sich nicht mit jedem Messwert ändern */
	const home = untrack(here);
	const devices = untrack(() => [...devicesOf(home)].map(([id, ids]) => {
		const d = ha.devices.get(id);
		return { id, ids, name: nameOfDevice(d) || nameOf(ha.get(ids[0]), ids[0]), sub: [d?.manufacturer, d?.model].filter(Boolean).join(' · ') };
	}).sort((a, b) => a.name.localeCompare(b.name)));
	const hits = $derived.by(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		return devices.filter((d) => words.every((w) => `${d.name} ${d.sub}`.toLowerCase().includes(w))).slice(0, 40);
	});
	const secrets = untrack(() => {
		const named = (domain: string) => home.ids.filter((id) => id.startsWith(domain)).flatMap((id) => [nameOf(ha.get(id), id), id.slice(domain.length)]);
		return { people: [...named('person.'), ha.userName, app.dash?.greeting ?? ''], places: [...named('zone.'), ...ha.areas.map((a) => a.name)] };
	});
	const chosen = $derived(devices.find((d) => d.id === device));
	const made = $derived.by(() => {
		if (!chosen || !type) return;
		const pick = cardDef(type)?.pick;
		return makeReport({ home, device: chosen.id, ids: chosen.ids, card: type, secrets, app: app.boot?.version ?? '', found: pick?.from(chosen.id, chosen.ids, home), note, allow });
	});
	const report = $derived(made && without(made.report, new Set([...left].flatMap((id) => made.names.get(id) ?? []))));
	const text = $derived(report ? reportText(report) : '');
	const found = $derived(Object.keys(made?.report.found ?? {}).map((key) => t(cardDef(type)?.fields.find((f) => f.key === key)?.label ?? key)));

	const flip = (set: Set<string>, x: string) => new Set(set.has(x) ? [...set].filter((y) => y !== x) : [...set, x]);
	function take(id: string) {
		device = id;
		left = new Set();
		allow = new Set();
	}
	function save() {
		const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
		Object.assign(document.createElement('a'), { href: url, download: reportName(report!) }).click();
		setTimeout(() => URL.revokeObjectURL(url), 5000);
	}
	let all = $state(false);
	let box = $state<HTMLTextAreaElement>();
	async function copy() {
		error = '';
		try {
			await navigator.clipboard.writeText(text);
			app.say(t('Kopiert'));
		} catch {
			// Ohne https erlaubt der Browser das nicht: Text markieren, dann geht es von Hand
			all = true;
			error = t('Der Browser erlaubt das Kopieren hier nicht. Der Text unten ist markiert, kopiere ihn von Hand oder speichere die Datei.');
			setTimeout(() => box?.select());
		}
	}
</script>

<p>{t('Damit eine Karte dein Gerät kennenlernt, braucht der Entwickler die Namen seiner Sensoren. Hier entsteht eine Datei dafür, ohne private Daten.')}</p>
<div class="safe flex"><Icon name="mdi:shield-check-outline" size={22} /><small class="grow">{t('Nicht in der Datei: Messwerte, Standort, Namen, Räume, Adressen und Seriennummern. Es wird nichts verschickt, du gibst die Datei selbst weiter.')}</small></div>

<section>
	<b>{t('Für welche Karte?')}</b>
	<Select value={type} options={kinds} label={t('Für welche Karte?')} placeholder={type ? '' : t('Karte wählen')} onchange={(v) => (type = v)} />
</section>
<section>
	<b>{t('Welches Gerät?')}</b>
	{#if chosen}
		<div class="line"><Icon name="mdi:devices" /><span class="grow"><b class="cut">{chosen.name}</b><small class="cut">{chosen.sub}</small></span><button class="round s" aria-label={t('Anderes Gerät')} title={t('Anderes Gerät')} onclick={() => (device = '')}><Icon name="mdi:close" /></button></div>
	{:else}
		<input class="field" type="search" placeholder={t('Name oder Marke')} aria-label={t('Gerät suchen')} bind:value={query} />
		<div class="hits">
			{#each hits as d (d.id)}<button class="line" onclick={() => take(d.id)}><span class="grow"><b class="cut">{d.name}</b><small class="cut">{d.sub}</small></span></button>
			{:else}<small>{t('Nichts gefunden')}</small>{/each}
		</div>
	{/if}
</section>

{#if chosen && !type}<small role="status">{t('Wähle oben noch die Karte, dann siehst du die Datei.')}</small>{/if}
{#if chosen && made && report}
	{#if cardDef(type)?.pick}<small role="status">{found.length ? t('Das findet die Karte schon selbst: {names}.', { names: found.join(', ') }) : t('Die Karte findet an diesem Gerät noch nichts von selbst.')}</small>{/if}
	<section>
		<b>{t('Was fehlt oder ist falsch?')}</b>
		<textarea class="field" rows="3" maxlength="1000" placeholder={t('z. B. Die Restzeit wird nicht angezeigt')} aria-label={t('Was fehlt oder ist falsch?')} bind:value={note}></textarea>
		<small>{t('Dieser Text kommt unverändert in die Datei.')}</small>
	</section>
	{#if made.unsure.length}
		<section>
			<b>{t('Unbekannte Wörter')}</b>
			<small>{t('Diese Wörter fehlen in der Datei, es könnten ja Namen sein. Tippe die an, die nichts Privates verraten, das hilft beim Erkennen.')}</small>
			<div class="chips">{#each made.unsure as word (word)}<button type="button" class={['chip', { on: allow.has(word) }]} aria-pressed={allow.has(word)} onclick={() => (allow = flip(allow, word))}>{word}</button>{/each}</div>
		</section>
	{/if}
	<section>
		<b>{t('Was in die Datei kommt')}</b>
		<small>{[report.brand, report.model].filter(Boolean).join(' · ')}{report.brand || report.model ? ' · ' : ''}{t('{n} von {all} Sensoren', { n: report.entities.length, all: chosen.ids.length })}</small>
		<div class="hits rows">
			{#each chosen.ids as id (id)}
				{const on = $derived(!left.has(id))}
				<button class={['line', { off: !on }]} aria-pressed={on} onclick={() => (left = flip(left, id))}><Icon name={on ? 'mdi:checkbox-marked-outline' : 'mdi:checkbox-blank-outline'} /><span class="grow"><b class="cut">{nameOf(ha.get(id), id)}</b><small class="cut">{made.names.get(id)}</small></span></button>
			{/each}
		</div>
		<small>{t('Oben steht dein Name, darunter das, was in der Datei steht. Antippen lässt einen Sensor weg.')}</small>
	</section>
	<button class="btn show" aria-expanded={all} onclick={() => (all = !all)}><Icon name={all ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />{t('Ganze Datei ansehen')}</button>
	{#if all}<textarea class="field whole" readonly rows="12" aria-label={t('Ganze Datei ansehen')} bind:this={box} value={text}></textarea>{/if}
	{#if error}<small class="bad" role="alert">{error}</small>{/if}
	<div class="flex end"><button class="btn primary" disabled={!report.entities.length} onclick={save}><Icon name="mdi:download" size={18} />{t('Datei speichern')}</button><button class="btn" disabled={!report.entities.length} onclick={copy}><Icon name="mdi:content-copy" size={18} />{t('Kopieren')}</button>
		{#if repository}<a class="btn" href={issueUrl('geraet')} target="_blank" rel="noopener noreferrer"><Icon name="mdi:open-in-new" size={18} />{t('Meldeseite öffnen')}</a>{/if}</div>
	{#if repository}<small>{t('Speichere die Datei und zieh sie dort in das Formular. Dafür brauchst du ein Konto bei GitHub, und die Meldung ist öffentlich.')}</small>{/if}
{/if}

<style>
	p {
		margin: 0;
	}
	section,
	.hits {
		display: grid;
		gap: 8px;
	}
	.safe {
		align-items: flex-start;
	}
	.hits {
		gap: 2px;
		max-height: 300px;
		overflow-y: auto;
	}
	.grow > * {
		display: block;
	}
	.off {
		opacity: 0.5;
	}
	.chips,
	.end {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.show {
		justify-self: start;
	}
	.whole {
		font: 12px/1.5 ui-monospace, monospace;
		min-height: 240px;
		white-space: pre;
		overflow: auto;
	}
	.bad {
		color: var(--warn);
	}
</style>
