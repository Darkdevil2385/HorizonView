<script lang="ts">
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { GROUPS, SHAPES } from './furniture';
	import { afloat, Carry, type Drop } from './carry.svelte';
	import Piece from './Piece.svelte';
	import type { Item } from './plan';

	/** Alles, was sich frei auf den Plan legen lässt. Antippen legt es in die Mitte, mit der Maus zieht man es gleich an seine Stelle. */
	export interface Pick {
		kind: Item['kind'] | 'button';
		shape?: string;
	}
	let { onadd }: { onadd: (pick: Pick, at?: Drop) => void } = $props();
	const FREE: [Pick, string, string][] = [
		[{ kind: 'text' }, 'Text', 'mdi:format-text'],
		[{ kind: 'text', shape: 'value' }, 'Wert eines Geräts', 'mdi:counter'],
		[{ kind: 'button' }, 'Knopf', 'mdi:gesture-tap-button'],
		[{ kind: 'image' }, 'Bild', 'mdi:image-outline'],
		[{ kind: 'area' }, 'Fläche', 'mdi:rectangle-outline'],
		[{ kind: 'area', shape: 'round' }, 'Kreis', 'mdi:circle-outline']
	];
	let query = $state('');
	const hits = $derived(query.trim().toLowerCase());
	const list = $derived(GROUPS.map((g) => [g, Object.entries(SHAPES).filter(([, s]) => s.group === g && (!hits || `${t(s.name)} ${t(g)}`.toLowerCase().includes(hits)))] as const).filter(([, l]) => l.length));
	const carry = new Carry<Pick>((pick, at) => onadd(pick, at));
	const sample = (shape: string): Item => ({ id: '', kind: 'furniture', shape, x: 0, y: 0, w: SHAPES[shape].w, h: SHAPES[shape].h });
</script>

{#snippet picture(shape: string)}
	{const s = $derived(SHAPES[shape])}
	{const size = $derived(Math.max(s.w, s.h) * 1.08)}
	<svg viewBox="{-size / 2} {-size / 2} {size} {size}" aria-hidden="true"><Piece item={sample(shape)} /></svg>
{/snippet}
<div class="free" {@attach carry.listen}>
	{#each FREE as [pick, name, icon] (name)}<button type="button" class="chip" onpointerdown={carry.down(pick)} onclick={carry.tap(pick)}><Icon name={icon} size={18} />{t(name)}</button>{/each}
</div>
<input class="field" type="search" placeholder={t('Möbel suchen')} aria-label={t('Möbel suchen')} bind:value={query} />
{#each list as [group, shapes] (group)}
	<b>{t(group)}</b>
	<div class="shapes">
		{#each shapes as [key, s] (key)}<button type="button" onpointerdown={carry.down({ kind: 'furniture', shape: key })} onclick={carry.tap({ kind: 'furniture', shape: key })}>{@render picture(key)}<small>{t(s.name)}</small></button>{/each}
	</div>
{:else}<small>{t('Nichts gefunden')}</small>{/each}
{#if carry.ghost}{const g = $derived(carry.ghost)}<div class="ghost" style:left="{g.x}px" style:top="{g.y}px" {@attach afloat}>{#if g.what.kind === 'furniture'}{@render picture(g.what.shape!)}{:else}<Icon name={FREE.find(([p]) => p === g.what)?.[2] ?? 'mdi:shape-outline'} size={34} />{/if}</div>{/if}

<style>
	.free {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.shapes {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(86px, 1fr));
		gap: 7px;
	}
	.shapes button {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 5px;
		padding: 9px 4px;
		border-radius: 14px;
		background: var(--box);
		text-align: center;
		user-select: none;
	}
	small {
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.shapes svg,
	.ghost svg {
		width: 52px;
		height: 52px;
		pointer-events: none;
	}
	.ghost {
		position: fixed;
		z-index: 60;
		translate: -50% -50%;
		opacity: 0.85;
		pointer-events: none;
	}
	.ghost svg {
		width: 84px;
		height: 84px;
	}
</style>
