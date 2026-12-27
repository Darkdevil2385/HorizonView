<script lang="ts">
	import { iconOf, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { searchEntities } from '../../editor/search';
	import { afloat, Carry, type Drop } from './carry.svelte';

	/** Alle Geräte und Sensoren aus Home Assistant zum Auflegen. `placed`: liegen schon auf dem Plan */
	let { placed, onadd, kind = $bindable('Alle'), query = $bindable('') }: { placed: Set<string>; onadd: (id: string, at?: Drop) => void; kind?: string; query?: string } = $props();
	const KINDS: [string, string[]][] = [
		['Alle', []],
		['Licht', ['light']],
		['Schalter', ['switch', 'input_boolean', 'button', 'input_button', 'fan', 'siren', 'valve', 'humidifier']],
		['Sensoren', ['sensor', 'number', 'input_number']],
		['Melder', ['binary_sensor', 'event', 'alarm_control_panel']],
		['Klima', ['climate', 'water_heater', 'weather']],
		['Rollos und Türen', ['cover', 'lock']],
		['Medien', ['media_player', 'remote']],
		['Kameras', ['camera', 'image']],
		['Personen', ['person', 'device_tracker']],
		['Szenen und Abläufe', ['scene', 'script', 'automation']],
		['Weitere', ['vacuum', 'lawn_mower', 'timer', 'calendar', 'select', 'input_select']]
	];
	const kinds = untrack(() => KINDS.filter(([, list]) => !list.length || ha.all().some((e) => list.includes(e.entity_id.split('.')[0]))));
	let most = $state(40);
	const hits = $derived.by(() => {
		const [q, list] = [query, KINDS.find(([k]) => k === kind)?.[1] ?? []];
		// Ohne `untrack` würde jede Zustandsänderung im Haus neu suchen
		return untrack(() => searchEntities(q, list, undefined, 1000));
	});
	const carry = new Carry<string>((id, at) => onadd(id, at));
</script>

<input class="field" type="search" placeholder={t('Name, Raum oder Art suchen')} aria-label={t('Gerät suchen')} bind:value={query} {@attach carry.listen} />
<div class="kinds">{#each kinds as [k] (k)}<button type="button" class={['chip', { on: kind === k }]} aria-pressed={kind === k} onclick={() => ((kind = k), (most = 40))}>{t(k)}</button>{/each}</div>
<div class="list">
	{#each hits.slice(0, most) as h (h.id)}
		<button type="button" class="line" onpointerdown={carry.down(h.id)} onclick={carry.tap(h.id)}>
			<Icon name={iconOf(h.entity, h.id)} size={20} />
			<span class="grow"><b class="cut">{h.name}</b><small class="cut">{[h.area, stateText(ha.get(h.id))].filter(Boolean).join(' · ')}</small></span>
			{#if placed.has(h.id)}<Icon name="mdi:map-marker-check-outline" size={18} />{/if}
		</button>
	{:else}<small>{t('Nichts gefunden')}</small>{/each}
</div>
{#if hits.length > most}<button type="button" class="btn" onclick={() => (most += 80)}>{t('Mehr zeigen')} ({hits.length - most})</button>{/if}
{#if carry.ghost}{const g = $derived(carry.ghost)}<div class="ghost" style:left="{g.x}px" style:top="{g.y}px" {@attach afloat}><Icon name={iconOf(ha.get(g.what), g.what)} size={22} /></div>{/if}

<style>
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}
	.line {
		padding: 7px 6px;
		user-select: none;
	}
	.line:hover {
		background: var(--box);
	}
	.grow > * {
		display: block;
	}
	.ghost {
		position: fixed;
		z-index: 60;
		translate: -50% -50%;
		display: grid;
		place-items: center;
		width: 42px;
		height: 42px;
		border-radius: 50%;
		background: var(--accent);
		color: var(--on-accent);
		pointer-events: none;
	}
</style>
