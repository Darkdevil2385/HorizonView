<script lang="ts">
	import { t } from '$lib/i18n';
	import { applyMenu, isMenu, MENUS, menuShape } from '$lib/menu/tree';
	import type { Config, Look } from '$lib/types';
	/** Fertige Formen zum Antippen. Die kleine Zeichnung zeigt sie am gewählten Platz. */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const [W, H] = [96, 60];

	interface Box {
		x: number;
		y: number;
		w: number;
		h: number;
		r?: number;
		is: string;
	}
	/** Alles wird für „links“ oder „oben“ gerechnet, die anderen Seiten sind gespiegelt */
	function draw(look: Look): { boxes: Box[]; dots: { x: number; y: number; r: number; is: string }[]; arrow: string } {
		const s = menuShape(look);
		const [flipX, flipY] = [s.place === 'right', s.place === 'bottom'];
		const text = s.names === 'beside';
		const edge = s.form === 'edge';
		const gap = edge ? 0 : 4;
		const boxes: Box[] = [];
		const dots: { x: number; y: number; r: number; is: string }[] = [];
		const box = (is: string, x: number, y: number, w: number, h: number, r = 1) => boxes.push({ is, x: flipX ? W - x - w : x, y: flipY ? H - y - h : y, w, h, r });
		const cards = (x: number, y: number) => {
			const [w, h] = [W - 6 - x, H - 6 - y];
			box('card', x, y, w * 0.55 - 1.5, h * 0.48 - 1.5, 3);
			box('card', x + w * 0.55 + 1.5, y, w * 0.45 - 1.5, h * 0.48 - 1.5, 3);
			box('card', x, y + h * 0.48 + 1.5, w, h * 0.52 - 1.5, 3);
		};
		if (s.form === 'button') {
			// Der Knopf und was daraus hervorkommt
			const x = flipY ? W / 2 - 5 : 6;
			cards(6, 18);
			box('bar', x, 5, 10, 9, 3);
			for (const i of [0, 1, 2]) box('mark', x + 2.4, 7.3 + i * 2.1, 5.2, 0.9, 0.4);
			const at = flipX ? W - 11 : flipY ? W / 2 : 11;
			return { boxes, dots, arrow: s.tall ? (flipX ? `M${at - 9} 7l-3 2.5 3 2.5` : `M${at + 9} 7l3 2.5-3 2.5`) : flipY ? `M${at + 9} 51.5l2.5-3 2.5 3` : `M${at + 9} 8l2.5 3 2.5-3` };
		}
		const thick = s.tall ? (text ? 30 : 13) : 11;
		if (s.tall) cards(gap + thick + 5, 6);
		else cards(6, gap + thick + 4);
		const span = s.tall ? H : W;
		const step = s.tall ? 11.5 : text ? 21 : 12;
		const long = edge ? span : s.tall ? 52 : step * 4 + 4;
		if (s.form !== 'pills') {
			if (s.tall) box('bar', gap, (H - long) / 2, thick, long, edge ? 0 : 5);
			else box('bar', (W - long) / 2, gap, long, thick, edge ? 0 : 5);
		}
		for (const i of [0, 1, 2, 3]) {
			const along = span / 2 + (i - 1.5) * step - (text && !s.tall ? 5 : 0);
			const [x, y] = s.tall ? [gap + 6.5, along] : [along, gap + 5.5];
			const pill = s.form === 'pills';
			// Text läuft immer nach rechts, auch im gespiegelten Menü
			const right = flipX ? (n: number, w: number) => W - x - n - w : (n: number) => x + n;
			const put = (is: string, dx: number, dy: number, w: number, h: number, r = 1) => boxes.push({ is, x: right(dx, w), y: (flipY ? H - y : y) + dy, w, h, r });
			if (s.mark === 'fill' && !i && text) box('soft', x - 4.5, y - 4.5, s.tall ? thick - 4 : step - 1.5, 9, 3);
			if (s.mark === 'line' && !i) s.tall ? box('mark', gap, y - 4, 1.6, 8) : box('mark', x - 3, thick - 1.4, text ? 17 : 6, 1.4);
			if (pill) dots.push({ is: 'bar', x: flipX ? W - x : x, y: flipY ? H - y : y, r: 4.6 });
			dots.push({ is: i ? 'dot' : 'mark', x: flipX ? W - x : x, y: (flipY ? H - y : y) - (s.names === 'under' ? 1 : 0), r: pill && !i ? 4.6 : s.names === 'under' ? 2.4 : 2.7 });
			if (text) put('word', 5, -1, s.tall ? 13 - (i % 2) * 4 : 9, 2);
			else if (s.names === 'under') put('word', -3, 2.8, 6, 1.3, 0.6);
		}
		const mid = gap + thick + 2;
		const arrow = s.form !== 'open' ? '' : s.tall ? (flipX ? `M${W - mid} 27l-3 3 3 3` : `M${mid} 27l3 3-3 3`) : flipY ? `M45 ${H - mid}l3-3 3 3` : `M45 ${mid}l3 3 3-3`;
		return { boxes, dots, arrow };
	}
</script>

<div class="grid">
	{#each MENUS as m (m.name)}
		{const on = $derived(isMenu(config as Look, m))}
		{const d = $derived(draw({ ...m.look, nav: config.nav } as Look))}
		<button type="button" class={{ on }} aria-pressed={on} onclick={() => change((c) => applyMenu(c as Look, m))}>
			<svg viewBox="0 0 {W} {H}" aria-hidden="true">
				<rect class="page" width={W} height={H} rx="7" />
				{#each d.boxes as b, i (i)}<rect class={b.is} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} />{/each}
				{#each d.dots as c, i (i)}<circle class={c.is} cx={c.x} cy={c.y} r={c.r} />{/each}
				{#if d.arrow}<path class="arrow" d={d.arrow} />{/if}
			</svg>
			<span class="cut">{t(m.name)}</span>
		</button>
	{/each}
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: 9px;
	}
	button {
		display: grid;
		gap: 6px;
		min-width: 0;
		padding: 7px 7px 8px;
		border-radius: 15px;
		background: var(--box);
		border: 2px solid transparent;
		font-size: 12px;
		font-weight: 650;
		text-align: center;
	}
	button:hover {
		background: var(--hover);
	}
	.on {
		border-color: var(--accent);
	}
	svg {
		width: 100%;
	}
	.page {
		fill: color-mix(in srgb, var(--accent) 12%, var(--rail));
	}
	.card {
		fill: var(--box);
	}
	.bar {
		fill: color-mix(in srgb, var(--fg) 24%, transparent);
	}
	.dot,
	.word {
		fill: color-mix(in srgb, var(--fg) 65%, transparent);
	}
	.mark {
		fill: var(--accent);
	}
	.soft {
		fill: color-mix(in srgb, var(--accent) 35%, transparent);
	}
	.arrow {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.8;
	}
</style>
