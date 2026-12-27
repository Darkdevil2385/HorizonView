<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import type { HassEntity } from 'home-assistant-js-websocket';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, isGone, isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Eine Zeile je Gerät: Schaltbares schaltet, Auswahl und Regler lassen sich direkt verstellen, Werte öffnen ihre Einzelheiten */
	let { id, name, icon, word = (v: string) => v, last, send = (_, run) => run() }: { id: string; name?: string; icon?: string; word?: (option: string) => string; /** Ersatz, solange das Gerät nicht antwortet */ last?: HassEntity; /** eigener Weg für Befehle */ send?: (label: string, run: () => Promise<unknown>) => unknown } = $props();
	const e = $derived(last ?? ha.get(id));
	const domain = $derived(domainOf(id));
	const label = $derived(name || nameOf(e, id));
	const target = $derived({ entity_id: id });
	const options = $derived((e?.attributes.options ?? []) as string[]);
	const short = $derived(options.length < 6 && options.map(word).join('').length < 34);
</script>

{#snippet title()}{#if icon}<Icon name={icon} size={20} />{/if}<span class="grow">{label}</span>{/snippet}

{#if ['switch', 'input_boolean', 'light', 'fan'].includes(domain)}
	<div class="line">{@render title()}<Switch on={isOn(e)} {label} disabled={isGone(e)} onchange={() => send(label, async () => app.toggle(id))} /></div>
{:else if domain === 'select' || domain === 'input_select'}
	<div class={['line', { stacked: short }]}>
		{@render title()}
		{#if short}
			<div class="seg">{#each options as o (o)}<button class={{ on: e?.state === o }} disabled={e?.state === 'unavailable'} onclick={() => send(`${label}: ${word(o)}`, () => app.call(`${domain}.select_option`, { option: o }, target))}>{word(o)}</button>{/each}</div>
		{:else}
			<Select {label} value={e?.state} disabled={e?.state === 'unavailable'} options={options.map((o) => [o, word(o)] as const)} onchange={(option) => send(`${label}: ${word(option)}`, () => app.call(`${domain}.select_option`, { option }, target))} />
		{/if}
	</div>
{:else if domain === 'number' || domain === 'input_number'}
	<div class="line stacked">
		<div class="between">{@render title()}<b>{stateText(e)}</b></div>
		<Slider value={isGone(e) ? undefined : Number.parseFloat(e!.state)} min={e?.attributes.min ?? 0} max={e?.attributes.max ?? 100} step={e?.attributes.step ?? 1} disabled={isGone(e)} {label} onset={(v) => send(`${label}: ${v}`, () => app.call(`${domain}.set_value`, { value: v }, target))} />
	</div>
{:else if ['button', 'input_button', 'scene', 'script'].includes(domain)}
	<div class="line">{@render title()}<button class="btn" disabled={e?.state === 'unavailable'} onclick={() => send(label, async () => app.toggle(id))}>{t('Ausführen')}</button></div>
{:else}
	<button class="line" onclick={() => app.details(id)}>{@render title()}<b class="value">{stateText(e)}</b></button>
{/if}

<style>
	.stacked {
		display: grid;
		gap: 8px;
	}
	.line :global(.select) {
		width: 55%;
	}
	.value {
		text-align: right;
		overflow-wrap: anywhere;
	}
</style>
