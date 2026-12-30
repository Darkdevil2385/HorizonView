<script lang="ts">
	/** Knopf, Gesprächsfenster und Gestalt des Sprachassistenten */
	import { app } from '$lib/app.svelte';
	import { CLOSE, colorsOf, MAX_ASK } from '$lib/assist/assist';
	import { assist } from '$lib/assist/assist.svelte';
	import Luna from '$lib/assist/Luna.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	/** Beim Bearbeiten stört sie nur, außer man stellt sie gerade ein */
	const tuning = $derived(app.panel?.kind === 'settings' && app.panel.page === 'assist');
	const active = $derived(assist.on && (!app.editing || tuning));
	const usable = $derived(active && !guard.locked && !app.resting);
	const place = $derived(assist.config.place ?? 'right');
	const colors = $derived(colorsOf(assist.config, theme.world?.dots));
	const phrases = $derived.by(() => {
		const own = (assist.config.phrases ?? []).map((p) => p.text?.trim() ?? '').filter(Boolean);
		return own.length ? [...new Set(own)] : [t('Wie wird das Wetter heute?'), t('Welche Lichter sind an?'), t('Was kannst du alles?')];
	});
	$effect(() => {
		if (ha.status !== 'ready') untrack(() => assist.lost());
	});
	let text = $state('');
	let button = $state<HTMLElement>();
	let sheet = $state<HTMLElement>();
	let list = $state<HTMLElement>();
	/** So viel verdeckt die Bildschirmtastatur */
	let keyboard = $state(0);

	$effect(() => {
		if (assist.on) void assist.load();
	});
	$effect(() => {
		if (!usable && untrack(() => assist.open)) untrack(() => assist.hide());
	});
	// Sie sitzt auf der Oberkante des Fensters. Spricht jemand mit dem Sprachgerät, wartet sie auf dem Knopf.
	const rest = $derived(!usable ? undefined : assist.open ? sheet : assist.afar !== 'idle' ? button : undefined);
	$effect(() => {
		const el = rest;
		if (!el) return void (assist.seat = undefined);
		const measure = () => {
			const r = el.getBoundingClientRect();
			const wide = el === sheet;
			const inner = Math.min(r.width * 0.3, 120);
			assist.seat = { x: wide ? (place === 'left' ? r.left + inner : r.right - inner) : r.left + r.width / 2, y: r.top + 2, from: r.left, to: r.right };
		};
		measure();
		const watch = new ResizeObserver(measure);
		watch.observe(el);
		// Das Fenster fährt beim Öffnen herein
		const timer = setTimeout(measure, 400);
		addEventListener('resize', measure);
		// Das alles rückt das Fenster, ohne seine Größe zu ändern
		void [keyboard, tuning, app.dash?.look.navPhone];
		return () => (watch.disconnect(), clearTimeout(timer), removeEventListener('resize', measure));
	});
	$effect(() => {
		const view = window.visualViewport;
		if (!assist.open || !view) return;
		const measure = () => (keyboard = Math.max(0, innerHeight - view.height - view.offsetTop));
		measure();
		view.addEventListener('resize', measure);
		view.addEventListener('scroll', measure);
		return () => ((keyboard = 0), view.removeEventListener('resize', measure), view.removeEventListener('scroll', measure));
	});
	$effect(() => {
		void assist.lines;
		void assist.phase;
		list?.scrollTo({ top: list.scrollHeight });
	});
	// Von selbst schließen, wenn niemand mehr redet
	$effect(() => {
		const after = assist.config.close ?? CLOSE;
		if (!assist.open || !after || assist.phase !== 'idle' || text) return;
		const timer = setTimeout(() => assist.hide(), Math.max(0, assist.used + after * 1000 - Date.now()));
		return () => clearTimeout(timer);
	});
	const send = (say = text) => {
		assist.ask(say);
		text = '';
	};
	const mic = () => (assist.phase === 'idle' ? assist.listen() : assist.cease());
	const status = $derived({ idle: '', listening: t('Ich höre zu …'), thinking: t('Einen Moment …'), speaking: t('Ich spreche …') }[assist.mood]);
	/** Nur mit echter Tastatur gleich ins Feld, am Tablet verdeckte sie sonst die Hälfte */
	const ready = (el: HTMLElement) => {
		if (matchMedia('(hover: hover) and (pointer: fine)').matches) el.focus({ preventScroll: true });
	};
	const touched = () => (assist.used = Date.now());
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && assist.open && assist.hide()} />

