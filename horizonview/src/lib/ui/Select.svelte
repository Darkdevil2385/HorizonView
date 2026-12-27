<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/**
	 * Auswahlliste im Aussehen von HorizonView. Die des Browsers sieht auf jedem Gerät anders aus und lässt sich nicht gestalten.
	 * Am Handy kommt sie als Blatt von unten. `children` ersetzt den Inhalt des Knopfs und bekommt den gewählten Text.
	 */
	let {
		value, options, onchange, label = '', placeholder = '', disabled = false, class: look = 'field', children
	}: { value: string | undefined | null; options: readonly (readonly [value: string, label: string])[]; onchange: (value: string) => void; label?: string; placeholder?: string; disabled?: boolean; class?: string; children?: Snippet<[string]> } = $props();
	const id = $props.id();
	let button = $state<HTMLButtonElement>();
	let open = $state(false);
	/** Gleich zeigen, was gewählt wurde. Gilt, bis das Gerät antwortet, höchstens ein paar Sekunden. */
	let chosen = $state<string>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		void value;
		chosen = undefined;
	});
	$effect(() => () => clearTimeout(timer));
	const now = $derived(chosen ?? value ?? '');
	const text = $derived(options.find(([v]) => v === now)?.[1] ?? (placeholder || now));

	function choose(v: string) {
		close();
		if (v === now) return;
		if (!placeholder) {
			chosen = v;
			clearTimeout(timer);
			timer = setTimeout(() => (chosen = undefined), 6000);
		}
		onchange(v);
	}
	function close() {
		open = false;
		button?.focus({ preventScroll: true });
	}

	/** Liste in die oberste Ebene heben: Karten schneiden ab und sind zum Teil verkleinert */
	function float(node: HTMLElement) {
		document.body.append(node);
		node.showPopover?.();
		const sheet = innerWidth <= 820;
		node.classList.toggle('sheet-like', sheet);
		if (!sheet && button) {
			const at = button.getBoundingClientRect();
			// Das Dashboard ist im Ganzen vergrößert oder verkleinert, Maße im Stil sind davor
			const zoom = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
			const edge = 10;
			node.style.minWidth = `${Math.max(170, at.width / zoom)}px`;
			const [below, above] = [innerHeight - at.bottom - edge - 6, at.top - edge - 6];
			const up = below < Math.min(node.getBoundingClientRect().height, 260) && above > below;
			node.style.maxHeight = `${Math.min(420, (up ? above : below) / zoom)}px`;
			const size = node.getBoundingClientRect();
			node.style.left = `${Math.max(edge, Math.min(at.left, innerWidth - size.width - edge)) / zoom}px`;
			node.style.top = `${(up ? at.top - size.height - 6 : at.bottom + 6) / zoom}px`;
			node.style.setProperty('--from', up ? 'bottom' : 'top');
		}
		const current = node.querySelector<HTMLElement>('[aria-selected="true"]') ?? node.querySelector<HTMLElement>('[role="option"]');
		current?.focus({ preventScroll: true });
		current?.scrollIntoView({ block: 'nearest' });
		const away = (e: Event) => {
			if (!(e.target instanceof Node) || !node.contains(e.target)) open = false;
		};
		const gone = () => (open = false);
		addEventListener('scroll', away, true);
		addEventListener('resize', gone);
		return () => {
			removeEventListener('scroll', away, true);
			removeEventListener('resize', gone);
			node.remove();
		};
	}

	let typed = '';
	let last = 0;
	function keys(e: KeyboardEvent) {
		// Sonst schließt Escape auch gleich das Fenster dahinter
		e.stopPropagation();
		const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="option"]')];
		const at = items.indexOf(document.activeElement as HTMLElement);
		const step: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1, PageDown: at + 6, PageUp: at - 6 };
		if (e.key === 'Escape' || e.key === 'Tab') (e.preventDefault(), close());
		else if (e.key in step) (e.preventDefault(), items[Math.max(0, Math.min(items.length - 1, step[e.key]))]?.focus());
		else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) {
			typed = Date.now() - last > 800 ? e.key : typed + e.key;
			last = Date.now();
			items.find((i) => i.innerText.trim().toLowerCase().startsWith(typed.toLowerCase()))?.focus();
		}
	}
