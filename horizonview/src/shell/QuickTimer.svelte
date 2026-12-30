<script lang="ts">
	/** Schnelltimer aus der Kopfzeile: einmal tippen, läuft */
	import Dial from '$cards/timer/Dial.svelte';
	import Here from '$cards/timer/Here.svelte';
	import { presetMs, quickPresets, type Preset } from '$cards/timer/rows';
	import Running from '$cards/timer/Running.svelte';
	import { begin } from '$cards/timer/timers.svelte';
	import { app } from '$lib/app.svelte';
	import { duration } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { shared } from '$lib/shared/shared.svelte';
	import { unlockSound } from '$lib/shared/sound';
	import Icon from '$lib/ui/Icon.svelte';

	$effect(shared.watch);
	const config = $derived(app.dash?.header ?? {});
	const presets = $derived(quickPresets(config));
	let name = $state('');
	let time = $state({ h: 0, m: 5, s: 0 });
	let busy = $state(false);
	const own = $derived<Preset>({ minutes: time.h * 60 + time.m, seconds: time.s });
	const long = (p: Preset) => (presetMs(p) % 60_000 ? `${Math.floor(presetMs(p) / 60_000)}:${String((presetMs(p) / 1000) % 60).padStart(2, '0')} ${t('Min')}` : duration(presetMs(p) / 60_000));
	async function start(p: Preset) {
		if (busy) return;
		busy = true;
		unlockSound();
		const title = name.trim() || p.name?.trim() || t('Timer {time}', { time: long(p) });
		const begun = await begin(config, { ...p, name: title });
		busy = false;
		if (!begun) return;
		app.panel = undefined;
		app.say(t('„{name}“ läuft', { name: title }));
	}
</script>

<Running {config} />
<input class="field" placeholder={t('Wofür? z. B. Kuchen')} aria-label={t('Name')} maxlength="60" bind:value={name} />
<div class="tiles">
	{#each presets as p, i (i)}
		<button disabled={busy} style:--tone={p.color || 'var(--accent)'} aria-label={t('{name} starten, {time}', { name: p.name || t('Timer'), time: long(p) })} onclick={() => start(p)}>
			{#if p.icon || p.name}<span class="what"><Icon name={p.icon || 'mdi:timer-outline'} size={20} /></span>{/if}
			<b class="cut">{p.name || long(p)}</b>
			{#if p.name}<small>{long(p)}</small>{/if}
		</button>
	{/each}
</div>
<details>
	<summary>{t('Eigene Dauer')}</summary>
	<form onsubmit={(e) => (e.preventDefault(), start(own))}>
		<Dial bind:time />
		<button class="btn primary" disabled={busy || presetMs(own) < 1000}><Icon name="mdi:play" size={18} />{t('Timer starten')}</button>
	</form>
</details>
<Here config={{ sound: shared.tone, volume: shared.loud }} />

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 9px;
	}
	.tiles button {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 2px;
		min-width: 0;
		min-height: 68px;
		padding: 9px;
		border-radius: 18px;
		border: 1px solid var(--line);
		background: var(--box);
	}
	.tiles b {
		max-width: 100%;
		font-size: 16px;
	}
	.what {
		color: var(--tone);
	}
	details {
		padding: 12px 14px;
		border-radius: 16px;
		border: 1px solid var(--line);
	}
	summary {
		cursor: pointer;
		font-weight: 650;
	}
	form {
		display: grid;
		gap: 14px;
		margin-top: 14px;
	}
</style>
