<script lang="ts">
	/** Bild oder Anfangsbuchstabe eines Kindes, auf Wunsch mit einem Ring, der sich füllt */
	import Portrait from '$lib/ui/Portrait.svelte';
	import type { Kid } from './kids';
	let { kid, part, size = 42 }: { kid: Kid; /** 0 bis 1 */ part?: number; size?: number } = $props();
	let broken = $state<string>();
</script>

<span class={['face', { ring: part !== undefined }]} style:--size="{size}px" style:--kid={kid.color} style:--part={part === undefined ? undefined : `${part * 360}deg`}>
	<span>{#if kid.picture && broken !== kid.picture}<Portrait src={kid.picture} crop={kid.crop} onerror={() => (broken = kid.picture)} />{:else}{kid.name.slice(0, 1).toUpperCase()}{/if}</span>
</span>

<style>
	@property --part {
		syntax: '<angle>';
		inherits: true;
		initial-value: 0deg;
	}
	.face {
		display: grid;
		place-items: center;
		flex: none;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
	}
	.ring {
		padding: 3px;
		background: conic-gradient(var(--kid) var(--part), var(--box) 0);
		transition: --part 0.5s;
	}
	.face > span {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
		background: var(--kid);
		color: #14202e;
		font-size: calc(var(--size) * 0.42);
		font-weight: 800;
	}
	.ring > span {
		border: 2px solid var(--sheet);
	}
</style>
