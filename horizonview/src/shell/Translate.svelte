<script lang="ts">
	import { app, server } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import en from '$lib/en';
	import { t } from '$lib/i18n';
	import { checkLanguage, codeOf, FIXED, isCode, isGood, marksOf, nameOfLanguage, readLanguage, writeLanguage, wrongMarks } from '$lib/languages';
	import { issueUrl, repository } from '$lib/project';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import areas from 'virtual:areas';

	/** Übersetzen direkt in HorizonView: links der vorhandene Text, rechts der eigene */
	const KEYS = Object.keys(en);
	const PAGE = 50;
	const SOME = ['fr', 'nl', 'es', 'it', 'pl', 'pt', 'pt-BR', 'da', 'sv', 'nb', 'fi', 'cs', 'sk', 'hu', 'sl', 'hr', 'ro', 'bg', 'el', 'tr', 'uk', 'ru', 'lt', 'lv', 'et', 'ca', 'ja', 'ko'];
	const AREAS = [['', t('Alle Bereiche')], ['0', t('Auf den Seiten')], ['1', t('In den Karten')], ['2', t('Beim Bearbeiten')], ['3', t('Weitere')]];

	let code = $state(untrack(() => app.translating ?? ''));
	let name = $state('');
	/** Aus dem Programm und aus dem Haus. Leer in `own`: zurück zur mitgelieferten Fassung. */
	let shipped = $state.raw<Record<string, string>>({});
	let own = $state<Record<string, string>>({});
	let ready = $state(false);
	let from = $state<'en' | 'de'>('en');
	let show = $state<'open' | 'done' | 'wrong' | 'all'>('open');
	let area = $state('');
	let query = $state('');
	let start = $state(0);
	let fresh = $state(0);
	let sending = $state(false);
	let other = $state('');
	let changed = false;
	let list = $state<HTMLElement>();

	const valueOf = (key: string) => own[key] || shipped[key] || '';
	const now = $derived.by(() => checkLanguage({ ...shipped, ...Object.fromEntries(Object.entries(own).filter(([, text]) => text)) }, KEYS));
	const percent = $derived(Math.floor((now.done / KEYS.length) * 100));
	/** Bleibt beim Tippen stehen, sonst verschwände eine Zeile nach dem ersten Buchstaben */
	const keys = $derived.by(() => {
		void fresh;
		const [mode, at, find] = [show, area, query.trim().toLowerCase()];
		return untrack(() => {
			const hits = KEYS.map((key, i): [string, string] => [key, areas[i] ?? '3']).filter(([key, where]) => {
				if (at && where !== at) return false;
				const text = valueOf(key);
				if (mode !== 'all' && mode !== (!text.trim() ? 'open' : isGood(key, text) ? 'done' : 'wrong')) return false;
				return !find || [key, en[key], text].some((s) => s.toLowerCase().includes(find));
			});
			// Zuerst, was jeder sieht
			return hits.sort((a, b) => a[1].localeCompare(b[1])).map(([key]) => key);
		});
	});
	const page = $derived(keys.slice(start, start + PAGE));
	function turn(to: number) {
		// Bei „Offen“ rutscht nach, was noch fehlt
		if (show === 'open' && to > start) fresh++;
		else start = to;
		list?.scrollTo(0, 0);
	}
	const reset = () => (start = 0);

	async function begin(next: string, home = true) {
		try {
			const file = await app.languageFile(next);
			[code, name, shipped, own, ready, start] = [next, file.name, file.texts, { ...file.own }, true, 0];
			fresh++;
			// Eine neue Sprache fängt mit dem an, was Home Assistant schon kann
			if (home && !Object.keys(file.texts).length && !Object.keys(file.own).length) await takeHome();
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}
	if (untrack(() => code)) void begin(untrack(() => code));

	let fetching = $state(false);
	/** Füllt nur, was noch fehlt */
	async function takeHome() {
		fetching = true;
		try {
			const { wordsFromHome } = await import('$lib/ha/homeWords');
			const texts = Object.entries(await wordsFromHome(en, code)).filter(([key]) => !valueOf(key).trim());
			for (const [key, text] of texts) put(key, text);
			await save();
			fresh++;
			app.say(texts.length ? t('{n} Texte aus Home Assistant übernommen', { n: texts.length }) : t('In Home Assistant steht nichts Weiteres dafür.'));
		} catch {
			// Die Vorschau läuft auch ohne Home Assistant
			if (!ha.demo) app.say(t('Die Texte aus Home Assistant ließen sich nicht laden.'), true);
		} finally {
			fetching = false;
		}
	}

	// ---------- Speichern ----------
	let pending: Record<string, string> = {};
	let waiting: ReturnType<typeof setTimeout> | undefined;
	let phase = $state<'' | 'busy' | 'saved' | 'failed'>('');
	let last: Promise<unknown> = Promise.resolve();
	function put(key: string, text: string) {
		// Gleich wie mitgeliefert: keine eigene Fassung
		own[key] = pending[key] = text.trim() && text !== shipped[key] ? text : '';
		[phase, changed] = ['busy', true];
		clearTimeout(waiting);
		waiting = setTimeout(save, 800);
	}
	function save(): Promise<unknown> {
		clearTimeout(waiting);
		return (last = last.then(async () => {
			const texts = pending;
			if (!Object.keys(texts).length) return;
			pending = {};
			try {
				if (ha.demo) app.demoWords[code] = { code, name, texts: shipped, own: { ...own } };
				else await server.saveLanguage(code, name, texts);
				if (!app.extra.some((l) => l.code === code)) app.extra = [...app.extra, { code, name, own: 1, built: false }];
				phase = Object.keys(pending).length ? 'busy' : 'saved';
			} catch (e) {
				pending = { ...texts, ...pending };
				phase = 'failed';
				app.say((e as Error).message, true);
			}
		}));
	}
	async function close() {
		await save();
		if (phase === 'failed' && !confirm(t('Noch nicht alles ist gespeichert. Trotzdem schließen?'))) return;
		app.translating = undefined;
		if (changed && app.settings.language === code) await app.useLanguage(true);
	}
	async function apply() {
		await save();
		if (!(await app.saveSettings({ language: code }, name))) return;
		await app.useLanguage(true);
		changed = false;
	}
	async function drop() {
		if (!confirm(t('Alle eigenen Texte für „{name}“ löschen? Das lässt sich nicht rückgängig machen.', { name }))) return;
		try {
			await save();
			if (ha.demo) delete app.demoWords[code];
			else await server.removeLanguage(code);
			const built = app.extra.some((l) => l.code === code && l.built);
			if (!built) app.extra = app.extra.filter((l) => l.code !== code);
			if (app.settings.language === code) await (built ? app.useLanguage(true) : app.saveSettings({ language: 'en' }));
			[ready, code, own, changed, phase] = [false, '', {}, false, ''];
		} catch (e) {
			app.say((e as Error).message, true);
		}
	}

	// ---------- Datei ----------
	const all = () => Object.fromEntries(KEYS.map((key) => [key, valueOf(key)]));
	function download() {
		const link = document.createElement('a');
		link.href = URL.createObjectURL(new Blob([writeLanguage({ code, name, texts: all() }, KEYS)], { type: 'application/json' }));
		link.download = `${code}.json`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
	}
	async function upload(input: HTMLInputElement) {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		let read;
		try {
			read = readLanguage(JSON.parse(await file.text()));
		} catch {
			read = undefined;
		}
		if (!read) return app.say(t('Das ist keine Sprachdatei von HorizonView.'), true);
		if (!ready || read.code !== code) {
			await save();
			await begin(read.code, false);
			if (!ready || code !== read.code) return;
			name = read.name;
		}
		const report = checkLanguage(read.texts, KEYS);
		const texts = Object.entries(read.texts).filter(([key, text]) => key in en && text !== valueOf(key));
		const over = texts.filter(([key]) => valueOf(key)).length;
		if (over && !confirm(t('{n} Texte sind hier schon anders übersetzt. Mit denen aus der Datei überschreiben?', { n: over }))) return;
		for (const [key, text] of texts) put(key, text);
		await save();
		fresh++;
		const parts = [t('{n} Texte übernommen', { n: texts.length }), report.wrong.length && t('{n} zu prüfen', { n: report.wrong.length }), report.unknown.length && t('{n} unbekannte übersprungen', { n: report.unknown.length })];
		app.say(parts.filter(Boolean).join(' · '));
	}
	const form = $derived(issueUrl('sprache') + (issueUrl('sprache').includes('?') ? `&title=${encodeURIComponent(`Sprache: ${name} (${code})`)}&version=${encodeURIComponent(app.boot?.version ?? '')}&stand=${encodeURIComponent(`${now.done} / ${KEYS.length}${now.wrong.length ? `, ${now.wrong.length} ⚠` : ''}`)}` : ''));

	const choices = $derived(SOME.filter((c) => !app.extra.some((l) => l.code === c)).map((c): [string, string] => [c, nameOfLanguage(c)]).sort((a, b) => a[1].localeCompare(b[1])));
	const typed = $derived(codeOf(other));
	function startTyped() {
		if (FIXED.includes(typed)) app.say(t('Deutsch und Englisch gehören schon dazu.'), true);
		else if (isCode(typed)) void begin(typed);
		else app.say(t('Das Kürzel hat zwei oder drei Buchstaben, z. B. fr oder pt-BR.'), true);
	}
	/** Platzhalter an der Schreibmarke einsetzen */
	function insert(key: string, mark: string) {
		const box = document.getElementById(`tr-${KEYS.indexOf(key)}`) as HTMLTextAreaElement;
		const at = document.activeElement === box ? box.selectionStart : box.value.length;
		put(key, box.value.slice(0, at) + mark + box.value.slice(at));
	}
	const pretty = (mark: string) => (mark === '{wert}' ? '{value}' : mark);
	const nice = (text: string) => (from === 'de' ? text : text.replaceAll('{wert}', '{value}'));
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (e.stopImmediatePropagation(), void close())} onbeforeunload={(e) => phase === 'busy' && e.preventDefault()} />

