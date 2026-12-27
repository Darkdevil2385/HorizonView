<script lang="ts">
	/** Farbiger Punkt zu einer Stufe von 0 (gut) bis 5. Das Wort oder die Zahl steht immer daneben. */
	let { level }: { level: number } = $props();
	const COLORS = ['#46b978', '#b5c93a', '#f2b32c', '#f0743a', '#d83a52', '#8c3fa8'];
</script>

<i style:background={COLORS[Math.min(5, level)]}></i>

<style>
	i {
		display: inline-block;
		width: 0.62em;
		height: 0.62em;
		margin-right: 0.4em;
		border-radius: 50%;
	}
</style>
