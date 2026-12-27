<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Light from '$lib/entity/Light.svelte';
	import { leadOf } from '$lib/entity/light';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, isGone, isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Switch from '$lib/ui/Switch.svelte';

	/** Eine ganze Gruppe auf einmal: Helligkeit, Weißton und Farbe */
	let { config }: { config: Config } = $props();
	const ids = $derived(((config.entities ?? []) as string[]).filter((id) => ha.get(id)));
	const lamps = $derived(ids.filter((id) => domainOf(id) === 'light' && !isGone(ha.get(id))));
	const lead = $derived(leadOf(lamps));
	const targets = $derived(config.main && !isGone(ha.get(config.main)) ? [config.main as string] : lamps);
	const on = $derived(ids.some((id) => isOn(ha.get(id))));
</script>

<div class="cols"><div class="stack">
<section class="glass sheet">
	<div class="between"><b>{t('{n} von {all} an', { n: ids.filter((id) => isOn(ha.get(id))).length, all: ids.length })}</b><Switch {on} label={config.name ?? t('Beleuchtung')} onchange={(v) => app.call(`homeassistant.turn_${v ? 'on' : 'off'}`, {}, { entity_id: ids })} /></div>
</section>
{#if lead}<section class="glass sheet"><Light id={lead} ids={targets} /></section>{/if}
</div><div class="stack">
<section class="glass sheet">
	{#each ids as id (id)}
		<div class="line"><button class="grow" onclick={() => app.details(id)}><b class="cut">{nameOf(ha.get(id), id)}</b><br /><small>{stateText(ha.get(id))}</small></button><Switch on={isOn(ha.get(id))} label={nameOf(ha.get(id), id)} disabled={isGone(ha.get(id))} onchange={() => app.toggle(id)} /></div>
	{/each}
</section>
</div></div>