<div class="translate" role="dialog" aria-modal="true" aria-label={t('Übersetzen')}>
	<header>
		<div class="flex">
			{#if ready}<button class="round" aria-label={t('Andere Sprache')} title={t('Andere Sprache')} onclick={async () => (await save(), (ready = false))}><Icon name="mdi:arrow-left" /></button>{/if}
			<div class="grow"><h3 class="cut">{ready ? name : t('Übersetzen')}</h3>{#if ready}<small class="cut" role="status">{phase === 'busy' ? t('Speichert …') : phase === 'failed' ? t('Nicht gespeichert') : phase === 'saved' ? t('Gespeichert') : code}</small>{/if}</div>
		</div>
		{#if ready}<div class="progress" title="{now.done} / {KEYS.length}"><span><b>{percent} %</b><small>{t('{n} von {all} Texten', { n: now.done, all: KEYS.length })}</small></span><i><i style:width="{(now.done / KEYS.length) * 100}%"></i></i></div>{/if}
		<button class="btn primary" onclick={close}><Icon name="mdi:check" size={18} />{t('Fertig')}</button>
	</header>
	{#if !ready}
		<div class="scroll"><div class="choose">
			<p>{t('Links steht der vorhandene Text, rechts schreibst du deinen. Alles wird von selbst gespeichert und gilt bei dir sofort. Was noch fehlt, erscheint auf Englisch.')} {t('Einen Teil der Wörter bringt Home Assistant schon mit, die sind gleich eingetragen.')}</p>
			{#if app.extra.length}
				<h3>{t('Weiter übersetzen')}</h3>
				<div class="box">{#each app.extra as l (l.code)}<button class="line" onclick={() => begin(l.code)}><Icon name="mdi:translate" size={20} /><span class="grow cut">{l.name}</span><small>{l.own ? t('{n} eigene Texte', { n: l.own }) : l.code}</small><Icon name="mdi:chevron-right" size={18} /></button>{/each}</div>
			{/if}
			<h3>{t('Neue Sprache')}</h3>
			<div class="chips">{#each choices as [id, label] (id)}<button class="chip" lang={id} onclick={() => begin(id)}>{label}</button>{/each}</div>
			<form class="flex" onsubmit={(e) => (e.preventDefault(), startTyped())}><input class="field" placeholder={t('Andere, als Kürzel, z. B. is')} aria-label={t('Kürzel der Sprache')} autocapitalize="off" maxlength="7" bind:value={other} /><button class="btn" disabled={!other.trim()}>{t('Anfangen')}</button></form>
			<label class="btn"><Icon name="mdi:file-import-outline" size={18} />{t('Sprachdatei einlesen')}<input type="file" accept=".json,application/json" onchange={(e) => upload(e.currentTarget)} /></label>
		</div></div>
	{:else}
		<div class="tools">
			<input class="field" type="search" placeholder={t('Text suchen')} aria-label={t('Text suchen')} bind:value={query} oninput={reset} />
			<div class="chips">
				{#each [['open', t('Offen'), now.missing.length], ['done', t('Übersetzt'), now.done], ['wrong', t('Prüfen'), now.wrong.length], ['all', t('Alle'), KEYS.length]] as const as [id, label, n] (id)}<button class={['chip', { on: show === id }]} aria-pressed={show === id} onclick={() => ((show = id), fresh++, reset())}>{label} {n}</button>{/each}
			</div>
			<select class="field" aria-label={t('Bereich')} bind:value={area} onchange={reset}>{#each AREAS as [id, label] (id)}<option value={id}>{label}</option>{/each}</select>
			<select class="field" aria-label={t('Übersetzen aus')} bind:value={from}><option value="en">English</option><option value="de">Deutsch</option></select>
		</div>
		<div class="scroll" bind:this={list}>
			{#each page as key (key)}
				{const text = $derived(valueOf(key))}
				{const marks = $derived([...new Set(marksOf(key))])}
				{const wrong = $derived(text.trim() ? wrongMarks(key, text) : { lost: [], extra: [] })}
				<div class="pair">
					<div class="source"><span lang={from}>{nice(from === 'en' ? en[key] : key)}</span><small lang={from === 'en' ? 'de' : 'en'}>{from === 'en' ? key : en[key]}</small></div>
					<div class="target">
						<div class="write"><textarea class="field" id="tr-{KEYS.indexOf(key)}" rows="1" lang={code} aria-label={nice(en[key])} value={text} oninput={(e) => put(key, e.currentTarget.value)}></textarea>
							{#if !text}<button class="round s" aria-label={t('Bleibt so')} title={t('Bleibt so')} onclick={() => put(key, nice(en[key]))}><Icon name="mdi:equal" size={17} /></button>{/if}</div>
						{#if marks.length}<div class="chips">{#each marks as m (m)}<button class="chip mark" onpointerdown={(e) => e.preventDefault()} onclick={() => insert(key, pretty(m))}>{pretty(m)}</button>{/each}</div>{/if}
						{#if wrong.lost.length}<small class="bad" role="alert">{t('Hier fehlt noch: {marks}', { marks: wrong.lost.map(pretty).join(' ') })}</small>{/if}
						{#if wrong.extra.length}<small class="bad" role="alert">{t('Das gehört hier nicht hin: {marks}', { marks: wrong.extra.map(pretty).join(' ') })}</small>{/if}
					</div>
				</div>
			{:else}
				<div class="empty"><Icon name={show === 'open' && !query ? 'mdi:party-popper' : 'mdi:magnify-close'} />{show === 'open' && !query ? t('Hier ist alles übersetzt.') : t('Nichts gefunden')}</div>
			{/each}
			{#if keys.length > PAGE || start}
				<div class="turn">
					<button class="btn" disabled={!start} onclick={() => turn(Math.max(0, start - PAGE))}><Icon name="mdi:chevron-left" size={18} />{t('Zurück')}</button>
					<small>{start + 1}–{Math.min(keys.length, start + PAGE)} / {keys.length}</small>
					<button class="btn" disabled={start + PAGE >= keys.length} onclick={() => turn(start + PAGE)}>{t('Weiter')}<Icon name="mdi:chevron-right" size={18} /></button>
				</div>
			{/if}
		</div>
		<footer>
			{#if app.settings.language !== code}<button class="btn" disabled={!now.done} onclick={apply}><Icon name="mdi:eye-outline" size={18} />{t('Sprache verwenden')}</button>{/if}
			<button class="btn" disabled={!now.done} onclick={() => (sending = true)}><Icon name="mdi:account-group-outline" size={18} />{t('Für alle einreichen')}</button>
			<button class="btn" disabled={fetching || !now.missing.length} onclick={takeHome}><Icon name="mdi:home-assistant" size={18} />{fetching ? t('Wird geholt …') : t('Aus Home Assistant ergänzen')}</button>
			<button class="btn" disabled={!now.done && !now.wrong.length} onclick={download}><Icon name="mdi:download" size={18} />{t('Als Datei sichern')}</button>
			<label class="btn"><Icon name="mdi:file-import-outline" size={18} />{t('Datei einlesen')}<input type="file" accept=".json,application/json" onchange={(e) => upload(e.currentTarget)} /></label>
			{#if Object.values(own).some(Boolean)}<button class="btn bad" onclick={drop}><Icon name="mdi:trash-can-outline" size={18} />{t('Eigene Texte löschen')}</button>{/if}
		</footer>
	{/if}
	{#if sending}
		<div class="cover"><div class="card" role="dialog" aria-modal="true" aria-label={t('Für alle einreichen')}>
			<div class="between"><h3>{t('Für alle einreichen')}</h3><button class="round s" aria-label={t('Schließen')} onclick={() => (sending = false)}><Icon name="mdi:close" /></button></div>
			<p>{t('So bekommen auch andere deine Übersetzung mit einem der nächsten Updates. Sie muss nicht vollständig sein.')}</p>
			{#if now.wrong.length}<button class="btn" onclick={() => ((sending = false), (show = 'wrong'), fresh++, reset())}><Icon name="mdi:alert-outline" size={18} />{t('Vorher {n} Texte prüfen', { n: now.wrong.length })}</button>{/if}
			<ol>
				<li><button class="btn primary" onclick={download}><Icon name="mdi:download" size={18} />{t('Datei speichern')} ({code}.json)</button></li>
				<li>{#if repository}<a class="btn primary" href={form} target="_blank" rel="noopener noreferrer"><Icon name="mdi:open-in-new" size={18} />{t('GitHub öffnen')}</a>{/if}</li>
				<li>{t('Zieh die Datei dort in das Feld „Sprachdatei“ und schick das Formular ab.')}</li>
			</ol>
			<small>{t('In der Datei stehen nur die Texte von HorizonView, nichts aus deinem Zuhause. Du brauchst ein Konto bei GitHub, und die Meldung ist öffentlich.')}</small>
		</div></div>
	{/if}
</div>

<style>
	.translate {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		flex-direction: column;
		background: linear-gradient(var(--sheet), var(--sheet)) var(--rail);
		color: var(--fg);
	}
	header,
	.tools,
	footer {
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px 14px;
		padding: 10px 16px;
	}
	header {
		justify-content: space-between;
		padding-top: max(10px, env(safe-area-inset-top));
		border-bottom: 1px solid var(--line);
	}
	header > .flex {
		min-width: 0;
	}
	header small {
		display: block;
	}
	.progress {
		flex: 1;
		display: grid;
		gap: 5px;
		max-width: 380px;
	}
	.progress > span {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		font-size: 13px;
	}
	.progress > i {
		height: 6px;
		border-radius: 3px;
		background: var(--box);
		overflow: hidden;
	}
	.progress i i {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.3s;
	}
	.tools {
		border-bottom: 1px solid var(--line);
	}
	.tools > input {
		flex: 1 1 200px;
		min-width: 0;
	}
	.tools > select {
		flex: 0 0 auto;
		width: auto;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.choose {
		display: grid;
		justify-items: start;
		gap: 14px;
		max-width: 680px;
		margin: 0 auto;
		padding: 24px 16px;
	}
	.choose > form,
	.choose > .box {
		width: 100%;
	}
	p {
		margin: 0;
		line-height: 1.5;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 8px 20px;
		max-width: 1200px;
		margin: 0 auto;
		padding: 12px 16px;
		border-bottom: 1px solid var(--line);
	}
	.source,
	.target {
		display: grid;
		align-content: start;
		gap: 6px;
		line-height: 1.4;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.write {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.write > .round {
		flex: none;
	}
	textarea {
		field-sizing: content;
		min-height: 40px;
		resize: vertical;
		line-height: 1.4;
	}
	.mark {
		font-family: ui-monospace, monospace;
	}
	small.bad {
		color: var(--bad, #ff8a80);
	}
	.turn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: 16px;
	}
	footer {
		flex-wrap: wrap;
		padding-bottom: max(10px, env(safe-area-inset-bottom));
		border-top: 1px solid var(--line);
	}
	label.btn {
		cursor: pointer;
	}
	label input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	label.btn:focus-within {
		outline: 2px solid var(--accent);
	}
	.cover {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 16px;
		overflow-y: auto;
		background: #0008;
	}
	.card {
		display: grid;
		gap: 14px;
		width: min(100%, 460px);
		padding: 20px;
		border-radius: 20px;
		background: linear-gradient(var(--sheet), var(--sheet)) var(--rail);
	}
	ol {
		display: grid;
		gap: 12px;
		margin: 0;
		padding-left: 22px;
	}
	@media (max-width: 720px) {
		header {
			flex-wrap: wrap;
		}
		.progress {
			order: 3;
			flex: 1 0 100%;
			max-width: none;
		}
		.tools {
			flex-wrap: wrap;
		}
		.tools > select {
			flex: 1;
		}
		.pair {
			grid-template-columns: minmax(0, 1fr);
		}
		footer {
			flex-wrap: nowrap;
			overflow-x: auto;
		}
		footer > .btn {
			flex: none;
		}
	}
</style>
