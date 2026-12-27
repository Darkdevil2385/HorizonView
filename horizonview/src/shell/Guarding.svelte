<script lang="ts">
	/** Nachfrage, PIN-Feld und gesperrter Bildschirm */
	import { app } from '$lib/app.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	const q = $derived(guard.asking);
	let pin = $state('');
	let error = $state('');
	let busy = $state(false);
	$effect(() => {
		if (!q) return;
		// Bleibt die Frage liegen, ist die Antwort Nein
		const timer = setTimeout(() => guard.answer(false), 60_000);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (!q) untrack(() => ((pin = error = ''), (busy = false)));
	});
	async function enter() {
		if (busy || pin.length < 4) return;
		busy = true;
		error = await guard.tryPin(pin);
		pin = '';
		busy = false;
	}
	const add = (n: string) => pin.length < 8 && ((pin += n), (error = ''));
	function keys(e: KeyboardEvent) {
		if (!q) return;
		e.stopPropagation();
		if (e.key === 'Escape') guard.answer(false);
		else if (q.level === 'pin' && /^\d$/.test(e.key)) add(e.key);
		else if (q.level === 'pin' && e.key === 'Backspace') pin = pin.slice(0, -1);
		else if (q.level === 'pin' && e.key === 'Enter') void enter();
		else return;
		e.preventDefault();
	}
	const focus = (el: HTMLElement) => {
		const last = document.activeElement as HTMLElement | null;
		el.focus({ preventScroll: true });
		return () => last?.isConnected && last.focus({ preventScroll: true });
	};

	// Sperren, wenn niemand mehr tippt
	let used = Date.now();
	$effect(() => {
		const after = guard.config.lock;
		if (!guard.works || !after || guard.locked || app.editing || app.setup) return;
		used = Date.now();
		const active = () => (used = Date.now());
		const types = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'];
		for (const type of types) window.addEventListener(type, active, { passive: true, capture: true });
		const timer = setInterval(() => Date.now() - used >= after * 1000 && guard.lock(), 1000);
		return () => {
			for (const type of types) window.removeEventListener(type, active, { capture: true });
			clearInterval(timer);
		};
	});
	$effect(() => {
		if (app.resting) untrack(() => guard.forget());
	});
	$effect(() => {
		const id = app.view?.id ?? '';
		void app.editing;
		untrack(() => guard.arrived(id));
	});

	// Tipp auf den gesperrten Bildschirm: kurz sagen, wie es weitergeht
	let told = $state(false);
	$effect(() => {
		if (!guard.bumps) return;
		told = true;
		const timer = setTimeout(() => (told = false), 3500);
		return () => clearTimeout(timer);
	});
	const tapped = (e: MouseEvent) => guard.locked && (e.target as HTMLElement).closest?.('main') && guard.bumps++;
	const byPin = $derived(Boolean(guard.config.lockPin && guard.hasPin));
	const HOLD = 900;
	let holding = $state(false);
	let timer = 0;
	function hold() {
		if (byPin) return;
		holding = true;
		clearTimeout(timer);
		timer = window.setTimeout(() => ((holding = false), void guard.unlock()), HOLD);
	}
	function release() {
		if (holding) guard.bumps++;
		holding = false;
		clearTimeout(timer);
	}
</script>

<svelte:window onkeydowncapture={keys} onclick={tapped} />

