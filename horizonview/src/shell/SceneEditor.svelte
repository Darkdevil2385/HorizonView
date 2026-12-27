<script lang="ts">
	import EntityPicker from '../editor/EntityPicker.svelte';
	import IconPicker from '../editor/IconPicker.svelte';
	import { app } from '$lib/app.svelte';
	import { capture, SCENE_DOMAINS, type Scene } from '$lib/flows';
	import { domainOf, iconOf, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { guarded } from '$lib/safe';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Slider from '$lib/ui/Slider.svelte';

	/** Je Gerät einstellen, wie es in der Szene sein soll */
	let { scene = $bindable() }: { scene: Scene } = $props();
	const ids = $derived(Object.keys(scene.entities));
	const patch = (id: string, value: Record<string, unknown>) => (scene.entities[id] = { ...scene.entities[id], ...value });
	/** Auswahl geändert: Neues bekommt den jetzigen Zustand, Tore und Türen bleiben draußen */
	function pick(next: string[]) {
		const entities: Scene['entities'] = {};
		for (const id of next) {
			if (guarded(ha.get(id), id)) {
				app.say(t('Tore und Türen gehören nicht in eine Szene'), true);
				continue;
			}
			const now = scene.entities[id] ?? capture(ha.get(id));
			if (now) entities[id] = now;
			else app.say(t('{name} ist gerade nicht erreichbar', { name: nameOf(ha.get(id), id) }), true);
		}
		scene.entities = entities;
	}
	function takeNow() {
		for (const id of ids) scene.entities[id] = capture(ha.get(id)) ?? scene.entities[id];
	}
	const options = (id: string): [string, string][] => {
		const e = ha.get(id);
		const say = (state: string) => (e ? stateText({ ...e, state }) : state);
		const list: string[] = domainOf(id) === 'climate' ? (e?.attributes.hvac_modes ?? []) : domainOf(id).endsWith('select') ? (e?.attributes.options ?? []) : domainOf(id) === 'media_player' ? ['on', 'playing', 'paused', 'off'] : ['on', 'off'];
		const now = String(scene.entities[id].state);
		return (list.includes(now) ? list : [now, ...list]).map((s) => [s, say(s)]);
	};
	const num = (v: unknown, or: number) => (Number.isFinite(Number(v)) ? Number(v) : or);
</script>

<label class="row"><b>{t('Name')}</b><input class="field" placeholder={t('Kino')} maxlength="60" bind:value={scene.name} /></label>
<div class="row"><b>{t('Symbol')}</b><IconPicker value={scene.icon} onset={(v) => (scene.icon = v)} /></div>
<div class="between"><b>{t('Geräte in dieser Szene')}</b>{#if ids.length}<button class="btn" onclick={takeNow}><Icon name="mdi:camera-outline" size={18} />{t('Jetzigen Zustand übernehmen')}</button>{/if}</div>
<small>{t('Stelle dein Zuhause ein, wie es sein soll, und übernimm den Zustand. Oder stell jedes Gerät hier ein.')}</small>
{#each ids as id (id)}
	{const e = $derived(ha.get(id))}
	{const v = $derived(scene.entities[id])}
	{const kind = $derived(domainOf(id))}
	<div class="device">
		<div class="flex">
			<span class="round s"><Icon name={iconOf(e, id)} /></span><b class="cut grow">{nameOf(e, id)}</b>
			<button class="round s" aria-label={t('{name} entfernen', { name: nameOf(e, id) })} onclick={() => pick(ids.filter((x) => x !== id))}><Icon name="mdi:close" /></button>
		</div>
		{#if kind === 'cover'}
			{const p = $derived(num(v.current_position, v.state === 'closed' ? 0 : 100))}
			<div class="flex slide"><Slider value={p} label={t('Position')} onset={(n) => patch(id, { state: n ? 'open' : 'closed', current_position: n })} /><small>{p <= 0 ? t('Geschlossen') : p >= 100 ? t('Offen') : `${p} %`}</small></div>
		{:else if kind.endsWith('number')}
			<input class="field" type="number" aria-label={t('Wert')} min={e?.attributes.min} max={e?.attributes.max} step={e?.attributes.step} value={v.state} onchange={(x) => x.currentTarget.value !== '' && patch(id, { state: x.currentTarget.value })} />
		{:else}
			{const list = $derived(options(id))}
			{#if list.length < 4}<div class="seg">{#each list as [state, label] (state)}<button class={{ on: v.state === state }} aria-pressed={v.state === state} onclick={() => patch(id, { state })}>{label}</button>{/each}</div>
			{:else}<Select label={t('Zustand')} value={String(v.state)} options={list} onchange={(state) => patch(id, { state })} />{/if}
			{#if v.state !== 'off'}
				{#if kind === 'light' && (e?.attributes.supported_color_modes ?? []).some((m: string) => m !== 'onoff')}
					{const level = $derived(Math.max(1, Math.round(num(v.brightness, 255) / 2.55)))}
					<div class="flex slide"><Slider min={1} value={level} label={t('Helligkeit')} onset={(n) => patch(id, { brightness: Math.round(n * 2.55) })} /><small>{level} %</small></div>
				{:else if kind === 'climate' && e?.attributes.min_temp !== undefined}
					<div class="flex slide"><Slider min={e.attributes.min_temp} max={e.attributes.max_temp} step={e.attributes.target_temp_step ?? 0.5} value={num(v.temperature, 20)} label={t('Temperatur')} onset={(n) => patch(id, { temperature: n })} /><small>{number(num(v.temperature, 20))} °C</small></div>
				{:else if kind === 'media_player'}
					{const loud = $derived(Math.round(num(v.volume_level, 0.3) * 100))}
					<div class="flex slide"><Slider value={loud} label={t('Lautstärke')} onset={(n) => patch(id, { volume_level: n / 100 })} /><small>{loud} %</small></div>
				{/if}
			{/if}
			{#if v.hs_color || v.color_temp_kelvin}<small>{v.hs_color ? t('Mit der Farbe von jetzt') : t('Mit der Lichtfarbe von jetzt')}</small>{/if}
		{/if}
	</div>
{/each}
<EntityPicker many quiet label={t('Geräte hinzufügen')} value={ids} domains={SCENE_DOMAINS} onset={pick} />

<style>
	.row {
		display: grid;
		gap: 7px;
		font-size: 13px;
	}
	.device {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
		padding: 11px 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--box);
	}
	.slide small {
		min-width: 74px;
		text-align: right;
	}
</style>
