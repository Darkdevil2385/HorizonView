<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { shrink } from '$lib/images';
	import { t } from '$lib/i18n';
	import Studio from '$lib/particles/Studio.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { DEFAULT_IMAGE, idleMode, imageUrl, media, sameImage, type MediaFile } from './idle';
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();

	let files = $state.raw<MediaFile[]>([]);
	let busy = $state(false);
	const mode = $derived(idleMode(config));
	const picture = $derived(config.picture || DEFAULT_IMAGE);
	const picked = $derived((files.find((f) => f.name === picture) ?? files.find((f) => sameImage(f.name, picture)))?.name);
	const load = async (fresh = false) => (files = await media(fresh));
	void load(true);

	async function upload(list: FileList | null) {
		busy = true;
		try {
			let last = '';
			for (const file of list ?? []) last = (await server.saveMedia(file.name, await shrink(file))).name;
			await load(true);
			if (last && mode === 'single') change((c) => (c.picture = last));
			if (last) app.say(t('Hochgeladen'));
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			busy = false;
		}
	}
	async function remove(name: string) {
		if (!confirm(t('Dieses Bild löschen?'))) return;
		try {
			await server.removeMedia(name);
			if (config.picture === name) change((c) => delete c.picture);
			await load(true);
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
</script>

{#if !ha.demo && app.boot && !app.boot.keys?.tmdb}
	<div class="note"><small>{t('Bilder zu Filmen und Serien, die gerade laufen, gibt es mit einem kostenlosen Schlüssel von TMDB.')}</small><button type="button" class="btn" onclick={() => app.tune('more', 'keys')}><Icon name="mdi:key-outline" size={18} />{t('Schlüssel eintragen')}</button></div>
{/if}
<div class="seg">
	{#each [['rotate', 'Im Wechsel'], ['single', 'Ein Bild'], ['eye', 'Animation'], ['none', 'Ohne']] as const as [id, label] (id)}
		<button type="button" class={{ on: mode === id }} aria-pressed={mode === id} onclick={() => change((c) => (c.idle = id))}>{t(label)}</button>
	{/each}
</div>
<small>{mode === 'eye' ? t('Dein Bild, Text oder Symbol aus leuchtenden Punkten.') : mode === 'none' ? t('Nur ein dunkler Farbverlauf, es werden keine Bilder geladen.') : mode === 'rotate' ? t('{n} Bilder wechseln sich alle 7 Sekunden ab.', { n: files.length }) : t('Tippe auf das Bild, das du sehen möchtest.')}</small>
{#if mode === 'eye'}<Studio {config} {change} />{/if}
{#if mode === 'rotate' || mode === 'single'}
<div class="images">
	{#each files as f (f.name)}
		<div class={['image', { sel: mode === 'single' && picked === f.name }]}>
			<button type="button" aria-label={f.name} title={f.name} disabled={mode === 'rotate'} aria-pressed={mode === 'single' && picked === f.name} onclick={() => change((c) => (c.picture = f.name))}><img src={imageUrl(f.name)} alt="" loading="lazy" /></button>
			{#if f.own}<button type="button" class="round s" aria-label={t('Löschen')} onclick={() => remove(f.name)}><Icon name="mdi:trash-can-outline" /></button>{/if}
		</div>
	{/each}
</div>
{/if}
{#if mode === 'single'}<input class="field" aria-label={t('Eigene Adresse')} placeholder={t('oder eine Adresse, z. B. /local/kino.jpg')} value={String(config.picture ?? '').includes('/') ? config.picture : ''} onchange={(e) => { const v = e.currentTarget.value.trim(); change((c) => (v ? (c.picture = v) : delete c.picture)); }} />{/if}
{#if !ha.demo && (mode === 'rotate' || mode === 'single')}<label class={['btn', { busy }]}><Icon name="mdi:upload" size={18} />{busy ? t('Lädt …') : t('Bilder hochladen')}<input type="file" accept="image/*" multiple disabled={busy} onchange={async (e) => { const el = e.currentTarget; await upload(el.files); el.value = ''; }} /></label>{/if}

<style>
	.note {
		display: grid;
		gap: 8px;
		justify-items: start;
	}
	.images {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		grid-auto-rows: max-content;
		gap: 7px;
		max-height: 250px;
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
		opacity: 1;
	}
	.sel {
		outline: 3px solid var(--accent);
	}
	img {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		display: block;
	}
	.round {
		position: absolute;
		top: 3px;
		right: 3px;
		width: 26px;
		height: 26px;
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
		opacity: 0;
		cursor: pointer;
	}
</style>
