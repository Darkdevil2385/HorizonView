<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Kiosk, KioskCommand, Kiosks, KioskScreen } from '$lib/kiosks';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { flash } from '$lib/ui/spot';
	import { untrack } from 'svelte';

	/** Bildschirme mit der Kiosk-App: verbinden, einstellen, neu laden und aktualisieren */
	let { find }: { find?: string } = $props();
	const spot = (at: string) => untrack(() => find === at) && flash;
	const DEMO: Kiosks = {
		app: '0.3.4',
		port: 8099,
		pending: [],
		kiosks: [{ id: 'demo', name: t('Flur'), version: '0.3.4', online: true, seen: Date.now(), state: { on: true, full: true, volume: 40, muted: false, output: 'hdmi', outputs: [{ id: 'hdmi', name: 'HDMI' }, { id: 'usb', name: 'USB' }], keyboard: 'touch', ways: { screen: 'gnome', sound: 'wpctl' }, screen: { off: 5, brightness: 100, night: { on: true, from: '22:00', to: '06:00', off: 1, brightness: 40 } } } }]
	};
	let data = $state.raw<Kiosks | undefined>(ha.demo ? DEMO : undefined);
	let failed = $state(false);
	let opened = $state<string>();
	let codes = $state<Record<string, string>>({});
	let busy = $state('');
	/** Läuft gerade ein Update, zeigt der Knopf das bis zur neuen Fassung */
	let updating = $state<Record<string, number>>({});
	const open = $derived(opened ?? (data?.kiosks.length === 1 ? data.kiosks[0].id : ''));

	async function load() {
		if (ha.demo) return;
		try {
			data = await server.kiosks();
			failed = false;
		} catch {
			failed = true;
		}
	}
	$effect(() => {
		void load();
		const timer = setInterval(() => document.visibilityState === 'visible' && load(), 2500);
		return () => clearInterval(timer);
	});
	async function doing(what: string, fn: () => Promise<unknown>, done?: string) {
		busy = what;
		try {
			await fn();
			if (done) app.say(done);
			await load();
		} catch (error) {
			app.say((error as Error).message, true);
		}
		busy = '';
	}
	function send(k: Kiosk, command: KioskCommand, value?: unknown, done?: string) {
		if (ha.demo) return app.say(t('In der Vorschau ist kein Gerät verbunden.'));
		void doing('', async () => {
			await server.kioskCommand(k.id, command, value);
			setTimeout(load, 700);
		}, done);
	}
	const screen = (k: Kiosk, fn: (s: KioskScreen) => void) => {
		const next = structuredClone(k.state.screen!);
		fn(next);
		send(k, 'screen', next);
	};
	const accept = (id: string) => doing(id, () => server.kioskAccept(id, codes[id] ?? ''), t('Verbunden'));
	const minutes = (now: number) =>
		[...new Set([0, 1, 2, 5, 10, 15, 30, 60, now])].sort((a, b) => a - b).map((n) => [String(n), n ? (n === 1 ? t('1 Minute') : t('{n} Minuten', { n })) : t('Nie')] as const);
	const KEYBOARD = [['touch', t('Beim Tippen mit dem Finger')], ['always', t('Immer')], ['off', t('Nie')]] as const;
	const newer = (k: Kiosk) => Boolean(data?.app && k.version !== data.app);
	const outOfReach = (k: Kiosk) => (k.seen ? t('Nicht erreichbar') : t('Noch nicht gemeldet'));
	const updatingNow = (k: Kiosk) => newer(k) && !k.state.trouble && Date.now() - (updating[k.id] ?? 0) < 180_000;
	/** Befehl für ein neues Gerät. In der Seitenleiste von HA kennt der Browser nur dessen Adresse, der Port kommt vom Server. */
	const command = $derived.by(() => {
		const inside = location.pathname.includes('/hassio_ingress/') || ha.demo;
		if (inside && !data?.port) return;
		const near = /^(\d+\.){3}\d+$|\.local$|^homeassistant$/.test(location.hostname);
		const base = inside ? `http://${near ? location.hostname : 'homeassistant.local'}:${data!.port}` : location.origin;
		return `wget -qO- ${base}/hv/kiosk/setup | bash`;
	});
	async function copy() {
		try {
			await navigator.clipboard.writeText(command!);
			app.say(t('Kopiert'));
		} catch {
			app.say(t('Kopieren geht hier nicht. Bitte abtippen.'), true);
		}
	}
