<script lang="ts">
	/** Weg der Sonne über den Tag. Im Winter ist der Bogen flach, im Sommer hoch. */
	import { clock } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { sunHeight, type Place, type SunDay } from './astro';
	/** `now`: wo die Sonne gezeichnet wird, ohne Angabe nur der Bogen */
	let { place, day, sun, now }: { place: Place; day: Date; sun: SunDay; now?: number } = $props();
	const uid = $props.id();
	const [W, H, SKY] = [400, 150, 108];
	const from = $derived(new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime());
	const long = $derived(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime() - from);
	/** So hoch steht sie hier am längsten Tag, so tief in der längsten Nacht */
	const best = $derived(Math.min(90, 90 - Math.max(0, Math.abs(place.lat) - 23.44)));
	// Zur Hälfte an den Tag angepasst: Der Winter bleibt flacher, füllt das Bild aber noch
	const top = $derived((best + Math.max(0, sun.top)) / 2);
	const x = (time: number) => ((time - from) / long) * W;
	const y = (height: number) => (height >= 0 ? SKY - (height / top) * (SKY - 16) : SKY + (-height / best) * (H - SKY - 6));
	const line = $derived(Array.from({ length: 97 }, (_, i) => {
		const time = from + (long * i) / 96;
		return `${x(time).toFixed(1)} ${y(sunHeight(time, place)).toFixed(1)}`;
	}));
	const path = $derived(`M${line.join('L')}`);
	const at = $derived(now === undefined ? undefined : { x: x(now), y: y(sunHeight(now, place)), up: sunHeight(now, place) > -0.833 });
	/** Zeiten nie über den Rand hinaus */
	const spot = (time: number) => Math.min(92, Math.max(8, (x(time) / W) * 100));
</script>

<div class="arc">
	<svg viewBox="0 0 {W} {H}" role="img" aria-label={t('Weg der Sonne über den Tag')}>
		<defs>
			<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc64d" stop-opacity=".62" /><stop offset="1" stop-color="#ff9559" stop-opacity=".1" /></linearGradient>
			<radialGradient id="{uid}-glow"><stop offset="0" stop-color="#ffd76b" stop-opacity=".75" /><stop offset="1" stop-color="#ffd76b" stop-opacity="0" /></radialGradient>
			<clipPath id="{uid}-day"><rect width={W} height={SKY} /></clipPath>
			<clipPath id="{uid}-past"><rect width={at?.x ?? 0} height={SKY} /></clipPath>
		</defs>
		<g clip-path="url(#{uid}-day)"><path class="soft" d="{path}L{W} {H}L0 {H}Z" /></g>
		{#if at}<g clip-path="url(#{uid}-past)"><path d="{path}L{W} {H}L0 {H}Z" fill="url(#{uid}-sky)" /></g>{/if}
		<path class="line" d={path} />
		<path class="ground" d="M0 {SKY}H{W}" />
		{#if at}
			{#if at.up}<circle cx={at.x} cy={at.y} r="30" fill="url(#{uid}-glow)" />{/if}
			<circle class={['disc', { night: !at.up }]} cx={at.x} cy={at.y} r="9.5" />
		{/if}
	</svg>
	<div class="ends">
		{#if sun.rise !== undefined}<span style:left="{spot(sun.rise)}%"><b>{clock(sun.rise)}</b><small>{t('Aufgang')}</small></span>{/if}
		{#if sun.set !== undefined}<span style:left="{spot(sun.set)}%"><b>{clock(sun.set)}</b><small>{t('Untergang')}</small></span>{/if}
		{#if sun.rise === undefined && sun.set === undefined}<span style:left="50%"><b>{sun.light ? t('Die Sonne geht nicht unter') : t('Die Sonne geht nicht auf')}</b></span>{/if}
	</div>
</div>

<style>
	.arc {
		flex: none;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.soft {
		fill: var(--box);
	}
	.line {
		fill: none;
		stroke: var(--dim);
		stroke-width: 1.8;
		stroke-dasharray: 2 5;
		stroke-linecap: round;
	}
	.ground {
		stroke: var(--line);
		stroke-width: 1.6;
	}
	.disc {
		fill: #ffd25e;
		stroke: #fff3;
		stroke-width: 3;
	}
	.night {
		fill: #8590b5;
	}
	.ends {
		position: relative;
		height: 34px;
		margin-top: -4px;
	}
	.ends span {
		position: absolute;
		display: grid;
		justify-items: center;
		line-height: 1.2;
		white-space: nowrap;
		transform: translateX(-50%);
	}
	.ends b {
		font-variant-numeric: tabular-nums;
	}
</style>
