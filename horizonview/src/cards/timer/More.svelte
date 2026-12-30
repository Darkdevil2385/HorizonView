<script lang="ts">
	import { t } from '$lib/i18n';
	import { shared } from '$lib/shared/shared.svelte';
	import { unlockSound } from '$lib/shared/sound';
	import { app } from '$lib/app.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Dial from './Dial.svelte';
	import Here from './Here.svelte';
	import Running from './Running.svelte';
	import { begin } from './timers.svelte';

	/** Timer mit eigener Dauer stellen */
	let { config }: { config: Config } = $props();
	$effect(shared.watch);
	let name = $state('');
	let time = $state({ h: 0, m: 5, s: 0 });
	const minutes = $derived(time.h * 60 + time.m);
	const fine = $derived(minutes * 60 + time.s > 0);
	async function start(e: SubmitEvent) {
		e.preventDefault();
		unlockSound();
		if (fine && (await begin(config, { name, minutes, seconds: time.s }))) app.panel = undefined;
	}
</script>

<form class="glass sheet" onsubmit={start}>
	<input class="field" placeholder={t('Wofür? z. B. Kuchen')} aria-label={t('Name')} maxlength="60" bind:value={name} />
	<Dial bind:time />
	<div class="quick">{#each [1, 3, 5, 10, 15, 20, 30, 45, 60, 90] as n (n)}<button type="button" class={['chip', { on: minutes === n && !time.s }]} aria-pressed={minutes === n && !time.s} onclick={() => (time = { h: Math.floor(n / 60), m: n % 60, s: 0 })}>{n} {t('Min')}</button>{/each}</div>
	<button class="btn primary" disabled={!fine}><Icon name="mdi:play" size={18} />{t('Timer starten')}</button>
</form>
<Running {config} />
<Here {config} />

<style>
	form {
		font-size: 13px;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 7px;
	}
</style>
