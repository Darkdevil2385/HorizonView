<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';

	/** Eigenes JavaScript und CSS, gilt für alle Dashboards */
	let file = $state<'custom.js' | 'custom.css'>('custom.css');
	let text = $state('');
	let saved = $state('');
	let ready = $state(false);
	$effect(() => {
		const name = file;
		ready = false;
		let stopped = false;
		ha.headers()
			.then((headers) => fetch(`hv/code/${name}`, { cache: 'no-store', headers }))
			.then((r) => (r.ok ? r.text() : Promise.reject(new Error(t('Fehler {n}', { n: r.status })))))
			.then((code) => !stopped && ((text = saved = code), (ready = true)))
			.catch((e) => app.say(e.message, true));
		return () => (stopped = true);
	});
	async function save() {
		try {
			await server.code(file, text);
			saved = text;
			app.say(t('Gespeichert. Nach dem Neuladen gilt es.'));
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
	/** Anfang für ein eigenes Design, erscheint danach unter „Fertige Designs“ */
	const SAMPLE = `/* ${t('Eigenes Design')} */
:root[data-design="mein-design"] {
	--design-name: "${t('Mein Design')}";
	--w-bg: #1d1020;
	--w-left: #5b2350;
	--w-right: #2c1f55;
	--w-bottom: #4a1f33;
	--w-accent: #ff9ecb;
	--w-dots: #ffd1e6 #ff9ecb #b28cff;
}
:root[data-design="mein-design"].light {
	--w-bg: #fdf0f6;
	--w-left: #ffd0e4;
	--w-right: #e3d6ff;
	--w-bottom: #ffe3d2;
	--w-accent: #a3275f;
}
`;
	const pick = (next: typeof file) => next !== file && (text === saved || confirm(t('Ungespeicherte Änderungen verwerfen?'))) && (file = next);
</script>

<small>{t('Für Fortgeschrittene. Macht der Code etwas kaputt, öffne die Adresse mit ?safe=1 am Ende.')}</small>
<div class="seg">{#each [['custom.css', 'CSS'], ['custom.js', 'JavaScript']] as const as [id, label] (id)}<button class={{ on: file === id }} aria-pressed={file === id} onclick={() => pick(id)}>{label}</button>{/each}</div>
<textarea class="field" rows="12" spellcheck="false" aria-label={file} disabled={!ready} bind:value={text}></textarea>
{#if file === 'custom.css' && ready && !text.includes('data-design=')}<button class="btn" onclick={() => (text = text.trim() ? `${text.trimEnd()}\n\n${SAMPLE}` : SAMPLE)}>{t('Vorlage für ein eigenes Design einfügen')}</button>{/if}
<div class="flex"><button class="btn grow" disabled={!ready || text === saved} onclick={save}>{t('Speichern')}</button><button class="btn grow" onclick={() => location.reload()}>{t('Neu laden')}</button></div>

<style>
	textarea {
		font: 12px/1.5 ui-monospace, monospace;
	}
</style>
