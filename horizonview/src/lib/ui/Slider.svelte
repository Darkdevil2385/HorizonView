<script lang="ts">
	/** Schieberegler, der beim Ziehen sofort reagiert und erst beim Loslassen schaltet */
	interface Props {
		value: number | undefined;
		min?: number;
		max?: number;
		step?: number;
		label: string;
		track?: string;
		disabled?: boolean;
		onset: (value: number) => void;
		oninput?: (value: number) => void;
	}
	let { value, min = 0, max = 100, step = 1, label, track, disabled, onset, oninput }: Props = $props();
	let dragged = $state<number>();
	let release = 0;
	const shown = $derived(dragged ?? value ?? min);
	const fill = $derived(((shown - min) / (max - min || 1)) * 100);

	function set() {
		if (dragged === undefined) return;
		onset(dragged);
		// Bis Home Assistant den neuen Wert meldet, bleibt der Regler stehen
		clearTimeout(release);
		release = window.setTimeout(() => (dragged = undefined), 1500);
	}
</script>

<input
	type="range"
	{min}
	{max}
	{step}
	{disabled}
	aria-label={label}
	value={shown}
	style:--v={fill}
	style:--track={track}
	oninput={(e) => {
		clearTimeout(release);
		dragged = Number(e.currentTarget.value);
		oninput?.(dragged);
	}}
	onchange={set}
	onclick={(e) => e.stopPropagation()}
/>