{#if active}
	{#if assist.config.form !== 'ring'}<Luna />{/if}
	{#if usable}
		<div class={['corner', place, assist.mood, { tuning, dock: app.dash?.look.navPhone !== 'button' }]} style:--a={colors[0]} style:--b={colors[1]} style:--key="{keyboard}px" style:--level={assist.level}>
			{#if assist.open}
				<div class="sheet" bind:this={sheet} role="dialog" aria-label={assist.name} tabindex="-1" onpointerdown={touched}>
					<div class="head">
						<span class="who"><b class="cut">{assist.name}</b><small aria-live="polite">{status}</small></span>
						{#if assist.lines.length}<button class="round s" aria-label={t('Neues Gespräch')} title={t('Neues Gespräch')} onclick={() => assist.fresh()}><Icon name="mdi:refresh" /></button>{/if}
						<button class="round s" aria-label={t('Schließen')} title={t('Schließen')} onclick={() => assist.hide()}><Icon name="mdi:close" /></button>
					</div>
					<div class="talk" bind:this={list} aria-live="polite">
						{#each assist.lines as l (l.id)}<p class={[l.who, { bad: l.bad }]}>{l.text}</p>
						{:else}
							<span class="hello">{t('Schreib oder sag mir, was ich tun soll.')}</span>
							<div class="chips">{#each phrases as p (p)}<button class="chip" onclick={() => send(p)}>{p}</button>{/each}</div>
						{/each}
						{#if assist.phase === 'thinking' && !assist.lines.at(-1)?.open}<p class="it dots" aria-hidden="true"><i></i><i></i><i></i></p>{/if}
					</div>
					{#if assist.silent}<small class="why mute" role="status"><Icon name={assist.silent === 'none' ? 'mdi:microphone-off' : 'mdi:microphone-question'} size={18} />{assist.silent === 'none' ? t('Ich höre noch nichts. Wenn du gerade sprichst: Ist an diesem Gerät ein Mikrofon angeschlossen und eingeschaltet?') : t('Ich verstehe noch nichts. Sprich etwas lauter oder näher am Gerät.')}</small>{/if}
					{#if assist.ear === 'https' && !assist.lines.length}<small class="why">{t('Zum Sprechen braucht der Browser eine https-Adresse, die Kiosk-App oder ein Sprachgerät. Schreiben geht immer.')}</small>{/if}
					<form onsubmit={(e) => (e.preventDefault(), send())}>
						<input class="field" bind:value={text} maxlength={MAX_ASK} enterkeyhint="send" autocomplete="off" aria-label={t('Nachricht')} placeholder={t('Schreib {name}', { name: assist.name })} {@attach ready} oninput={touched} />
						{#if text.trim()}<button class="mic" aria-label={t('Senden')} title={t('Senden')}><Icon name="mdi:send" size={22} /></button>
						{:else if assist.phase !== 'idle'}<button type="button" class="mic on" aria-label={t('Anhalten')} title={t('Anhalten')} onclick={mic}><span class="ring"></span><Icon name={assist.phase === 'listening' ? 'mdi:microphone' : 'mdi:stop'} size={24} /></button>
						{:else if assist.ear === 'here' || assist.ear === 'device'}<button type="button" class="mic" aria-label={t('Sprechen')} title={assist.ear === 'device' ? t('Am Sprachgerät sprechen') : t('Sprechen')} onclick={mic}><Icon name={assist.ear === 'device' ? 'mdi:account-voice' : 'mdi:microphone'} size={24} /></button>{/if}
					</form>
				</div>
			{:else if (place !== 'none' || assist.afar !== 'idle') && (!app.panel || tuning)}
				<button class="orb" bind:this={button} aria-label={t('Mit {name} sprechen', { name: assist.name })} title={assist.name} onclick={() => assist.show()}><span class="ring"></span><span class="ring in"></span><Icon name="mdi:creation-outline" size={24} /></button>
			{/if}
		</div>
	{/if}
{/if}

<style>
	.corner {
		position: fixed;
		z-index: 60;
		right: calc(var(--right) + 20px);
		bottom: calc(max(var(--bottom), env(safe-area-inset-bottom)) + 18px);
	}
	.left {
		right: auto;
		left: calc(var(--side) + 20px);
	}
	/* Neben den Einstellungen, nicht darauf */
	.tuning:not(.left) {
		right: calc(var(--right) + var(--drawer) + 36px);
	}
	.orb,
	.mic {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		border-radius: 50%;
		color: #fff;
		background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--a) 70%, #0a1530), #070d1c 82%);
		box-shadow: 0 0 22px color-mix(in srgb, var(--a) 45%, transparent), 0 5px 18px #0006;
	}
	.orb {
		width: 60px;
		height: 60px;
	}
	.mic {
		width: 46px;
		height: 46px;
	}
	/* Zwei Bögen, die gegeneinander laufen */
	.ring {
		position: absolute;
		inset: 3px;
		border-radius: 50%;
		background: conic-gradient(from 0deg, transparent 8%, var(--b) 32%, transparent 40%, transparent 58%, var(--a) 86%, transparent 92%);
		mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
		animation: spin 9s linear infinite;
	}
	.in {
		inset: 8px;
		opacity: 0.6;
		animation: spin 6s linear infinite reverse;
	}
	.listening .ring {
		animation-duration: 2.6s;
		scale: calc(1 + var(--level) * 0.35);
		transition: scale 0.09s;
	}
	.thinking .ring {
		animation-duration: 0.9s;
	}
	.speaking .ring {
		animation-duration: 3.4s;
	}
	@keyframes spin {
		to {
			rotate: 360deg;
		}
	}
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 12px;
		width: min(390px, calc(100vw - 40px));
		max-height: min(56vh, 540px);
		padding: 16px;
		border-radius: var(--round);
		background: var(--sheet);
		backdrop-filter: blur(18px);
		border: 1px solid color-mix(in srgb, var(--b) 45%, transparent);
		box-shadow: 0 0 34px color-mix(in srgb, var(--a) 30%, transparent), 0 14px 44px #0007;
		translate: 0 calc(var(--key) * -1);
		animation: rise 0.28s ease-out;
		outline: none;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(26px);
		}
	}
	.head {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.who {
		flex: 1;
		display: grid;
		min-width: 0;
	}
	.who b {
		font-size: 17px;
	}
	.who small {
		min-height: 1.3em;
		color: var(--accent);
	}
	/* Dort hängen ihre Beine */
	.left .head {
		flex-direction: row-reverse;
		text-align: right;
	}
	.talk {
		display: flex;
		flex-direction: column;
		gap: 9px;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	p {
		max-width: 88%;
		margin: 0;
		padding: 9px 13px;
		border-radius: 16px;
		white-space: pre-line;
		overflow-wrap: anywhere;
		line-height: 1.45;
		user-select: text;
	}
	.me {
		align-self: end;
		border-bottom-right-radius: 5px;
		background: var(--accent);
		color: var(--on-accent);
	}
	.it {
		align-self: start;
		border-bottom-left-radius: 5px;
		background: var(--line);
	}
	.bad {
		border: 1px solid var(--bad);
	}
	.dots {
		display: flex;
		gap: 5px;
		padding: 14px;
	}
	i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: currentColor;
		animation: blink 1.1s infinite;
	}
	i:nth-child(2) {
		animation-delay: 0.18s;
	}
	i:nth-child(3) {
		animation-delay: 0.36s;
	}
	@keyframes blink {
		0%,
		70%,
		100% {
			opacity: 0.25;
		}
		35% {
			opacity: 0.9;
		}
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.hello,
	.why {
		opacity: 0.75;
	}
	.mute {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 8px;
	}
	form {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	form .field {
		flex: 1;
		min-width: 0;
	}
	@media (max-width: 820px) {
		.corner {
			bottom: calc(env(safe-area-inset-bottom) + 14px);
		}
		/* Dort steht am Handy die Leiste mit den Seiten */
		.dock {
			bottom: calc(env(safe-area-inset-bottom) + 92px);
		}
		.dock:has(.sheet) {
			bottom: calc(env(safe-area-inset-bottom) + 14px);
		}
		.tuning:not(.left) {
			right: 14px;
		}
	}
	@media (max-width: 560px) {
		.corner {
			right: calc(var(--right) + 14px);
		}
		.left {
			right: auto;
			left: 14px;
		}
		.sheet {
			width: calc(100vw - 28px);
			max-height: 52vh;
		}
	}
	:global(.low) .ring {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.ring,
		i,
		.sheet {
			animation: none;
		}
	}
</style>
