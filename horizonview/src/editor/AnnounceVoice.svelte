<script lang="ts">
	import { announce } from '$lib/announce/announce.svelte';
	import { languageOf, voiceFor, type Voice } from '$lib/announce/announce';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { unlockSound } from '$lib/shared/sound';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	/** Stimme aussuchen und anhören */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	let voices = $state.raw<Voice[]>();
	$effect(() => void announce.listVoices().then((v) => (voices = v)));
	const say = (v: Voice) => v.name || nameOf(ha.get(v.engine_id), v.engine_id);
	const first = $derived(voices && voiceFor(voices, undefined, app.language));
	const options = $derived([['', first ? t('Automatisch ({name})', { name: say(first) }) : t('Automatisch')], ...(voices ?? []).filter((v) => !v.deprecated && languageOf(v, app.language)).map((v) => [v.engine_id, say(v)] as [string, string]), ['text', t('Nicht vorlesen, nur zeigen')]] as [string, string][]);
</script>

<Select value={config.voice ?? ''} label={t('Stimme')} {options} onchange={(v) => change((c) => { if (v) c.voice = v; else delete c.voice; }, 'voice')} />
{#if voices && !first && !ha.demo}<small>{t('Home Assistant hat noch keine Stimme für deine Sprache. Lege dort die Integration „Piper“ oder „Google Translate Text-to-Speech“ an. Bis dahin erscheint nur der Text.')}</small>{/if}
<button type="button" class="btn" onclick={() => (unlockSound(), setTimeout(() => announce.test(t('So klingt eine Durchsage.')), 120))}><Icon name="mdi:play-circle-outline" size={18} />{t('Hier ausprobieren')}</button>
