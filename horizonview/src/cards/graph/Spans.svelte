<script lang="ts">
	import type { Config } from '$lib/types';
	import { SPANS, spanName } from './lines';
	/** Zeiträume, die auf der Karte zum Umschalten stehen */
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const chosen = $derived((config.spans ?? []) as number[]);
	const flip = (n: number) => {
		const next = chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n].sort((a, b) => a - b);
		change((c) => (next.length ? (c.spans = next) : delete c.spans));
	};
</script>

<div class="pick">{#each SPANS as n (n)}<button type="button" class={['chip', { on: chosen.includes(n) }]} aria-pressed={chosen.includes(n)} onclick={() => flip(n)}>{spanName(n)}</button>{/each}</div>

<style>
	.pick {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
</style>
