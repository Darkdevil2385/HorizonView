<script lang="ts">
	import type { Config } from '$lib/types';
	import Board from './Board.svelte';
	let { config }: { config: Config } = $props();
</script>

<section class="glass sheet"><Board {config} full /></section>
