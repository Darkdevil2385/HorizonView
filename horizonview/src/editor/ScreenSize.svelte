<script lang="ts">
	import { server } from '$lib/app.svelte';
	import { relative } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { PHONE } from '$lib/layout/zoom';
	import { deviceId, screen } from '$lib/screen.svelte';
	import type { Config, Look } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const now = $derived(config.screen as Look['screen']);
	const here = () => (screen.width > PHONE ? { w: screen.width, h: screen.height } : { w: 1920, h: 1080 });
	/** Die anderen Geräte haben ihre Bildschirme selbst gemeldet */
	const seen = ha.demo
		? Promise.resolve([{ id: 'demo', user: 'Wandtablet', dashboard: 'Wall', w: 1920, h: 1080, at: Date.now() - 300_000 }])
		: server.screens().then((list) => list.filter((s) => s.id !== deviceId)).catch(() => []);
	const same = $derived(now?.w === screen.width && now?.h === screen.height);
	const pick = (fit: string) => change((c) => {
		if (fit) c.screen = { ...here(), ...c.screen, fit };
		else delete c.screen;
	});
	function size(key: 'w' | 'h', el: HTMLInputElement) {
		const value = Math.round(Number(el.value));
		if (value >= 320 && value <= 8000) change((c) => (c.screen[key] = value));
		else el.value = String(now![key]);
	}
</script>

<Select value={now?.fit ?? ''} label={t('Auf anderen Bildschirmen')} options={[['', t('Karten breiten sich aus')], ['auto', t('Automatisch einpassen')], ['whole', t('Zoomen, ganze Seite zeigen')], ['width', t('Zoomen, Breite füllen')]]} onchange={pick} />
{#if now}
	<small>{t('Eingerichtet für')}</small>
	<div class="flex">
		<input class="field" type="number" min="320" max="8000" aria-label={t('Breite des Bildschirms')} value={now.w} onchange={(e) => size('w', e.currentTarget)} /><span>×</span>
		<input class="field" type="number" min="320" max="8000" aria-label={t('Höhe des Bildschirms')} value={now.h} onchange={(e) => size('h', e.currentTarget)} />
	</div>
	{#await seen then list}
		{#if list.length}
			<small>{t('Bildschirme deiner Geräte, zum Auswählen')}</small>
			{#each list as s (s.id)}
				{const on = $derived(s.w === now.w && s.h === now.h)}
				<button type="button" class="line" aria-pressed={on} onclick={() => change((c) => Object.assign(c.screen, { w: s.w, h: s.h }))}><Icon name={on ? 'mdi:radiobox-marked' : 'mdi:radiobox-blank'} size={20} /><span class="grow"><b class="cut">{s.user} · {s.dashboard}</b><small>{s.w} × {s.h} · {relative(new Date(s.at))}</small></span></button>
			{/each}
		{/if}
	{/await}
	{#if !same && screen.width > PHONE}<button type="button" class="btn" onclick={() => change((c) => Object.assign(c.screen, here()))}><Icon name="mdi:monitor-screenshot" size={18} />{t('Diesen Bildschirm übernehmen')}</button>{/if}
	<small>{t('Dieser Bildschirm: {w} × {h}, Zoom {n} %', { w: screen.width, h: screen.height, n: Math.round(screen.zoom.by * 100) })}</small>
{/if}
<div class="between">
	<span><b>{t('Karten ohne Rollbalken')}</b><small>{t('Passt eine Liste nicht in ihre Karte, wird sie kleiner gezeigt. Gilt bei „Frei anordnen“.')}</small></span>
	<Switch on={(config.complete as boolean) ?? Boolean(now)} label={t('Karten ohne Rollbalken')} onchange={(on) => change((c) => (c.complete = on))} />
</div>

<style>
	b {
		display: block;
		font-size: 13px;
	}
	input {
		flex: 1;
		min-width: 0;
	}
</style>
