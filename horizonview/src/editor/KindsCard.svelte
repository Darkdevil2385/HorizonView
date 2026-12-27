<script lang="ts">
	import type { Config } from '$lib/types';
	import Kinds from './Kinds.svelte';
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
</script>

<Kinds {config} {change} card />