</script>

<button bind:this={button} type="button" class={['select', look, { open }]} {disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label ? `${label}: ${text}` : undefined} onclick={() => (open = !open)} onkeydown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') (e.preventDefault(), (open = true)); }}>
	{#if children}{@render children(text)}{:else}<span class="cut text">{text}</span>{/if}
	<span class="arrow"><Icon name="mdi:chevron-down" size={18} /></span>
</button>
{#if open}
	<!-- Fängt den Tipp daneben ab, damit er nicht auch noch etwas schaltet -->
	<div class="veil" popover="manual" role="presentation" {@attach (node) => { document.body.append(node); node.showPopover?.(); return () => node.remove(); }} onclick={close}></div>
	<div class="list" popover="manual" role="listbox" tabindex="-1" aria-label={label || undefined} {id} {@attach float} onkeydown={keys}>
		{#if label}<b class="title">{label}</b>{/if}
		{#each options as [v, name] (v)}
			<button type="button" class={{ on: v === now }} role="option" aria-selected={v === now} onclick={() => choose(v)}><span class="name">{name}</span>{#if v === now}<Icon name="mdi:check-bold" size={16} />{/if}</button>
		{/each}
	</div>
{/if}

<style>
	.select {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-width: 0;
		text-align: left;
		transition:
			background 0.18s,
			border-color 0.18s;
	}
	.select:hover:not(:disabled) {
		background: var(--hover);
	}
	.select:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.select.open {
		border-color: var(--accent);
	}
	.text {
		flex: 1;
		font-weight: 650;
	}
	.arrow {
		flex: none;
		display: grid;
		opacity: 0.65;
		transition: rotate 0.2s;
	}
	.open > .arrow {
		rotate: 180deg;
	}
	.veil {
		position: fixed;
		inset: 0;
		width: auto;
		height: auto;
		max-width: none;
		max-height: none;
		border: 0;
		background: none;
	}
	.list {
		position: fixed;
		inset: auto;
		margin: 0;
		padding: 6px;
		width: max-content;
		max-width: min(420px, calc(100% - 20px));
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 18px;
		background: var(--sheet);
		color: var(--fg);
		box-shadow: 0 18px 50px #0b0e1c59;
		backdrop-filter: var(--blur);
		outline: none;
		scrollbar-width: thin;
		transform-origin: var(--from, top);
		animation: drop 0.16s ease-out;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-4px) scale(0.97);
		}
	}
	.title {
		display: none;
	}
	.list button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		width: 100%;
		min-height: 38px;
		padding: 8px 12px;
		border-radius: 12px;
		font-size: 13.5px;
		font-weight: 600;
	}
	.list button + button {
		margin-top: 2px;
	}
	.name {
		overflow-wrap: anywhere;
	}
	.list button:hover,
	.list button:focus-visible {
		background: var(--hover);
		outline: none;
	}
	:global(.light) .list button:is(:hover, :focus-visible) {
		background: #1721370f;
	}
	.list button.on,
	:global(.light) .list button.on {
		background: color-mix(in srgb, var(--accent) 17%, transparent);
		color: var(--accent);
		font-weight: 750;
	}
	.list button.on:focus-visible {
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 55%, transparent);
	}

	/* Handy: Blatt von unten */
	.list:global(.sheet-like) {
		inset: auto 0 0;
		width: 100%;
		max-width: none;
		max-height: 72%;
		padding: 18px 14px calc(18px + env(safe-area-inset-bottom));
		border-radius: 26px 26px 0 0;
		border-width: 1px 0 0;
		animation-name: rise;
		animation-duration: 0.24s;
	}
	.list:global(.sheet-like) .title {
		display: block;
		padding: 0 12px 10px;
		font-size: 16px;
	}
	.list:global(.sheet-like) button {
		min-height: 48px;
		font-size: 15px;
	}
	@keyframes rise {
		from {
			transform: translateY(40%);
			opacity: 0;
		}
	}
	@media (max-width: 820px) {
		.veil {
			background: var(--veil);
		}
	}
</style>
