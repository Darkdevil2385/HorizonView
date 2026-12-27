<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { matesOf, nice } from '$cards/device';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, isGone } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Row from './Row.svelte';
	import { shortName } from './short';

	/** Alles Weitere, was ein Gerät mitbringt: erst was man einstellen kann, dann die übrigen Werte. So fehlt bei keiner Marke etwas. */
	let { ids, skip = [], word = nice, more }: { ids: string[]; skip?: unknown[]; word?: (option: string) => string; /** Gehört noch dazu, hängt aber an einem anderen Gerät */ more?: string[] } = $props();
	/** Löschen, Neustart und Werkszustand gehören nicht zwischen die Alltagsknöpfe */
	const RISKY = /factory|werks|reset_all|reboot|restart|neustart|shutdown|delete|remote_drive|firmware|upgrade/;
	const list = $derived([...new Set([...ids.flatMap((id) => matesOf(id, ha.registry)).filter((e) => !e.hidden_by).map((e) => e.entity_id), ...(more ?? [])])].filter((id) => !skip.flat().includes(id) && (domainOf(id) === 'button' ? ha.get(id) && ha.get(id)!.state !== 'unavailable' : !isGone(ha.get(id)))));
	const settings = $derived(list.filter((id) => ['switch', 'select', 'number', 'button', 'time'].includes(domainOf(id)) && !RISKY.test(`${id} ${ha.registry.get(id)?.translation_key ?? ''}`) && !['restart', 'identify', 'update'].includes(String(ha.get(id)?.attributes.device_class))));
	const values = $derived(list.filter((id) => ['sensor', 'binary_sensor'].includes(domainOf(id)) && String(ha.get(id)?.state ?? '').length < 60).slice(0, 40));
	const send = (id: string) => async (label: string, run: () => Promise<unknown>) => (domainOf(id) !== 'button' || sure(t('{name} wirklich ausführen?', { name: label }))) && run();
	let all = $state(false);
	const shown = $derived(all ? values : values.slice(0, 8));
</script>

{#if settings.length}<section class="glass sheet"><span class="label">{t('Einstellungen am Gerät')}</span>{#each settings as id (id)}<Row {id} name={shortName(id)} {word} send={send(id)} />{/each}</section>{/if}
{#if values.length}
	<section class="glass sheet"><span class="label">{t('Weitere Werte')}</span>{#each shown as id (id)}<Row {id} name={shortName(id)} />{/each}
		{#if values.length > 8}<button class="btn" aria-expanded={all} onclick={() => (all = !all)}>{all ? t('Weniger zeigen') : t('Alle {n} zeigen', { n: values.length })}</button>{/if}
	</section>
{/if}
