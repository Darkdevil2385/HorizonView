<script lang="ts">
	/** Farbkreis: außen kräftig, zur Mitte hin weiß. Schaltet erst beim Loslassen. */
	let { hue, saturation, label, onset }: { hue: number; saturation: number; label: string; onset: (hue: number, saturation: number) => void } = $props();
	let drag = $state.raw<[number, number]>();
	let release = 0;
	const shown = $derived(drag ?? [hue, saturation]);
	const at = $derived([50 + Math.sin((shown[0] * Math.PI) / 180) * shown[1] * 0.5, 50 - Math.cos((shown[0] * Math.PI) / 180) * shown[1] * 0.5]);

	function pick(e: PointerEvent) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const [x, y] = [(e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5];
		drag = [Math.round((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, Math.round(Math.min(1, Math.hypot(x, y) * 2) * 100)];
	}
	function done() {
		if (!drag) return;
		onset(...drag);
		clearTimeout(release);
		release = window.setTimeout(() => (drag = undefined), 1500);
	}
	/** Mit den Pfeiltasten: links und rechts die Farbe, hoch und runter die Kraft */
	function keys(e: KeyboardEvent) {
		const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
		if (!step) return;
		e.preventDefault();
		drag = [(shown[0] + step[0] + 360) % 360, Math.max(0, Math.min(100, shown[1] + step[1]))];
		done();
	}
</script>

<div
	class="wheel"
	role="slider"
	tabindex="0"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={360}
	aria-valuenow={Math.round(shown[0])}
	onpointerdown={(e) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		clearTimeout(release);
		pick(e);
	}}
	onpointermove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pick(e)}
	onpointerup={done}
	onkeydown={keys}
>
	<i style:left="{at[0]}%" style:top="{at[1]}%" style:background="hsl({shown[0]} 100% {100 - shown[1] / 2}%)"></i>
</div>

<style>
	.wheel {
		position: relative;
		justify-self: center;
		width: min(100%, 210px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(closest-side, #fff, transparent), conic-gradient(red, #ff0, lime, cyan, blue, #f0f, red);
		cursor: crosshair;
		touch-action: none;
	}
	i {
		position: absolute;
		width: 26px;
		height: 26px;
		margin: -13px;
		border-radius: 50%;
		border: 3px solid #fff;
		box-shadow: 0 1px 8px #0008;
		pointer-events: none;
	}
</style>
