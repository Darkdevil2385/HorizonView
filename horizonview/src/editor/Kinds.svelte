<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { cssText, designVars, KINDS, mergeDesign, SURFACE, type Design } from '$lib/design';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';

	/** Stil als kleine Muster. `card`: für eine einzelne Karte, sonst für alle. */
	let { config, change, card = false }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void; card?: boolean } = $props();
	const all = $derived(card ? app.dash?.look.card : undefined);
	/** Ohne Stil für alle ist „Standard“ schon das, was ohne Angabe gilt */
	const list = $derived([[undefined, all?.kind ? 'Wie alle Karten' : 'Standard'] as const, ...KINDS.filter(([id]) => id !== 'normal' || all?.kind)]);
	const look = (kind: Design['kind']) => cssText(designVars({ ...mergeDesign(all, { color: config.color, accent: config.accent, ...(kind ? { kind } : {}) }), pad: undefined, size: undefined }));
	/** Deckkraft und Rand gehören zum alten Stil, sonst wäre vom neuen nichts zu sehen */
	const pick = (kind: Design['kind']) =>
		change((c) => {
			for (const k of SURFACE) delete c[k];
			if (kind) c.kind = kind;
		});
</script>

<div class="kinds">
	{#each list as [id, label] (id)}<button type="button" class={{ sel: config.kind === id }} aria-pressed={config.kind === id} onclick={() => pick(id)}><span class="ground"><span class="glass" style={look(id)}><i></i></span></span><b>{t(label)}</b></button>{/each}
</div>

<style>
	.kinds {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
		gap: 9px;
	}
	button {
		display: grid;
		gap: 5px;
		text-align: center;
		font-size: 12px;
		min-width: 0;
	}
	/* Etwas Farbe dahinter, sonst sähen Glas und Fläche gleich aus */
	.ground {
		display: block;
		padding: 14px 13px;
		border-radius: 16px;
		background: linear-gradient(120deg, #6f94bd, #8a5570 60%, #b5763f);
	}
	:global(.light) .ground {
		background: linear-gradient(120deg, #a9c6e4, #f3cdb8 70%, #f7b592);
	}
	.sel .ground {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.glass {
		display: block;
		height: 38px;
		padding: 9px;
		border-radius: 11px;
	}
	i {
		display: block;
		width: 24px;
		height: 6px;
		border-radius: 4px;
		background: var(--accent);
	}
</style>
