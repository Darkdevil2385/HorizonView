<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { issueUrl, repository } from '$lib/project';
	import { filled } from '$lib/trouble/clean';
	import { trouble } from '$lib/trouble/trouble.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	/** Kleines Fenster zu einem Fehler. Es liegt außerhalb der Seite und geht auch dann noch, wenn sie leer bleibt. */
	const x = $derived(trouble.open);
	const made = $derived(x && untrack(() => trouble.text(x)));
	let was = $state('');
	let technik = $derived(made?.technik ?? '');
	let touched = $state(false);
	let manual = $state(false);
	let box = $state<HTMLTextAreaElement>();
	const link = $derived(made ? filled(issueUrl('fehler'), { title: made.title, version: app.boot?.version ?? '', was: was.trim(), geraet: made.geraet, technik }) : '');
	const similar = $derived(made && /github\.com/.test(repository) ? `${repository}/issues?q=${encodeURIComponent(`is:issue ${made.title.replace(/[^\p{L}\d .]+/gu, ' ').trim().split(/\s+/).slice(0, 8).join(' ')}`)}` : '');
	const key = $derived(x?.key);
	$effect(() => {
		void key;
		[was, touched, manual] = ['', false, false];
	});
	$effect(() => {
		// An der Wand soll es nicht stehen bleiben, wenn niemand hinsieht
		if (!key || touched) return;
		const timer = setTimeout(() => (trouble.open = undefined), 60_000);
		return () => clearTimeout(timer);
	});
	async function copy() {
		try {
			await navigator.clipboard.writeText([was.trim(), technik, made?.geraet].filter(Boolean).join('\n\n'));
			app.say(t('Kopiert'));
		} catch {
			// Ohne https erlaubt der Browser das nicht
			manual = true;
			setTimeout(() => box?.select());
		}
	}
</script>

{#if x && made}
	<div class="trouble" role="alertdialog" aria-label={t('Da ist etwas schiefgelaufen')} tabindex="-1" onpointerdown={() => (touched = true)} onfocusin={() => (touched = true)}>
		<div class="between">
			<b class="flex"><Icon name="mdi:bug-outline" size={20} />{t('Da ist etwas schiefgelaufen')}</b>
			<button class="round s" aria-label={t('Schließen')} title={t('Schließen')} onclick={() => (trouble.open = undefined)}><Icon name="mdi:close" /></button>
		</div>
		<p>{x.message}</p>
		{#if x.from}<small>{t('Der Fehler kommt aus „{name}“, das gehört nicht zu HorizonView. Melde ihn am besten dort.', { name: x.from })}</small>{/if}
		{#if touched}
			<label><small>{t('Was hast du gerade gemacht?')}</small><textarea class="field" rows="2" maxlength="1200" bind:value={was} placeholder={t('z. B. Ich habe die Lichtkarte geöffnet')}></textarea></label>
			<details open={manual}>
				<summary>{t('Das steht in der Meldung')}</summary>
				<textarea class="field code" rows="7" spellcheck="false" aria-label={t('Das steht in der Meldung')} bind:this={box} bind:value={technik}></textarea>
				<small>{t('Namen, Geräte und Adressen sind schon entfernt. Du kannst hier alles ändern oder löschen.')}</small>
			</details>
			{#if repository}<small>{t('Es wird nichts von selbst verschickt. GitHub öffnet sich mit dem ausgefüllten Formular, dort schickst du es ab. Dafür brauchst du ein Konto, und die Meldung ist öffentlich.')}</small>{/if}
		{/if}
		<div class="flex end">
			{#if !touched}<button class="btn primary" onclick={() => (touched = true)}><Icon name="mdi:message-alert-outline" size={18} />{t('Ansehen und melden')}</button>
			{:else}
				{#if repository}<a class="btn primary" href={link} target="_blank" rel="noopener noreferrer"><Icon name="mdi:open-in-new" size={18} />{t('Bei GitHub melden')}</a>{/if}
				<button class="btn" onclick={copy}><Icon name="mdi:content-copy" size={18} />{t('Kopieren')}</button>
				{#if similar}<a class="btn" href={similar} target="_blank" rel="noopener noreferrer"><Icon name="mdi:magnify" size={18} />{t('Schon gemeldet?')}</a>{/if}
			{/if}
			<button class="btn" onclick={() => trouble.hush(x)}>{t('Nicht mehr zeigen')}</button>
		</div>
	</div>
{/if}

<style>
	.trouble {
		position: fixed;
		z-index: 58;
		right: calc(16px + env(safe-area-inset-right));
		bottom: calc(16px + env(safe-area-inset-bottom));
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 11px;
		width: min(430px, calc(100vw - 32px));
		max-height: min(640px, calc(100vh - 32px));
		padding: 15px;
		border: 1px solid var(--line);
		border-radius: 20px;
		background: linear-gradient(var(--sheet), var(--sheet)) var(--rail);
		color: var(--fg);
		box-shadow: 0 10px 44px #0007;
		overflow-y: auto;
	}
	.trouble > .between :global(svg) {
		color: var(--warn);
	}
	.trouble .round :global(svg) {
		color: inherit;
	}
	p {
		margin: 0;
		max-height: 5.6em;
		overflow-y: auto;
		overflow-wrap: anywhere;
	}
	label,
	details[open] {
		display: grid;
		gap: 5px;
	}
	summary {
		cursor: pointer;
		font-weight: 650;
	}
	.code {
		font: 11.5px/1.5 ui-monospace, monospace;
		white-space: pre;
		overflow: auto;
	}
	.end {
		flex-wrap: wrap;
	}
</style>
