<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { addressOf, FOLDER, shrink, titleOf, uploaded } from '$lib/images';
	import type { Crop as Part } from '$lib/crop';
	import Icon from '$lib/ui/Icon.svelte';
	import Portrait from '$lib/ui/Portrait.svelte';
	import Crop from './Crop.svelte';

	/** Bild hochladen, ein schon hochgeladenes wählen oder eine Adresse eingeben */
	let { value, label, placeholder, onset, round, other, crop, oncrop }: { value?: string; label: string; placeholder?: string; onset: (value: string | undefined, typing?: boolean) => void; /** Bild einer Person: im Kreis zeigen, der Ausschnitt lässt sich wählen */ round?: boolean; /** Ohne eigenes Bild ist dieses zu sehen */ other?: string; crop?: unknown; oncrop?: (crop: Part | undefined) => void } = $props();
	let open = $state(false);
	let busy = $state(false);
	let broken = $state('');
	let names = $state.raw<string[]>([]);
	/** Schablone offen */
	let cropping = $state(false);
	const shown = $derived(value || (round ? other : undefined));
	const own = $derived(Boolean(value?.startsWith(FOLDER)));
	const load = async () => (names = await uploaded().catch(() => []));
	const toggle = () => ((open = !open), open && void load());

	async function upload(file: File | undefined) {
		if (!file) return;
		busy = true;
		try {
			onset(addressOf((await server.saveImage(file.name, await shrink(file))).name));
			broken = '';
			cropping = Boolean(round);
			if (open) await load();
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			busy = false;
		}
	}
	async function remove(name: string) {
		if (!confirm(t('Dieses Bild löschen? Karten, die es benutzen, zeigen es dann nicht mehr.'))) return;
		try {
			await server.removeImage(name);
			if (value === addressOf(name)) onset(undefined);
			await load();
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
</script>

<div class="picker">
	{#if round && shown && cropping}
		{#key shown}<Crop src={ha.url(shown)!} {crop} onset={(c) => oncrop?.(c)} onclose={() => (cropping = false)} />{/key}
	{:else if round && shown && broken !== shown}
		<div class="now">
			<button type="button" class="face" aria-label={t('Ausschnitt wählen')} onclick={() => (cropping = true)}><Portrait src={ha.url(shown)!} {crop} onerror={() => (broken = shown)} /></button>
			{#if value}<button type="button" class="round s" aria-label={t('Bild entfernen')} onclick={() => onset(undefined)}><Icon name="mdi:close" /></button>{/if}
		</div>
		<button type="button" class="btn" onclick={() => (cropping = true)}><Icon name="mdi:crop" size={18} />{t('Ausschnitt wählen')}</button>
	{:else if value}
		<div class="now">
			{#if broken === value}<span class="empty"><Icon name="mdi:image-broken-variant" />{t('Bild nicht gefunden')}</span>{:else}<img src={ha.url(value)} alt={label} onerror={() => (broken = value!)} />{/if}
			<button type="button" class="round s" aria-label={t('Bild entfernen')} onclick={() => onset(undefined)}><Icon name="mdi:close" /></button>
		</div>
	{/if}
	<div class="two">
		{#if !ha.demo}<label class={['btn', { busy }]}><Icon name="mdi:upload" size={18} />{busy ? t('Lädt …') : t('Hochladen')}<input type="file" accept="image/*" aria-label={t('{name}: Bild hochladen', { name: label })} disabled={busy} onchange={async (e) => { const el = e.currentTarget; await upload(el.files?.[0]); el.value = ''; }} /></label>{/if}
		<button type="button" class="btn" aria-expanded={open} onclick={toggle}><Icon name="mdi:image-multiple-outline" size={18} />{t('Auswählen')}</button>
	</div>
	{#if open}
		{#if names.length}
			<div class="images">
				{#each names as n (n)}
					<div class={['image', { sel: value === addressOf(n) }]}>
						<button type="button" title={titleOf(n)} aria-label={titleOf(n)} aria-pressed={value === addressOf(n)} onclick={() => (onset(addressOf(n)), (cropping = Boolean(round)))}><img src={ha.url(addressOf(n))} alt="" loading="lazy" /></button>
						<button type="button" class="round s" aria-label={t('Löschen')} onclick={() => remove(n)}><Icon name="mdi:trash-can-outline" /></button>
					</div>
				{/each}
			</div>
		{:else}<small>{t('Noch keine Bilder hochgeladen.')}</small>{/if}
		<small>{t('Oder eine Adresse. Dateien im Ordner „www“ von Home Assistant heißen hier /local/…')}</small>
		<input class="field" aria-label={t('{name}: Adresse', { name: label })} {placeholder} value={own ? '' : (value ?? '')} oninput={(e) => onset(e.currentTarget.value.trim() || undefined, true)} />
	{/if}
</div>

<style>
	.picker {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}
	.now {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 60px;
		border-radius: 14px;
		overflow: hidden;
		background: var(--box);
	}
	.now img {
		max-width: 100%;
		max-height: 150px;
		object-fit: contain;
	}
	.face {
		position: relative;
		width: 120px;
		height: 120px;
		margin: 10px;
		border-radius: 50%;
		background: linear-gradient(var(--box), var(--box)) var(--sheet);
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: 8px;
	}
	.images {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		gap: 7px;
		max-height: 230px;
		overflow-y: auto;
		padding: 2px;
	}
	.image {
		position: relative;
		border-radius: 10px;
		overflow: hidden;
		background: var(--box);
	}
	.image > button:first-child {
		display: block;
		width: 100%;
	}
	.image img {
		display: block;
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: contain;
	}
	.sel {
		outline: 3px solid var(--accent);
	}
	.round {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 28px;
		height: 28px;
		font-size: 15px;
		background: #121822d0;
		color: #fff;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	.busy {
		opacity: 0.6;
	}
	label input {
		position: absolute;
		inset: 0;
		width: 100%;
		opacity: 0;
		cursor: pointer;
	}
</style>
