<script lang="ts">
	import type { Config } from '$lib/types';
	import Board from './Board.svelte';
	let { config }: { config: Config } = $props();
</script>

<div class="stack"><Board {config} /></div>

<style>
	.stack {
		gap: 9px;
		container-type: inline-size;
	}
</style>
