<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { dayName, relative } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { MAX_TEXT } from '$lib/shared/shared';
	import { shared } from '$lib/shared/shared.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { untrack } from 'svelte';
	import { ink, PAPER, paperOf } from './paper';

	/** Zettel schreiben oder ändern, `tab` ist seine Kennung oder `new` */
	let { config, tab }: { config: Config; tab?: string } = $props();
	$effect(shared.watch);
	const old = untrack(() => shared.notes.find((n) => n.id === tab));
	let text = $state(old?.text ?? '');
	let color = $state(untrack(() => paperOf(old ?? {}, config)));
	let pin = $state(Boolean(old?.pin));
	/** Leer: beim Ändern bleibt die Frist, wie sie ist */
	let days = $state(untrack(() => (old ? '' : String(Number(config.days) || 0))));
	let busy = $state(false);
	const LIFE: [string, string][] = [['0', 'Bleibt'], ['1', 'Nach einem Tag'], ['3', 'Nach 3 Tagen'], ['7', 'Nach einer Woche'], ['30', 'Nach einem Monat']];
	const lives = $derived([...(old?.until ? [['', t('Bis {day}', { day: dayName(new Date(old.until), app.now) })] as [string, string]] : []), ...LIFE.map(([id, name]) => [id, t(name)] as [string, string]), ...(days && !LIFE.some(([id]) => id === days) ? [[days, t('Nach {n} Tagen', { n: days })] as [string, string]] : [])]);
	const colors = $derived(PAPER.includes(color) ? PAPER : [...PAPER, color]);
	const focus = (el: HTMLTextAreaElement) => {
		if (!old) el.focus();
	};
	async function save(e?: Event) {
		e?.preventDefault();
		if (busy || !text.trim()) return;
		busy = true;
		const ok = await shared.change({ do: 'note', id: old?.id, text, board: String(config.board ?? ''), color, by: ha.userName || undefined, pin, ...(days === '' ? {} : { days: Number(days) }) });
		busy = false;
		if (ok) app.panel = undefined;
	}
	async function remove() {
		if (old && confirm(t('Diesen Zettel löschen?')) && (await shared.change({ do: 'unnote', id: old.id }))) app.panel = undefined;
	}
</script>

<form class="glass sheet" onsubmit={save}>
	<textarea class={{ hand: config.font === 'hand' }} style:background={color} style:color={ink(color)} maxlength={MAX_TEXT} rows="6" placeholder={t('Was soll auf dem Zettel stehen?')} aria-label={t('Text')} bind:value={text} onkeydown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()} {@attach focus}></textarea>
	<div class="colors" role="group" aria-label={t('Farbe')}>{#each colors as c, i (c)}<button type="button" class={{ sel: c === color }} style:background={c} aria-label={t('Farbe {n}', { n: i + 1 })} aria-pressed={c === color} onclick={() => (color = c)}></button>{/each}</div>
	<div class="between"><span>{t('Oben anheften')}</span><Switch on={pin} label={t('Oben anheften')} onchange={(on) => (pin = on)} /></div>
	<div class="between"><span>{t('Verschwindet')}</span><span class="life"><Select label={t('Verschwindet')} value={days || (old?.until ? '' : '0')} options={lives} onchange={(v) => (days = v)} /></span></div>
	<div class="flex">
		<button class="btn primary grow" disabled={busy || !text.trim()}><Icon name="mdi:check" size={18} />{old ? t('Speichern') : t('Anpinnen')}</button>
		{#if old}<button type="button" class="btn bad" onclick={remove}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>{/if}
	</div>
	{#if old}<small>{[old.by, relative(new Date(old.at), app.now)].filter(Boolean).join(' · ')}</small>{/if}
</form>
<small>{t('Zettel sieht jeder, der an diesem Home Assistant angemeldet ist.')}</small>

<style>
	form {
		font-size: 13px;
	}
	textarea {
		width: 100%;
		min-height: 150px;
		padding: 15px;
		border: 0;
		border-radius: 5px 5px 20px 5px;
		resize: vertical;
		font-size: 16px;
		line-height: 1.4;
	}
	textarea::placeholder {
		color: inherit;
		opacity: 0.6;
	}
	.hand {
		font-family: 'Segoe Print', 'Bradley Hand', 'Marker Felt', 'Comic Neue', 'Comic Sans MS', cursive;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 9px;
	}
	.colors button {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: 1px solid var(--line);
	}
	.sel {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.life {
		width: 62%;
	}
</style>
