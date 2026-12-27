<script lang="ts">
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	let { value, onset }: { value?: string; onset: (v: string) => void } = $props();
	let open = $state(false);
	let query = $state('');
	let hits = $state.raw<string[]>([]);
	const COMMON = ['lightbulb', 'ceiling-light', 'floor-lamp', 'lamp', 'led-strip-variant', 'power-socket-de', 'sofa', 'bed', 'silverware-fork-knife', 'shower', 'desk', 'teddy-bear', 'stairs', 'flower', 'tree', 'garage', 'car', 'door', 'window-shutter', 'television', 'speaker', 'music', 'movie-open', 'gamepad-variant', 'thermometer', 'radiator', 'snowflake', 'fan', 'fire', 'water', 'washing-machine', 'dishwasher', 'robot-vacuum', 'coffee', 'cctv', 'lock', 'shield-home', 'bell', 'calendar', 'weather-sunny', 'weather-night', 'lightning-bolt', 'solar-power', 'home', 'account', 'dog', 'cat', 'trash-can'];
	const GERMAN: Record<string, string> = {
		licht: 'light', lampe: 'lamp', birne: 'lightbulb', steckdose: 'socket', bett: 'bed', schlafen: 'sleep', küche: 'stove', kochen: 'pot', essen: 'food', bad: 'bath', dusche: 'shower', wc: 'toilet', kind: 'baby', garten: 'flower', baum: 'tree',
		auto: 'car', tür: 'door', fenster: 'window', rollo: 'shutter', fernseher: 'television', musik: 'music', lautsprecher: 'speaker', film: 'movie', kino: 'theater', spiel: 'gamepad', heizung: 'radiator', klima: 'air-conditioner', lüfter: 'fan', feuer: 'fire', wasser: 'water',
		waschmaschine: 'washing', trockner: 'dryer', spülmaschine: 'dishwasher', kaffee: 'coffee', kamera: 'camera', schloss: 'lock', alarm: 'alarm', glocke: 'bell', klingel: 'doorbell', kalender: 'calendar', uhr: 'clock', sonne: 'sun', mond: 'moon', nacht: 'night', regen: 'rain',
		strom: 'lightning', solar: 'solar', batterie: 'battery', akku: 'battery', haus: 'home', person: 'account', hund: 'dog', katze: 'cat', müll: 'trash', treppe: 'stairs', büro: 'desk', drucker: 'printer', netzwerk: 'network', handy: 'cellphone', schalter: 'toggle', szene: 'palette', stern: 'star', herz: 'heart'
	};
	$effect(() => {
		const q = query.trim().toLowerCase();
		if (!open || q.length < 2) return void (hits = COMMON);
		const word = GERMAN[q] ?? Object.entries(GERMAN).find(([de]) => de.startsWith(q))?.[1] ?? q;
		const timer = setTimeout(async () => {
			const res = await fetch(`hv/find-icon/${encodeURIComponent(word)}`).catch(() => undefined);
			hits = res?.ok ? await res.json() : [];
		}, 200);
		return () => clearTimeout(timer);
	});
</script>

<div class="flex">
	<button type="button" class="round" aria-label={t('Symbol wählen')} onclick={() => (open = !open)}><Icon name={value || 'mdi:shape-plus-outline'} /></button>
	{#if open}<input class="field" type="search" placeholder={t('z. B. Licht, Auto oder mdi:lamp')} aria-label={t('Symbol suchen')} bind:value={query} onkeydown={(e) => e.key === 'Enter' && /^[a-z0-9-]+:[a-z0-9-]+$/.test(query.trim()) && (onset(query.trim()), (open = false))} />
	{:else}<button type="button" class="field grow cut" onclick={() => (open = true)}>{value || t('Automatisch')}</button>{/if}
	{#if value}<button type="button" class="round s" aria-label={t('Entfernen')} onclick={() => onset('')}><Icon name="mdi:close" /></button>{/if}
</div>
{#if open}
	<div class="icons">{#each hits as h (h)}<button type="button" class={['round', { on: value === `mdi:${h}` }]} title={h} aria-label={h} onclick={() => (onset(`mdi:${h}`), (open = false))}><Icon name="mdi:{h}" /></button>{:else}<small>{t('Nichts gefunden')}</small>{/each}</div>
{/if}

<style>
	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(42px, 1fr));
		justify-items: center;
		gap: 6px;
		max-height: 220px;
		overflow-y: auto;
		padding: 8px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
</style>
