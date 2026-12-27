<script lang="ts">
	let { on, label, disabled = false, onchange }: { on: boolean; label: string; disabled?: boolean; onchange: (on: boolean) => void } = $props();
</script>

<button
 class={['switch', { on }]}

	role="switch"
	aria-checked={on}
	aria-label={label}
	{disabled}
	onclick={(e) => {
		e.stopPropagation();
		onchange(!on);
	}}
></button>

<style>
	.switch {
		flex: none;
		width: 46px;
		height: 27px;
		padding: 4px;
		border-radius: 20px;
		background: var(--off, var(--hover));
		transition: background 0.2s;
	}
	.switch::after {
		content: '';
		display: block;
		width: 19px;
		height: 19px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 4px #0004;
		transition: transform 0.2s;
	}
	.on {
		background: var(--accent);
	}
	.on::after {
		transform: translateX(19px);
		background: var(--on-accent);
	}
</style>
