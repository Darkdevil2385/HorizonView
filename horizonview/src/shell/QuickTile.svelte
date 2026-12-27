<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { canSetPosition, position } from '$lib/entity/cover';
	import { domainOf, iconOf, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { guarded, question } from '$lib/safe';
	import type { QuickItem } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { press } from '$lib/ui/press';
	import Slider from '$lib/ui/Slider.svelte';

	/** Ein Feld: Tippen schaltet, langes Drücken öffnet alles zum Gerät. Schlösser und Tore fragen immer nach. */
	let { item }: { item: QuickItem } = $props();
	const id = $derived(item.entity);
	const e = $derived(ha.get(id));
	const domain = $derived(domainOf(id));
	const name = $derived(item.name || nameOf(e, id));
	const run = $derived(['scene', 'script', 'button', 'input_button'].includes(domain));
	const on = $derived(domain === 'lock' ? e?.state === 'unlocked' : domain === 'alarm_control_panel' ? /^armed|triggered/.test(e?.state ?? '') : isOn(e));
	const more = $derived(item.slider !== false && !isGone(e));
	const dim = $derived(more && domain === 'light' && on && (e?.attributes.supported_color_modes ?? []).some((m: string) => m !== 'onoff'));
	const target = $derived({ entity_id: id });
	function tap() {
		if (['alarm_control_panel', 'climate', 'camera', 'person', 'sensor', 'binary_sensor', 'weather'].includes(domain)) return app.details(id);
		const ask = question(e, id);
		if (!ask || sure(ask)) void app.toggle(id);
	}
	const step = $derived(Number(e?.attributes.target_temp_step) || 0.5);
	const goal = $derived(Number(e?.attributes.temperature));
</script>

<div class={['tile', { lit: on && !run }]}>
	<button class="head" disabled={isGone(e) && !run} aria-pressed={run ? undefined : on} title={t('Lange drücken: alles zum Gerät')} {@attach press(tap, () => app.details(id))}>
		<span class={['round s', { on: on && !run }]}><Icon name={item.icon || iconOf(e, id)} /></span>
		<span class="text"><b class="cut">{name}</b><small class="cut">{run ? t('Ausführen') : stateText(e)}</small></span>
	</button>
	{#if dim}<Slider value={Math.round((e!.attributes.brightness ?? 255) / 2.55)} min={1} label={t('Helligkeit von {name}', { name })} onset={(v) => app.call('light.turn_on', { brightness_pct: v }, target)} />
	{:else if more && domain === 'cover' && canSetPosition(e) && !guarded(e, id)}<Slider value={position(e)} label={t('Position von {name}', { name })} onset={(v) => app.call('cover.set_cover_position', { position: v }, target)} />
	{:else if more && domain === 'media_player' && on && e?.attributes.volume_level !== undefined}<Slider value={Math.round(e.attributes.volume_level * 100)} label={t('Lautstärke von {name}', { name })} onset={(v) => app.call('media_player.volume_set', { volume_level: v / 100 }, target)} />
	{:else if more && domain === 'climate' && e?.state !== 'off' && Number.isFinite(goal)}
		<div class="between"><button class="round s" aria-label={t('Kälter')} onclick={() => app.call('climate.set_temperature', { temperature: goal - step }, target)}><Icon name="mdi:minus" /></button><b>{number(goal)}°</b><button class="round s" aria-label={t('Wärmer')} onclick={() => app.call('climate.set_temperature', { temperature: goal + step }, target)}><Icon name="mdi:plus" /></button></div>
	{/if}
</div>

<style>
	.tile {
		display: grid;
		align-content: space-between;
		gap: 11px;
		min-width: 0;
		min-height: 74px;
		padding: 12px;
		border: 1px solid var(--line);
		border-radius: 20px;
		background: var(--box);
		transition: background 0.2s;
	}
	.lit {
		background: var(--lit);
		--fg: var(--lit-fg);
		--dim: var(--lit-dim);
		--box: var(--lit-box);
		color: var(--lit-fg);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		text-align: left;
		user-select: none;
		-webkit-touch-callout: none;
	}
	.text {
		min-width: 0;
	}
	.text > * {
		display: block;
	}
</style>
