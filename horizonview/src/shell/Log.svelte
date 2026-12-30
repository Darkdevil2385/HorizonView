<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { relative } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { locate, loginFacts, partOf, type LogEntry, type LogPlace } from '$lib/notices';
	import Icon from '$lib/ui/Icon.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { untrack } from 'svelte';

	/** Protokoll von Home Assistant. `place`: diese Stelle aufklappen und zeigen */
	let { place }: { place?: LogPlace } = $props();
	let entries = $state.raw<LogEntry[]>();
	let failed = $state(false);
	let show = $state('');
	let open = $state.raw<number[]>([]);
	let target = $state.raw<{ entry: number; line: number }>();
	let missed = $state(false);
	const BAD = ['ERROR', 'CRITICAL', 'FATAL'];
	const levelOf = (e: LogEntry) => (BAD.includes(e.level) ? 'bad' : e.level === 'WARNING' ? 'warn' : 'info');
	const seen = $derived((entries ?? []).map((e, i) => ({ e, i, level: levelOf(e) })).filter((x) => !show || x.level === show));

	async function load(first = false) {
		failed = false;
		try {
			const list = await ha.send<LogEntry[]>({ type: 'system_log/list' });
			entries = list.toSorted((a, b) => b.timestamp - a.timestamp);
			target = first ? locate(entries, place) : undefined;
			missed = first && Boolean(place) && !target;
			open = target ? [target.entry] : [];
		} catch {
			failed = true;
		}
	}
	$effect(() => untrack(() => void load(true)));
	const toggle = (i: number) => (open = open.includes(i) ? open.filter((x) => x !== i) : [...open, i]);
	/** Hinrollen, sobald der Eintrag da ist */
	const reveal = (wanted: boolean) => (el: HTMLElement) => {
		if (wanted) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
	};
</script>

{#if failed}
	<div class="empty"><Icon name="mdi:text-box-remove-outline" />{t('Das Protokoll ließ sich nicht laden.')}<button class="btn" onclick={() => load(true)}>{t('Nochmal versuchen')}</button></div>
{:else if !entries}
	<div class="empty"><Icon name="mdi:text-box-outline" />{t('Wird geladen …')}</div>
{:else}
	{#if missed}<p class="note"><Icon name="mdi:information-outline" size={18} />{t('Dieser Eintrag steht nicht mehr im Protokoll. Home Assistant leert es bei jedem Neustart.')}</p>{/if}
	<div class="between"><Tabs tabs={[['', t('Alle')], ['bad', t('Nur Fehler')], ['warn', t('Nur Warnungen')]]} bind:value={show} /><button class="round s" aria-label={t('Neu laden')} title={t('Neu laden')} onclick={() => load()}><Icon name="mdi:refresh" /></button></div>
	<ul>
		{#each seen as { e, i, level } (i)}
			{const wide = $derived(open.includes(i))}
			{const mine = $derived(target?.entry === i ? target.line : -1)}
			{const facts = $derived(loginFacts(e.message[mine] ?? e.message.at(-1) ?? ''))}
			<li class={[level, { mine: mine >= 0 }]} {@attach reveal(mine >= 0)}>
				<button class="head" aria-expanded={wide} onclick={() => toggle(i)}>
					<i></i>
					<span class="grow"><b class="cut">{partOf(e.name)}</b>{#if !wide}<span class="short">{e.message.at(-1)}</span>{/if}</span>
					<small>{relative(new Date(e.timestamp * 1000), app.now)}{#if (e.count ?? 1) > 1}<br />{t('{n}-mal', { n: e.count! })}{/if}</small>
				</button>
				{#if wide}
					{#if facts.length}<dl>{#each facts as [label, value] (label)}<dt>{label}</dt><dd>{value}</dd>{/each}</dl>{/if}
					{#each e.message.toReversed() as m, k (k)}<pre class={{ hit: e.message.length - 1 - k === mine }}>{m}</pre>{/each}
					{#if e.exception}<details><summary>{t('Technische Einzelheiten')}</summary><pre>{e.exception}</pre></details>{/if}
					<small class="where">{e.name}{#if e.source}{' · '}{e.source.join(':')}{/if}{#if e.first_occurred && (e.count ?? 1) > 1}{' · '}{t('Zuerst {time}', { time: relative(new Date(e.first_occurred * 1000), app.now) })}{/if}</small>
				{/if}
			</li>
		{:else}<li class="empty"><Icon name="mdi:check-circle-outline" />{t('Hier steht nichts.')}</li>{/each}
	</ul>
{/if}

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 7px;
	}
	li {
		--tone: var(--accent);
		padding: 9px 12px;
		border: 1px solid transparent;
		border-radius: 16px;
		background: var(--box);
	}
	.warn {
		--tone: #f59e0b;
	}
	.bad {
		--tone: #e5484d;
	}
	.mine {
		border-color: var(--tone);
		background: color-mix(in srgb, var(--tone) 13%, var(--box));
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		width: 100%;
		text-align: start;
	}
	.head i {
		flex: none;
		width: 9px;
		height: 9px;
		margin-top: 6px;
		border-radius: 50%;
		background: var(--tone);
	}
	.head .grow {
		min-width: 0;
	}
	.head small {
		flex: none;
		text-align: end;
	}
	.short {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		overflow-wrap: anywhere;
		font-size: 12.5px;
		opacity: 0.8;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 5px 13px;
		margin: 10px 0;
		font-size: 13px;
	}
	dt {
		opacity: 0.7;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	pre {
		margin: 7px 0 0;
		padding: 9px 11px;
		border-radius: 11px;
		background: var(--box);
		font: 11.5px/1.5 ui-monospace, monospace;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.hit {
		box-shadow: inset 3px 0 var(--tone);
	}
	summary {
		margin-top: 8px;
		cursor: pointer;
		font-size: 13px;
	}
	.where {
		display: block;
		margin-top: 8px;
		overflow-wrap: anywhere;
	}
	.note {
		display: flex;
		gap: 8px;
		margin: 0;
		font-size: 13px;
	}
	@media (max-width: 480px) {
		dl {
			grid-template-columns: minmax(0, 1fr);
			gap: 1px;
		}
		dd {
			margin-bottom: 6px;
		}
	}
</style>
