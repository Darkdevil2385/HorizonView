<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { cssText, designVars, type Design } from '$lib/design';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { paint, PALETTES, withTemplate, type Template } from '$lib/layout/transfer';
	import Icon from '$lib/ui/Icon.svelte';

	/** `only`: Angaben, die an dieser Stelle gelten. Ohne: alle. */
	let { value, only, apply }: { value: Design | undefined; only?: string[]; apply: (next: Design | undefined) => void } = $props();
	const own = $derived(app.settings.templates ?? []);
	let name = $state<string>();
	const fits = (d: Design): Design => (only ? Object.fromEntries(Object.entries(d).filter(([k]) => only.includes(k))) : (JSON.parse(JSON.stringify(d)) as Design));
	const put = (d: Design) => {
		const next = fits(d);
		apply(Object.keys(next).length ? next : undefined);
	};
	const same = (a: Design, b: Design | undefined) => {
		const list = (d: Design) => JSON.stringify(Object.entries(fits(d)).sort(([x], [y]) => (x < y ? -1 : 1)));
		return list(a) === list(b ?? {});
	};
	async function save() {
		const text = name?.trim();
		if (!text || !value) return;
		const next = { name: text.slice(0, 40), style: $state.snapshot(value) as Design };
		if (await app.saveTemplates((list) => withTemplate(list, next), t('Vorlage „{name}“ gespeichert', { name: next.name }))) name = undefined;
	}
	function remove(x: Template) {
		if (confirm(t('Vorlage „{name}“ löschen? Karten behalten ihr Aussehen.', { name: x.name }))) void app.saveTemplates((list) => list.filter((y) => y.name !== x.name), t('Vorlage gelöscht'));
	}
	const look = (d: Design) => cssText(designVars({ ...d, size: undefined, pad: undefined }, (p) => ha.url(p) ?? p));
</script>

{#snippet swatch(x: Template, label: string, chosen: boolean, onclick: () => void)}
	<button type="button" class={['swatch', { chosen, clear: x.style.alpha === 0 }]} aria-pressed={chosen} style={look(x.style)} {onclick}><i></i><span class="cut">{label}</span></button>
{/snippet}
<div class="templates">
	<b>{t('Farbvorlagen')}</b>
	<div class="grid">{#each PALETTES as x (x.name)}{@render swatch(x, t(x.name), same(paint(value, x.style), value), () => put(paint(value, x.style)))}{/each}</div>
	{#if own.length}
		<b>{t('Eigene Vorlagen')}</b>
		<div class="grid">
			{#each own as x (x.name)}
				<div class="mine">{@render swatch(x, x.name, same(x.style, value), () => put(x.style))}<button type="button" class="kill" aria-label={t('Vorlage „{name}“ löschen', { name: x.name })} onclick={() => remove(x)}><Icon name="mdi:close" size={14} /></button></div>
			{/each}
		</div>
	{/if}
	{#if name === undefined}
		<button type="button" class="btn" disabled={!value || !Object.keys(value).length} onclick={() => (name = '')}><Icon name="mdi:content-save-outline" size={18} />{t('Als Vorlage speichern')}</button>
	{:else}
		<form class="flex" onsubmit={(e) => (e.preventDefault(), void save())}>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="field grow" maxlength="40" autofocus placeholder={t('Name der Vorlage')} aria-label={t('Name der Vorlage')} bind:value={name} />
			<button class="round on" aria-label={t('Speichern')} disabled={!name.trim()}><Icon name="mdi:check" /></button>
			<button type="button" class="round" aria-label={t('Abbrechen')} onclick={() => (name = undefined)}><Icon name="mdi:close" /></button>
		</form>
	{/if}
</div>

<style>
	.templates {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 9px;
		font-size: 13px;
		margin-bottom: 18px;
	}
	.grid {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(98px, 1fr));
		gap: 8px;
	}
	.swatch {
		width: 100%;
		display: grid;
		gap: 9px;
		padding: 11px;
		text-align: left;
		font-size: 12px;
		font-weight: 650;
		color: var(--fg);
		border-radius: min(var(--round, 16px), 22px);
		border: var(--rim-width, 1px) solid var(--rim, var(--line));
		background: var(--panel, var(--box));
		box-shadow: var(--shadow);
	}
	.swatch i {
		width: 26px;
		height: 7px;
		border-radius: 4px;
		background: var(--accent);
	}
	.clear {
		border: 1px dashed var(--line);
	}
	.chosen {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.mine {
		position: relative;
		min-width: 0;
	}
	.kill {
		position: absolute;
		top: 2px;
		right: 2px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		opacity: 0.75;
	}
	form {
		width: 100%;
	}
</style>