</script>

{#if failed && !data}<div class="empty"><Icon name="mdi:lan-disconnect" />{t('Der Server antwortet gerade nicht.')}</div>{/if}
{#each data?.pending ?? [] as p (p.id)}
	<form class="box wait" onsubmit={(e) => (e.preventDefault(), accept(p.id))}>
		<b class="cut"><Icon name="mdi:link-variant" size={18} />{t('„{name}“ möchte sich verbinden', { name: p.name })}</b>
		<small>{t('Gib den Code ein, der dort auf dem Bildschirm steht. Kennst du das Gerät nicht, lehne ab.')}</small>
		<div class="flex">
			<input class="field code" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" aria-label={t('Code')} bind:value={codes[p.id]} />
			<button class="btn primary" disabled={(codes[p.id] ?? '').replace(/\D/g, '').length !== 6 || busy === p.id}>{t('Verbinden')}</button>
			<button type="button" class="btn" onclick={() => doing(p.id, () => server.kioskRemove(p.id))}>{t('Ablehnen')}</button>
		</div>
	</form>
{/each}
<div class="list" {@attach spot('list')}>
	{#each data?.kiosks ?? [] as k (k.id)}
		{const s = $derived(k.state)}
		<div class="box">
			<button class="head" aria-expanded={open === k.id} onclick={() => (opened = open === k.id ? '-' : k.id)}>
				<span class={['sign', { off: !k.online }]}><Icon name={k.online && s.on === false ? 'mdi:monitor-off' : 'mdi:monitor-dashboard'} size={20} /></span>
				<span class="grow"><b class="cut">{k.name}</b><small class="cut">{k.online ? (s.on === false ? t('Bildschirm aus') : t('Bildschirm an')) : outOfReach(k)}{' · '}{t('App {version}', { version: k.version || '?' })}</small></span>
				{#if newer(k)}<span class="chip">{t('Update')}</span>{/if}
				<Icon name={open === k.id ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />
			</button>
			{#if open === k.id}
				{#if newer(k)}
					<div class="bar"><span class="grow">{t('App {version} ist im Add-on enthalten', { version: data?.app ?? '' })}</span><button class="btn primary" disabled={!k.online || updatingNow(k)} onclick={() => ((updating[k.id] = Date.now()), send(k, 'update'))}><Icon name="mdi:download" size={18} />{updatingNow(k) ? t('Wird eingespielt …') : t('Aktualisieren')}</button></div>
				{/if}
				{#if s.trouble}<p class="warn"><Icon name="mdi:alert-outline" size={18} /><span>{t('Update')}: {t(s.trouble)}</span></p>{/if}
				<fieldset disabled={!k.online}>
					<div class="flex">
						<button class="btn" onclick={() => send(k, s.on === false ? 'wake' : 'sleep')}><Icon name={s.on === false ? 'mdi:monitor' : 'mdi:monitor-off'} size={18} />{s.on === false ? t('Bildschirm an') : t('Bildschirm aus')}</button>
						<button class="btn" onclick={() => send(k, 'reload', undefined, t('Wird neu geladen'))}><Icon name="mdi:refresh" size={18} />{t('Neu laden')}</button>
						<button class="btn" disabled={s.on === false} onclick={() => send(k, 'full', s.full === false)}><Icon name={s.full === false ? 'mdi:fullscreen' : 'mdi:window-restore'} size={18} />{s.full === false ? t('Vollbild') : t('Als Fenster')}</button>
					</div>
					{#if s.screen}
						<h4>{t('Bildschirm')}</h4>
						<div class="bar pick"><span>{t('Aus nach')}</span><Select value={String(s.screen.off)} label={t('Aus nach')} options={minutes(s.screen.off)} onchange={(v) => screen(k, (x) => (x.off = Number(v)))} /></div>
						<div class="bar"><span class="name">{t('Helligkeit')}</span><Slider value={s.screen.brightness} min={10} step={5} label={t('Helligkeit')} disabled={!k.online} onset={(v) => screen(k, (x) => (x.brightness = v))} /><span class="num">{s.screen.brightness} %</span></div>
						<div class="bar"><span class="grow">{t('Nachts anders')}</span><Switch on={s.screen.night.on} label={t('Nachts anders')} disabled={!k.online} onchange={(on) => screen(k, (x) => (x.night.on = on))} /></div>
						{#if s.screen.night.on}
							<div class="bar">
								<label class="grow"><small>{t('Von')}</small><input class="field" type="time" value={s.screen.night.from} onchange={(e) => { const v = e.currentTarget.value; if (v) screen(k, (x) => (x.night.from = v)); }} /></label>
								<label class="grow"><small>{t('Bis')}</small><input class="field" type="time" value={s.screen.night.to} onchange={(e) => { const v = e.currentTarget.value; if (v) screen(k, (x) => (x.night.to = v)); }} /></label>
							</div>
							<div class="bar pick"><span>{t('Nachts aus nach')}</span><Select value={String(s.screen.night.off)} label={t('Nachts aus nach')} options={minutes(s.screen.night.off)} onchange={(v) => screen(k, (x) => (x.night.off = Number(v)))} /></div>
							<div class="bar"><span class="name">{t('Helligkeit nachts')}</span><Slider value={s.screen.night.brightness} min={10} step={5} label={t('Helligkeit nachts')} disabled={!k.online} onset={(v) => screen(k, (x) => (x.night.brightness = v))} /><span class="num">{s.screen.night.brightness} %</span></div>
						{/if}
					{/if}
					{#if s.ways?.sound && s.volume !== undefined}
						<h4>{t('Ton')}</h4>
						<div class="bar"><button class="round s" aria-label={s.muted ? t('Ton an') : t('Stumm')} aria-pressed={Boolean(s.muted)} onclick={() => send(k, 'mute', !s.muted)}><Icon name={s.muted ? 'mdi:volume-off' : 'mdi:volume-high'} size={18} /></button><Slider value={s.volume} label={t('Lautstärke')} disabled={!k.online} onset={(v) => send(k, 'volume', v)} /><span class="num">{s.volume} %</span></div>
						{#if s.outputs && s.outputs.length > 1}
							<div class="bar pick"><span>{t('Tonausgang')}</span><Select value={s.output ?? ''} label={t('Tonausgang')} options={s.outputs.map((o) => [o.id, o.name] as const)} onchange={(v) => send(k, 'output', v)} /></div>
						{/if}
						{#if s.outputs}
							<div class="flex"><button class="btn" onclick={() => send(k, 'tone', undefined, t('Testton läuft am Gerät'))}><Icon name="mdi:volume-source" size={18} />{t('Testton')}</button></div>
							<small>{s.outputs.length > 1 ? t('Nichts zu hören? Wähle einen anderen Ausgang und spiele den Testton noch einmal. Ein dunkler Bildschirm geht dafür an.') : t('Ein dunkler Bildschirm geht dafür an.')}</small>
						{/if}
					{/if}
					{#if s.keyboard}
						<h4>{t('Bedienung')}</h4>
						<div class="bar pick"><span>{t('Tastatur auf dem Bildschirm')}</span><Select value={s.keyboard} label={t('Tastatur auf dem Bildschirm')} options={KEYBOARD} onchange={(v) => send(k, 'keyboard', v)} /></div>
					{/if}
				</fieldset>
				<h4>{t('Gerät')}</h4>
				<label><small>{t('Name')}</small><input class="field" maxlength="60" value={k.name} onchange={(e) => { const v = e.currentTarget.value; if (!ha.demo) void doing('', () => server.kioskRename(k.id, v)); }} /></label>
				<div class="flex">
					<button class="btn" disabled={!k.online} onclick={() => confirm(t('App auf „{name}“ neu starten?', { name: k.name })) && send(k, 'restart', undefined, t('Startet neu'))}><Icon name="mdi:restart" size={18} />{t('App neu starten')}</button>
					<button class="btn" onclick={() => { if (!ha.demo && confirm(t('„{name}“ entfernen? Das Dashboard läuft dort weiter, lässt sich hier aber erst nach neuem Verbinden einstellen.', { name: k.name }))) void doing('', () => server.kioskRemove(k.id)); }}><Icon name="mdi:trash-can-outline" size={18} />{t('Entfernen')}</button>
				</div>
			{/if}
		</div>
	{/each}
	{#if data && !data.kiosks.length && !data.pending.length}<div class="empty"><Icon name="mdi:monitor-dashboard" />{t('Noch kein Wandgerät verbunden.')}</div>{/if}
</div>

<h3>{t('Gerät verbinden')}</h3>
<section {@attach spot('add')}>
	<small>{t('Läuft die App dort schon: fünfmal schnell in die linke obere Ecke tippen und „Mit HorizonView verbinden“ wählen. Der Code erscheint dann dort und das Gerät hier.')}</small>
	<details>
		<summary>{t('App auf einem neuen Gerät einrichten')}</summary>
		<small>{t('Für Linux mit Oberfläche, z. B. Debian, Ubuntu oder Raspberry Pi OS. Melde dich dort an, öffne das Terminal und füge diesen Befehl ein. Er lädt etwa 120 MB und braucht kein Passwort.')}</small>
		{#if command}
			<div class="flex"><code>{command}</code><button class="round s" aria-label={t('Kopieren')} onclick={copy}><Icon name="mdi:content-copy" size={18} /></button></div>
		{:else if data}
			<p class="warn"><Icon name="mdi:alert-outline" size={18} /><span>{t('Dafür braucht HorizonView einen eigenen Port. Trage ihn in Home Assistant beim Add-on unter Konfiguration → Netzwerk ein, z. B. 8099.')}</span></p>
		{/if}
	</details>
</section>

<style>
	section, .list, fieldset {
		display: grid;
		gap: 10px;
		min-width: 0;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	fieldset:disabled {
		opacity: 0.5;
	}
	.box {
		display: grid;
		gap: 10px;
		padding: 12px;
		border-radius: 16px;
		border: 1px solid var(--line);
		min-width: 0;
	}
	.wait {
		border-color: var(--accent);
	}
	.wait b {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 11px;
		width: 100%;
		text-align: left;
	}
	.head .grow {
		display: grid;
		min-width: 0;
	}
	.sign {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--accent) 20%, transparent);
	}
	.sign.off {
		background: var(--line);
		opacity: 0.6;
	}
	.flex {
		flex-wrap: wrap;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
	}
	.pick {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
	}
	.bar .name {
		flex: 0 0 92px;
	}
	.bar label, .box > label {
		display: grid;
		gap: 4px;
	}
	.num {
		flex: 0 0 46px;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.code {
		flex: 1;
		min-width: 110px;
		font-size: 20px;
		letter-spacing: 0.12em;
		text-align: center;
	}
	h4 {
		margin: 6px 0 0;
		font-size: 13px;
		opacity: 0.75;
	}
	code {
		flex: 1;
		min-width: 0;
		padding: 10px;
		border-radius: 10px;
		background: var(--line);
		overflow-wrap: anywhere;
		user-select: all;
		font-size: 12px;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
	}
	details[open] {
		display: grid;
		gap: 10px;
	}
	details .flex {
		flex-wrap: nowrap;
		margin-top: 8px;
	}
	.warn {
		display: flex;
		gap: 8px;
		margin: 0;
		color: var(--warn);
		font-size: 13px;
	}
	.warn :global(svg) {
		flex: none;
	}
</style>
