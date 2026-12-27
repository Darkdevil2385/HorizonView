<script lang="ts">
	import type { Config } from '$lib/types';
	import Board from './Board.svelte';
	let { config }: { config: Config } = $props();
</script>

<div class="usage"><Board {config} /></div>

<style>
	.usage {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 9px;
		min-height: 0;
	}
</style>