{#if guard.locked}
	<button class={['lock', { told: told || holding, holding }]} aria-label={byPin ? t('Mit PIN entsperren') : t('Zum Entsperren halten')} onpointerdown={hold} onpointerup={release} onpointerleave={release} onpointercancel={release} oncontextmenu={(e) => e.preventDefault()} onclick={(e) => (byPin || e.detail === 0) && guard.unlock()}><Icon name="mdi:lock-outline" size={22} /><span>{byPin ? t('Mit PIN entsperren') : t('Zum Entsperren halten')}</span></button>
{/if}
{#if q}
	<div class="ask">
		<button class="shade" tabindex="-1" aria-label={t('Abbrechen')} onclick={() => guard.answer(false)}></button>
		<div class="sheet" role="alertdialog" aria-modal="true" aria-label={q.texts.join(' ')} tabindex="-1" {@attach focus}>
			<span class="sign"><Icon name={q.level === 'pin' ? 'mdi:lock-outline' : 'mdi:shield-lock-outline'} size={28} /></span>
			{#each q.texts.slice(0, 4) as text (text)}<h2>{text}</h2>{/each}
			{#if q.level === 'pin'}
				<div class="code" role="status" aria-label={t('{n} Ziffern eingegeben', { n: pin.length })}>{#each { length: Math.max(4, pin.length) } as _, i (i)}<i class={{ on: i < pin.length }}></i>{/each}</div>
				<p class="bad" role="alert">{error}</p>
				<div class="keys">
					{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as n (n)}<button class="key" disabled={busy} onclick={() => add(n)}>{n}</button>{/each}
					<button class="key" aria-label={t('Letzte Ziffer löschen')} onclick={() => (pin = pin.slice(0, -1))}><Icon name="mdi:backspace-outline" /></button>
					<button class="key" disabled={busy} onclick={() => add('0')}>0</button>
					<button class="key go" aria-label={t('Bestätigen')} disabled={busy || pin.length < 4} onclick={enter}><Icon name="mdi:check" /></button>
				</div>
				<button class="btn" onclick={() => guard.answer(false)}>{t('Abbrechen')}</button>
			{:else}
				<div class="two"><button class="btn" onclick={() => guard.answer(false)}>{t('Abbrechen')}</button><button class="btn primary" onclick={() => guard.answer(true)}>{t('Ja')}</button></div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.lock {
		position: fixed;
		/* Unter dem Bildschirmschoner, über dem Dashboard */
		z-index: 26;
		right: calc(18px + var(--right));
		bottom: calc(18px + var(--bottom) + env(safe-area-inset-bottom));
		display: flex;
		align-items: center;
		min-width: 52px;
		height: 52px;
		padding: 0 15px;
		border-radius: 26px;
		background: linear-gradient(var(--accent), var(--accent)) no-repeat left / 0 100% var(--sheet);
		box-shadow: 0 6px 30px #0005;
		font-weight: 650;
		touch-action: none;
		user-select: none;
	}
	.lock span {
		max-width: 0;
		overflow: hidden;
		white-space: nowrap;
		transition: max-width 0.25s, margin 0.25s;
	}
	.told span {
		max-width: 260px;
		margin-left: 9px;
	}
	.holding {
		background-size: 100% 100%;
		color: var(--on-accent);
		transition: background-size 0.9s linear;
	}
	.ask {
		position: fixed;
		z-index: 82;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 16px;
	}
	.shade {
		position: absolute;
		inset: 0;
		border-radius: 0;
		background: #0008;
	}
	.sheet {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 12px;
		width: min(100%, 340px);
		max-height: 100%;
		overflow-y: auto;
		padding: 24px;
		border-radius: 28px;
		background: var(--sheet);
		box-shadow: 0 20px 70px #0007;
		text-align: center;
		outline: 0;
	}
	.sign {
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--accent) 22%, transparent);
	}
	h2 {
		font-size: 19px;
		overflow-wrap: anywhere;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		width: 100%;
		margin-top: 6px;
	}
	.two .btn {
		min-height: 52px;
	}
	.code {
		display: flex;
		gap: 12px;
		padding: 4px;
	}
	.code i {
		width: 13px;
		height: 13px;
		border-radius: 50%;
		border: 2px solid var(--dim);
	}
	.code .on {
		background: var(--accent);
		border-color: var(--accent);
	}
	.bad {
		min-height: 1.3em;
		margin: 0;
		color: var(--bad);
		font-size: 13.5px;
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(3, 78px);
		gap: 10px;
	}
	.key {
		display: grid;
		place-items: center;
		min-height: 58px;
		border-radius: 20px;
		background: var(--box);
		font-size: 22px;
		font-weight: 650;
	}
	.key:active {
		background: var(--hover);
	}
	.go:not(:disabled) {
		background: var(--accent);
		color: var(--on-accent);
	}
	@media (max-width: 820px) {
		.lock {
			bottom: calc(92px + env(safe-area-inset-bottom));
		}
	}
	@media (max-height: 560px) {
		.sheet {
			gap: 6px;
			padding: 14px;
		}
		.sign {
			display: none;
		}
		.key {
			min-height: 44px;
		}
	}
</style>
