<script lang="ts">
	/** Durchsage schreiben und abschicken */
	import { announce } from '$lib/announce/announce.svelte';
	import { MAX_ANNOUNCE } from '$lib/announce/announce';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { unlockSound } from '$lib/shared/sound';
	import Icon from '$lib/ui/Icon.svelte';
	let text = $state('');
	let to = $state<string[]>([]);
	let busy = $state(false);
	const own = $derived((announce.config.phrases ?? []).map((p) => p.text?.trim() ?? '').filter(Boolean));
	const phrases = $derived(own.length ? own : [t('Das Essen ist fertig'), t('Bitte kommt mal'), t('Wir wollen los')]);
	async function send() {
		if (!text.trim() || busy) return;
		busy = true;
		unlockSound();
		const sent = await announce.send(text, to);
		busy = false;
		if (!sent) return;
		app.panel = undefined;
		app.say(t('Durchsage ist raus'));
	}
</script>

{#if !announce.on}
	<div class="empty"><Icon name="mdi:bullhorn-outline" />{t('Durchsagen sind ausgeschaltet.')}</div>
	{#if ha.isAdmin}<button class="btn" onclick={() => (app.panel = { kind: 'settings', page: 'announce' })}><Icon name="mdi:cog-outline" size={18} />{t('Einstellungen')}</button>{/if}
{:else}
	<form onsubmit={(e) => (e.preventDefault(), send())}>
		<textarea class="field" rows="3" maxlength={MAX_ANNOUNCE} placeholder={t('Was möchtest du sagen?')} aria-label={t('Durchsage')} bind:value={text} onkeydown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}></textarea>
		<div class="chips">{#each phrases as p, i (i)}<button type="button" class={['chip', { on: text === p }]} aria-pressed={text === p} onclick={() => (text = p)}>{p}</button>{/each}</div>
		{#if app.list.length > 1}
			<small>{t('Wo')}</small>
			<div class="chips">
				<button type="button" class={['chip', { on: !to.length }]} aria-pressed={!to.length} onclick={() => (to = [])}>{t('Überall')}</button>
				{#each app.list as d (d.id)}<button type="button" class={['chip', { on: to.includes(d.id) }]} aria-pressed={to.includes(d.id)} onclick={() => (to = to.includes(d.id) ? to.filter((x) => x !== d.id) : [...to, d.id])}>{d.name}</button>{/each}
			</div>
		{/if}
		<button class="btn primary" disabled={!text.trim() || busy}><Icon name="mdi:bullhorn-outline" size={18} />{t('Jetzt durchsagen')}</button>
	</form>
	<small>{t('Erscheint auf allen anderen Geräten, auf denen HorizonView gerade offen ist.')}</small>
{/if}

<style>
	form {
		display: grid;
		gap: 12px;
	}
	textarea {
		font-size: 18px;
		resize: vertical;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip {
		padding: 9px 14px;
		font-size: 13px;
		white-space: normal;
		text-align: left;
	}
</style>
