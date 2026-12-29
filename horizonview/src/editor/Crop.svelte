<script lang="ts">
	import { cropOf, cropStyle, hasGap, MAX, MIDDLE, MIN, moved, snapped, tidy, zoomed, type Crop } from '$lib/crop';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { untrack } from 'svelte';

	/** Runde Schablone über dem ganzen Bild: ziehen verschiebt, Regler, Mausrad oder zwei Finger ändern die Größe */
	let { src, crop, onset, onclose }: { src: string; crop?: unknown; onset: (crop: Crop | undefined) => void; onclose: () => void } = $props();
	let now = $state.raw(untrack(() => cropOf(crop)));
	/** Breite durch Höhe, sobald das Bild da ist */
	let ratio = $state<number>();
	let problem = $state(false);
	let hole = $state<HTMLElement>();
	/** Wie der Finger zieht, noch ohne Einrasten */
	let free: Crop = MIDDLE;

	const fingers = new Map<number, [number, number]>();
	/** Mitte und Abstand der Finger, in Rahmenbreiten */
	function grip() {
		const box = hole!.getBoundingClientRect();
		const all = [...fingers.values()].slice(0, 2).map(([x, y]) => [(x - box.left) / box.width, (y - box.top) / box.height]);
		const [a, b = a] = all;
		return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number], far: Math.hypot(a[0] - b[0], a[1] - b[1]) };
	}
	function down(e: PointerEvent) {
		if (!ratio || e.button) return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		fingers.set(e.pointerId, [e.clientX, e.clientY]);
		free = now;
	}
	function drag(e: PointerEvent) {
		if (!ratio || !fingers.has(e.pointerId)) return;
		const before = grip();
		fingers.set(e.pointerId, [e.clientX, e.clientY]);
		const after = grip();
		free = moved(free, ratio, after.at[0] - before.at[0], after.at[1] - before.at[1]);
		if (before.far > 0.02 && after.far > 0.02) free = zoomed(free, ratio, (free.zoom * after.far) / before.far, after.at);
		now = snapped(free, ratio);
	}
	const up = (e: PointerEvent) => fingers.delete(e.pointerId);
	function wheel(e: WheelEvent) {
		if (!ratio) return;
		e.preventDefault();
		const box = hole!.getBoundingClientRect();
		now = zoomed(now, ratio, now.zoom * Math.exp(-Math.sign(e.deltaY) * 0.09), [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]);
	}
	function key(e: KeyboardEvent) {
		if (!ratio) return;
		const by = e.shiftKey ? 0.1 : 0.02;
		const way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
		if (way) now = moved(now, ratio, way[0], way[1]);
		else if (e.key === '+' || e.key === '=') now = zoomed(now, ratio, now.zoom * 1.08);
		else if (e.key === '-') now = zoomed(now, ratio, now.zoom / 1.08);
		else return;
		e.preventDefault();
		e.stopPropagation();
	}
	/** Regler von 0 bis 100: jeder Schritt vergrößert um denselben Anteil */
	const zoom = (v: number) => ratio && (now = zoomed(now, ratio, MIN * (MAX / MIN) ** (v / 100)));
</script>

<div class="crop" {@attach (node) => node.scrollIntoView({ block: 'nearest' })}>
	{#if problem}<small class="problem" role="alert">{t('Bild nicht gefunden')}</small>{:else}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div class="stage" role="group" tabindex="0" aria-label={t('Bildausschnitt: Pfeiltasten verschieben, Plus und Minus ändern die Größe')} onpointerdown={down} onpointermove={drag} onpointerup={up} onpointercancel={up} onlostpointercapture={up} onwheel={wheel} onkeydown={key}>
			<div class="hole" bind:this={hole} style:--behind={now.color}>
				<img {src} alt="" draggable="false" class={{ wait: !ratio }} style={cropStyle(now, ratio ?? 1)} onload={(e) => { const i = e.currentTarget as HTMLImageElement; ratio = i.naturalWidth / i.naturalHeight || 1; }} onerror={() => (problem = true)} />
			</div>
		</div>
		<small>{t('Zieh das Bild an seine Stelle. Mit dem Regler, dem Mausrad oder zwei Fingern wird es größer oder kleiner.')}</small>
		<div class="size"><Icon name="mdi:image-size-select-small" size={18} /><Slider value={(Math.log(now.zoom / MIN) / Math.log(MAX / MIN)) * 100} label={t('Größe des Bildes')} onset={zoom} oninput={zoom} /><Icon name="mdi:image-size-select-large" size={22} /></div>
	{/if}
	{#if ratio && (now.color || hasGap(now, ratio))}
		<div class="behind">
			<small>{t('Farbe dahinter')}</small>
			<label class="btn"><i style:background={now.color}></i>{t('Eigene Farbe')}<input type="color" aria-label={t('Farbe dahinter')} value={now.color ?? '#1c2330'} oninput={(e) => (now = { ...now, color: e.currentTarget.value })} /></label>
			{#if now.color}<button type="button" class="btn" onclick={() => (now = { ...now, color: undefined })}><Icon name="mdi:auto-fix" size={18} />{t('Wie die Karte')}</button>{/if}
		</div>
	{/if}
	<div class="two">
		<button type="button" class="btn" onclick={onclose}>{t('Abbrechen')}</button>
		{#if !problem}
			<button type="button" class="btn" disabled={!tidy(now)} onclick={() => (now = MIDDLE)}><Icon name="mdi:restore" size={18} />{t('Zurücksetzen')}</button>
			<button type="button" class="btn primary" disabled={!ratio} onclick={() => (onset(tidy(now)), onclose())}>{t('Fertig')}</button>
		{/if}
	</div>
</div>

<style>
	.crop {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
	}
	.stage {
		position: relative;
		width: min(100%, 340px);
		aspect-ratio: 1;
		margin: 0 auto;
		border-radius: 16px;
		overflow: hidden;
		background: #060e19;
		touch-action: none;
		user-select: none;
		cursor: grab;
	}
	.stage:active {
		cursor: grabbing;
	}
	.stage:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.hole {
		position: absolute;
		inset: 11%;
	}
	.hole img {
		position: absolute;
		max-width: none;
		pointer-events: none;
	}
	.wait {
		visibility: hidden;
	}
	/* Was das Bild frei lässt, hat auf der Karte diese Farbe */
	.hole::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: var(--behind, linear-gradient(var(--box), var(--box)) var(--sheet));
	}
	/* Die Schablone: außerhalb des Kreises ist das Bild abgedunkelt */
	.hole::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow:
			0 0 0 2px #fff,
			0 0 0 400px #060e19b0;
		pointer-events: none;
	}
	.behind {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.behind small {
		margin-right: auto;
	}
	.behind label {
		position: relative;
		cursor: pointer;
	}
	.behind i {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid currentColor;
	}
	.behind input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
	.size {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
		gap: 8px;
	}
	.two .primary {
		grid-column: 1 / -1;
	}
	.problem {
		color: var(--bad);
	}
</style>
