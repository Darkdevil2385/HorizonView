<script lang="ts">
	import Icon from '@iconify/svelte';
	let { name, size = '1em' }: { name?: string; size?: string | number } = $props();
</script>

<Icon icon={name || 'mdi:shape-outline'} width={size} height={size} />
