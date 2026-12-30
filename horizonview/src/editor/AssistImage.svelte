<script lang="ts">
	import { app } from '$lib/app.svelte';
	import type { AssistConfig } from '$lib/assist/assist';
	import { assist } from '$lib/assist/assist.svelte';
	import { measure } from '$lib/assist/own';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { shrink } from '$lib/images';
	import Cutout from '$lib/particles/Cutout.svelte';
	import { loadPicture } from '$lib/particles/model';
	import { keep } from '$lib/particles/save';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import ImageInput from './ImageInput.svelte';
	/** Eigenes Bild als Gestalt: hochladen oder auswählen, dann das Motiv freistellen */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const own = $derived(config as AssistConfig);
	let cutting = $state(false);
	let busy = $state(false);
	$effect(() => {
		assist.cutting = cutting;
		return () => (assist.cutting = false);
	});

	function pick(image: string | undefined, typing = false) {
		cutting = false;
		change((c) => {
			delete c.cut;
			if (image) c.image = image;
			else delete c.image;
		}, typing ? 'image' : undefined);
		// Hat es noch einen Hintergrund, geht es gleich mit dem Freistellen weiter
		if (image && !typing) void loadPicture(image).then((p) => own.image === image && !own.cut && (cutting = !measure(p).clear), () => {});
	}
	async function upload(file: File | undefined) {
		if (!file) return;
		busy = true;
		try {
			pick(await keep(file.name, await shrink(file)));
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			busy = false;
		}
	}
</script>

{#if own.image && cutting}
	<small>{t('Stelle dein Motiv frei, damit nur das auf dem Fenster sitzt. Mit „Ganzes Bild“ und „Fertig“ bleibt der Hintergrund.')}</small>
	<Cutout image={own.image} cut={own.cut} onset={(cut) => change((c) => { if (cut) c.cut = cut; else delete c.cut; })} onclose={() => (cutting = false)} />
{:else}
	<small>{t('Dein Haustier, ein Maskottchen oder ein Logo: Es entsteht aus dem Lichtschweif und sitzt auf dem Fenster. Ohne Bild ist es die Katze.')}</small>
	{#if ha.demo}
		{#if own.image}<img src={own.cut || own.image} alt="" />{/if}
		<label class={['btn', { busy }]}><Icon name="mdi:upload" size={18} />{busy ? t('Lädt …') : t('Hochladen')}<input type="file" accept="image/*" disabled={busy} onchange={async (e) => { const el = e.currentTarget; await upload(el.files?.[0]); el.value = ''; }} /></label>
	{:else}
		<ImageInput label={t('Eigenes Bild')} value={own.image} onset={pick} />
	{/if}
	{#if own.image}<button type="button" class="btn" onclick={() => (cutting = true)}><Icon name="mdi:content-cut" size={18} />{own.cut ? t('Motiv ändern') : t('Motiv freistellen')}</button>{/if}
{/if}

<style>
	input {
		display: none;
	}
	img {
		max-width: 100%;
		max-height: 180px;
		justify-self: center;
		object-fit: contain;
	}
</style>
