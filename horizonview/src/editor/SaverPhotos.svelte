<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { addressOf, shrink, titleOf, uploaded } from '$lib/images';
	import { browse } from '$lib/photos';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	/** Woher die Fotos des Bildschirmschoners kommen */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const SOURCES = [['', 'Keine, nur schwarz'], ['own', 'Hochgeladene Bilder'], ['folder', 'Ordner aus Home Assistant'], ['media', 'Bilder des Mediaplayers']] as const;
	const chosen = $derived((config.images ?? []) as string[]);
	let names = $state.raw<string[]>([]);
	let busy = $state(false);
	const load = async () => (names = await uploaded().catch(() => []));
	$effect(() => {
		if (config.photos === 'own') void load();
	});
	async function upload(files: FileList | null) {
		busy = true;
		const added: string[] = [];
		try {
			for (const file of files ?? []) added.push(addressOf((await server.saveImage(file.name, await shrink(file))).name));
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			if (added.length) change((c) => (c.images = [...(c.images ?? []), ...added]));
			await load();
			busy = false;
		}
	}
	const flip = (address: string) => change((c) => (c.images = chosen.includes(address) ? chosen.filter((x) => x !== address) : [...chosen, address]));

	type Folder = { id: string; title: string };
	let path = $state.raw<Folder[]>([]);
	let here = $state.raw<{ folders: Folder[]; images: number }>();
	let failed = $state(false);
	let open = $state(false);
	async function enter(next: Folder[]) {
		path = next;
		here = undefined;
		failed = false;
		try {
			const found = await browse(next.at(-1)?.id);
			if (path === next) here = { folders: found.folders.map((f) => ({ id: f.media_content_id, title: f.title })), images: found.images.length };
		} catch {
			if (path === next) failed = true;
		}
	}
	const take = (f: Folder) => (change((c) => ((c.folder = f.id), (c.folderName = f.title))), (open = false));
</script>

<Select label={t('Fotos')} value={config.photos ?? ''} options={SOURCES.map(([id, label]) => [id, t(label)] as const)} onchange={(v) => change((c) => { if (v) c.photos = v; else delete c.photos; })} />
{#if config.photos === 'own'}
	{#if !ha.demo}<label class={['btn', { busy }]}><Icon name="mdi:upload" size={18} />{busy ? t('Lädt …') : t('Bilder hochladen')}<input type="file" accept="image/*" multiple disabled={busy} onchange={async (e) => { const el = e.currentTarget; await upload(el.files); el.value = ''; }} /></label>{/if}
	{#if names.length}
		<small>{t('Antippen wählt aus. {n} ausgewählt.', { n: chosen.length })}</small>
		<div class="images">{#each names as n (n)}<button type="button" class={{ sel: chosen.includes(addressOf(n)) }} aria-label={titleOf(n)} aria-pressed={chosen.includes(addressOf(n))} onclick={() => flip(addressOf(n))}><img src={ha.url(addressOf(n))} alt="" loading="lazy" /></button>{/each}</div>
	{:else}<small>{t('Noch keine Bilder hochgeladen.')}</small>{/if}
{:else if config.photos === 'folder'}
	<button type="button" class="btn" aria-expanded={open} onclick={() => ((open = !open), open && void enter([]))}><Icon name="mdi:folder-image" size={18} />{config.folder ? (config.folderName ?? config.folder) : t('Ordner wählen')}</button>
	{#if open}
		<div class="box">
			{#if path.length}<button type="button" class="line" onclick={() => enter(path.slice(0, -1))}><Icon name="mdi:arrow-left" size={19} /><b class="cut">{path.at(-1)!.title}</b></button>{/if}
			{#if failed}<small>{t('Dieser Ordner lässt sich nicht öffnen.')}</small>
			{:else if !here}<small>{t('Lädt …')}</small>
			{:else}
				{#each here.folders as f (f.id)}<button type="button" class="line" onclick={() => enter([...path, f])}><Icon name="mdi:folder-outline" size={19} /><span class="grow cut">{f.title}</span><Icon name="mdi:chevron-right" size={18} /></button>{/each}
				{#if path.length}<button type="button" class="btn primary" onclick={() => take(path.at(-1)!)}>{t('Diesen Ordner nehmen')}</button>{/if}
				<small>{path.length ? t('Bilder in diesem Ordner: {n}. Unterordner zählen mit.', { n: here.images }) : t('Eigene Fotos legst du in Home Assistant unter Medien ab.')}</small>
			{/if}
		</div>
	{/if}
{/if}

<style>
	.images {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
		gap: 7px;
		max-height: 240px;
		overflow-y: auto;
		padding: 3px;
	}
	.images button {
		border-radius: 10px;
		overflow: hidden;
		background: var(--box);
		opacity: 0.6;
	}
	.images .sel {
		opacity: 1;
		outline: 3px solid var(--accent);
	}
	img {
		display: block;
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
	}
	.box {
		display: grid;
		gap: 6px;
		padding: 10px 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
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
