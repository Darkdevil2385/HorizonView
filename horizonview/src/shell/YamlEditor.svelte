<script lang="ts">
	import { cardDef, cards } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { applyEdit, checkYaml, fixAll, type Known, type Problem } from '$lib/import/check';
	import { readOwn, toYaml } from '$lib/import/own';
	import { allCards, inside } from '$lib/layout/tree';
	import type { Card, Dashboard } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { onDestroy, tick, untrack } from 'svelte';
	import { downloadYaml, listed } from './dashboardFiles.svelte';

	/** Großes Fenster für ein Dashboard als YAML: mit Zeilennummern, Fehlern und Korrekturen */
	const LINE = 20;
	const PAD = 12;
	const all = $derived(listed());
	const id = $derived(all.some((d) => d.id === app.yaml) ? app.yaml! : app.dash!.id);
	/** Das offene lässt sich vor dem Speichern ansehen, die anderen werden gleich gespeichert */
	const mine = $derived(id === app.dash!.id);
	const shown = $derived(all.find((d) => d.id === id)!);
	const source = $derived(toYaml(shown));
	let typed = $state<string>();
	const text = $derived(typed ?? source);
	const changed = $derived(typed !== undefined && typed !== source);
	const lines = $derived(text.split('\n'));
	const known: Known = { def: cardDef, types: cards.map((c) => c.type), entities: untrack(() => (ha.loaded ? ha.ids() : [])) };

	let problems = $state.raw<Problem[]>(untrack(() => checkYaml(text, known)));
	const errors = $derived(problems.filter((p) => p.level === 'error').length);
	/** So viele Stellen lassen sich auf einmal korrigieren. Nach einem Schreibfehler zeigen sich die weiteren erst beim Versuch. */
	const countSure = () => (problems.length === 1 && errors ? fixAll(text, known).count : problems.filter((p) => p.fix && !p.guess).length);
	let sure = $state(untrack(countSure));
	/** Zu diesem Text gehören die Meldungen */
	let checked = $state.raw(untrack(() => text));
	const fresh = $derived(checked === text);
	let timer = 0;
	function check() {
		clearTimeout(timer);
		problems = checkYaml(text, known);
		sure = countSure();
		checked = text;
	}
	function later() {
		clearTimeout(timer);
		timer = window.setTimeout(check, 350);
	}
	onDestroy(() => clearTimeout(timer));

	let box = $state<HTMLTextAreaElement>();
	let top = $state(0);
	let left = $state(0);
	let height = $state(400);
	let at = $state(0);
	let note = $state.raw<{ text: string; bad?: boolean; back?: boolean }>();
	// Vielleicht hat ein anderes Gerät inzwischen etwas geändert
	void app.refreshList();
	// Nur zeichnen, was zu sehen ist: ein Dashboard hat schnell tausend Zeilen
	const from = $derived(Math.max(0, Math.floor((top - PAD) / LINE) - 5));
	const rows = $derived(lines.slice(from, from + Math.ceil(height / LINE) + 12));
	const marks = $derived.by(() => {
		const out = new Map<number, Problem['level']>();
		if (fresh) for (const p of problems) if (out.get(p.line) !== 'error') out.set(p.line, p.level);
		return out;
	});
	const digits = $derived(String(lines.length).length);

	/** Einfärben: Angabe, Text, Zahl und Kommentar */
	function parts(line: string): [string, string][] {
		if (/^\s*#/.test(line)) return [['note', line]];
		const m = /^(\s*(?:- )*)((?:"[^"]*"|'[^']*'|[\w-]+):(?=\s|$))?(.*)$/.exec(line);
		if (!m) return [['', line]];
		const value = m[3].trim();
		return [['dash', m[1]], ['key', m[2] ?? ''], [/^-?\d+(\.\d+)?$|^(true|false|null)$/.test(value) ? 'num' : /^[a-z_]+\.[a-z0-9_]+$/.test(value) ? 'id' : 'text', m[3]]];
	}

	const starts = (n: number) => lines.slice(0, n).reduce((sum, l) => sum + l.length + 1, 0);
	/** Zeile in die Mitte holen, ohne Angabe steht die Einfügemarke an ihrem Ende */
	function jump(line: number, a = lines[line]?.length ?? 0, b = a) {
		if (!box) return;
		const start = starts(line);
		box.focus({ preventScroll: true });
		box.setSelectionRange(start + a, start + b);
		box.scrollTo({ top: Math.max(0, PAD + line * LINE - height / 2 + LINE), left: Math.max(0, b * 7.3 - box.clientWidth + 60) });
		at = line;
	}
	function where() {
		if (box) at = box.value.slice(0, box.selectionStart).split('\n').length - 1;
	}
	/** Text ändern, ohne dass Strg+Z verloren geht: nur das Stück ersetzen, das sich unterscheidet */
	async function write(next: string) {
		if (!box || next === text) return;
		const old = box.value;
		let a = 0;
		while (a < old.length && old[a] === next[a]) a++;
		let b = 0;
		while (b < old.length - a && b < next.length - a && old[old.length - 1 - b] === next[next.length - 1 - b]) b++;
		const scroll = [box.scrollLeft, box.scrollTop] as const;
		box.focus({ preventScroll: true });
		box.setSelectionRange(a, old.length - b);
		const piece = next.slice(a, next.length - b);
		if (!document.execCommand(piece ? 'insertText' : 'delete', false, piece)) typed = next;
		await tick();
		if (box.value !== next) typed = next;
		await tick();
		box.scrollTo(...scroll);
		check();
	}
	async function repair(p: Problem) {
		await write(applyEdit(text, p.fix!));
		jump(Math.min(p.line, lines.length - 1));
	}
	async function repairAll() {
		const { text: next, count } = fixAll(text, known);
		await write(next);
		app.say(count === 1 ? t('Eine Stelle korrigiert') : t('{n} Stellen korrigiert', { n: count }));
	}
	function key(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') return e.preventDefault(), finder?.select();
		if (!box || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
		// Tab rückt ein. Mit Umschalt verlässt er das Feld wie gewohnt.
		if (e.key === 'Tab' && !e.shiftKey) {
			e.preventDefault();
			document.execCommand('insertText', false, '  ');
		} else if (e.key === 'Enter') {
			const line = box.value.slice(box.value.lastIndexOf('\n', box.selectionStart - 1) + 1, box.selectionStart);
			const lead = /^(\s*)(- )?/.exec(line)!;
			e.preventDefault();
			document.execCommand('insertText', false, `\n${lead[1]}${lead[2] ? '  ' : ''}${/:\s*$/.test(line) ? '  ' : ''}`);
		}
	}

	let query = $state('');
	let finder = $state<HTMLInputElement>();
	const hits = $derived(query.trim().length > 1 ? lines.flatMap((l, n) => (l.toLowerCase().includes(query.trim().toLowerCase()) ? [n] : [])) : []);
	let hit = $state(-1);
	function find(step: number) {
		if (!hits.length) return;
		hit = (hit + step + hits.length) % hits.length;
		const a = lines[hits[hit]].toLowerCase().indexOf(query.trim().toLowerCase());
		jump(hits[hit], a, a + query.trim().length);
		finder?.focus({ preventScroll: true });
	}

	/** Seiten und Karten zum Hinspringen */
	const outline = $derived.by(() => {
		const out: { line: number; name: string; icon: string; level: number }[] = [];
		const place = new Map<string, number>();
		lines.forEach((l, n) => {
			const m = /^\s*(?:- )*id:\s+['"]?([^'"\s]+)/.exec(l);
			if (m && !place.has(m[1])) place.set(m[1], n);
		});
		const put = (id: string, name: string, icon: string, level: number) => place.has(id) && out.push({ line: place.get(id)!, name, icon, level });
		const card = (c: Card, level: number) => {
			const def = cardDef(c.type);
			put(c.id, String(c.config?.title || c.config?.name || t(def?.name ?? c.type)), def?.icon ?? 'mdi:card-outline', level);
			for (const x of inside(c)) card(x, level + 1);
		};
		for (const v of shown.views) {
			put(v.id, v.name, v.icon, 0);
			for (const c of v.rows.flatMap((r) => r.columns).flatMap((c) => c.cards)) card(c, 1);
		}
		return out.sort((a, b) => a.line - b.line);
	});
	const current = $derived(outline.findLast((o) => o.line <= at));

	const leave = () => !changed || confirm(t('Ungespeicherte Änderungen verwerfen?'));
	function close() {
		if (leave()) app.yaml = undefined;
	}
	async function choose(select: HTMLSelectElement) {
		const next = select.value;
		if (!leave()) return void (select.value = id);
		typed = note = undefined;
		app.yaml = next;
		await tick();
		check();
		box?.scrollTo(0, 0);
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			app.say(t('Kopiert'));
		} catch {
			// Ohne https erlaubt der Browser das nicht so, über die Markierung aber meist schon
			box?.select();
			if (document.execCommand('copy')) app.say(t('Kopiert'));
			else note = { text: t('Der Browser erlaubt das Kopieren hier nicht. Der Text ist markiert, kopiere ihn von Hand oder speichere die Datei.'), bad: true };
		}
	}
	async function upload(input: HTMLInputElement) {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		let next = (await file.text()).replace(/\r\n?/g, '\n').replace(/^\ufeff/, '');
		if (/^\s*\{/.test(next))
			try {
				next = toYaml(JSON.parse(next));
			} catch {
				// Kein sauberes JSON: so zeigen, wie es ist
			}
		await write(next);
		box?.scrollTo(0, 0);
		note = undefined;
		if (!errors)
			try {
				note = { text: difference(shown, readOwn(next)) };
			} catch {
				// Steht dann schon bei den Fehlern
			}
	}
	/** Was die Datei am Dashboard ändert. Leicht erwischt man eine ältere mit demselben Namen. */
	function difference(old: Dashboard, next: Dashboard): string {
		const { rev: _a, ...a } = readOwn(toYaml(old));
		const { rev: _b, ...b } = next;
		const other = next.id !== old.id && app.list.find((d) => d.id === next.id);
		if (other) return t('Achtung: Diese Datei gehört zum Dashboard „{name}“.', { name: other.name });
		if (JSON.stringify(a) === JSON.stringify(b)) return t('Diese Datei ist genau wie das Dashboard, es ändert sich nichts. Ist es die richtige?');
		const cards = (d: { views: Dashboard['views'] }) => new Map(d.views.flatMap(allCards).map((c) => [c.id, c]));
		const [from, to] = [cards(a), cards(b)];
		const name = (c: Card) => t(cardDef(c.type)?.name ?? c.type);
		const fresh = [...to.values()].filter((c) => !from.has(c.id));
		const gone = [...from.values()].filter((c) => !to.has(c.id));
		const moved = [...to.values()].filter((c) => from.has(c.id) && JSON.stringify(from.get(c.id)) !== JSON.stringify(c)).length;
		const names = (list: Card[]) => list.slice(0, 5).map(name).join(', ') + (list.length > 5 ? ' …' : '');
		return [t('Datei eingelesen, noch nicht gespeichert.'), fresh.length && t('Neu: {names}.', { names: names(fresh) }), gone.length && t('Fällt weg: {names}.', { names: names(gone) }), moved && t('Geänderte Karten: {n}.', { n: moved })].filter(Boolean).join(' ');
	}
	/** Geprüfter Text, sonst springt es zum ersten Fehler */
	function ready(): Dashboard | undefined {
		check();
		if (errors) return void jump(problems.find((p) => p.level === 'error')!.line);
		try {
			return readOwn(text);
		} catch (e) {
			note = { text: (e as Error).message, bad: true };
		}
	}
	/** Im offenen Dashboard zeigen */
	function put(next: Dashboard) {
		app.change((d) => {
			for (const key of Object.keys(d)) if (!(key in next)) delete (d as unknown as Record<string, unknown>)[key];
			Object.assign(d, { ...next, id: d.id, rev: d.rev });
		});
		if (!app.dash!.views.some((v) => v.id === app.viewId)) app.go(app.dash!.views[0].id);
		typed = undefined;
	}
	function preview() {
		const next = ready();
		if (!next) return;
		put(next);
		app.yaml = undefined;
		app.say(t('Übernommen. „Fertig“ speichert es, „Rückgängig“ nimmt es zurück.'));
	}
	async function save() {
		const next = ready();
		if (!next) return;
		if (mine) {
			put(next);
			if (await app.save()) app.yaml = undefined;
		} else if (await app.saveOther({ ...next, id, rev: shown.rev })) {
			typed = undefined;
			await tick();
			check();
			note = { text: t('„{name}“ ist gespeichert. Offene Geräte zeigen es gleich von selbst.', { name: shown.name }), back: true };
		}
	}
	async function takeBack() {
		await app.takeBack();
		typed = note = undefined;
		await tick();
		check();
	}
	function focus(el: HTMLElement) {
		const last = document.activeElement as HTMLElement | null;
		el.focus({ preventScroll: true });
		return () => last?.isConnected && last.focus({ preventScroll: true });
	}
</script>

<svelte:window onkeydowncapture={(e) => e.key === 'Escape' && (e.stopImmediatePropagation(), close())} onbeforeunload={(e) => changed && e.preventDefault()} />

<div class="cover">
	<button class="behind" tabindex="-1" aria-label={t('Schließen')} onclick={close}></button>
	<div class="window" role="dialog" aria-modal="true" aria-label="YAML" tabindex="-1" {@attach focus}>
		<header>
			<h3>YAML</h3>
			{#if all.length > 1}<select class="field" aria-label={t('Dashboard')} value={id} onchange={(e) => void choose(e.currentTarget)}>{#each all as d (d.id)}<option value={d.id}>{d.name}</option>{/each}</select>{:else}<span class="cut">{all[0].name}</span>{/if}
			<form class="find" onsubmit={(e) => (e.preventDefault(), find(1))}>
				<input class="field" type="search" placeholder={t('Text suchen')} aria-label={t('Text suchen')} bind:this={finder} bind:value={query} oninput={() => (hit = -1)} />
				{#if query.trim().length > 1}<small role="status">{hits.length ? `${hit + 1} / ${hits.length}` : t('Nichts gefunden')}</small>
					<button type="button" class="round s" aria-label={t('Vorheriger Treffer')} disabled={!hits.length} onclick={() => find(-1)}><Icon name="mdi:chevron-up" size={18} /></button>
					<button class="round s" aria-label={t('Nächster Treffer')} disabled={!hits.length}><Icon name="mdi:chevron-down" size={18} /></button>{/if}
			</form>
			<button class="round s" aria-label={t('Schließen')} onclick={close}><Icon name="mdi:close" /></button>
		</header>
		<div class="middle">
			<nav aria-label={t('Seiten und Karten')}>
				{#each outline as o (o.line)}<button class={['jump', { on: o === current, page: !o.level }]} style:padding-left="{10 + o.level * 14}px" onclick={() => jump(o.line)}><Icon name={o.icon} size={16} /><span class="cut">{o.name}</span></button>{/each}
			</nav>
			<div class="paper" style:--digits={digits}>
				<div class="numbers" aria-hidden="true"><div style:transform="translateY({PAD + from * LINE - top}px)">{#each rows as _, n (from + n)}<i class={[marks.get(from + n), { on: from + n === at }]}>{from + n + 1}</i>{/each}</div></div>
				<div class="code">
					<pre aria-hidden="true" style:transform="translate({-left}px, {PAD + from * LINE - top}px)">{#each rows as line, n (from + n)}<span class={['row', marks.get(from + n), { on: from + n === at }]}>{#each parts(line) as [kind, part], i (i)}<b class={kind}>{part}</b>{/each}{'\n'}</span>{/each}</pre>
					<textarea
						bind:this={box}
						bind:clientHeight={height}
						spellcheck="false"
						autocomplete="off"
						autocapitalize="off"
						wrap="off"
						aria-label={t('YAML von {name}', { name: shown.name })}
						value={text}
						oninput={(e) => ((typed = e.currentTarget.value), (note = undefined), later())}
						onkeydown={key}
						onkeyup={where}
						onclick={where}
						onscroll={(e) => ((top = e.currentTarget.scrollTop), (left = e.currentTarget.scrollLeft))}
					></textarea>
				</div>
			</div>
			<section aria-label={t('Prüfung')}>
				<div class={['state', { bad: errors, warn: !errors && problems.length }]} role="status">
					<Icon name={errors ? 'mdi:alert-circle-outline' : problems.length ? 'mdi:alert-outline' : 'mdi:check-circle-outline'} size={20} />
					<b>{errors ? (errors === 1 ? t('1 Fehler') : t('{n} Fehler', { n: errors })) : problems.length ? (problems.length === 1 ? t('1 Hinweis') : t('{n} Hinweise', { n: problems.length })) : t('Alles in Ordnung')}</b>
				</div>
				{#if sure > 1}<button class="btn" onclick={repairAll}><Icon name="mdi:auto-fix" size={18} />{t('Alle korrigieren')}</button>{/if}
				{#each problems.slice(0, 60) as p, i (i)}
					<div class={['problem', p.level]}>
						<button class="to" onclick={() => jump(p.line)}><small>{t('Zeile {n}', { n: p.line + 1 })}</small><span>{p.text}</span></button>
						{#if p.fix && fresh}
							<div class="diff"><del>{lines[p.fix.at]?.trim()}</del>{#each p.fix.put as l, n (n)}<ins>{l.trim()}</ins>{/each}</div>
							<button class="btn" onclick={() => repair(p)}><Icon name="mdi:auto-fix" size={17} />{t('Korrigieren')}</button>
						{/if}
					</div>
				{/each}
				{#if problems.length > 60}<small>{t('und {n} weitere', { n: problems.length - 60 })}</small>{/if}
				{#if errors === 1 && !problems[0].fix}<small>{t('Weitere Fehler zeigen sich erst, wenn dieser behoben ist.')}</small>{/if}
			</section>
		</div>
		{#if note}<p class={{ bad: note.bad }} role="status">{note.text}{#if note.back}<button class="btn" onclick={takeBack}><Icon name="mdi:undo" size={17} />{t('Zurücknehmen')}</button>{/if}</p>{/if}
		<footer>
			<button class="btn" onclick={() => downloadYaml(id, text)}><Icon name="mdi:download" size={18} />{t('Datei speichern')}</button>
			<label class="btn" title={t('Ersetzt den Text hier durch eine Datei von deinem Computer')}><Icon name="mdi:file-import-outline" size={18} />{t('Datei einlesen')}<input type="file" accept=".yaml,.yml,.json" onchange={(e) => void upload(e.currentTarget)} /></label>
			<button class="btn" onclick={copy}><Icon name="mdi:content-copy" size={18} />{t('Kopieren')}</button>
			<small class="grow">{t('Darin stehen die Namen deiner Geräte und was du eingetragen hast, zum Beispiel ein WLAN-Passwort. Sieh sie durch, bevor du sie weitergibst.')}</small>
			{#if mine}<button class="btn" disabled={!changed || (fresh && errors > 0)} onclick={preview}><Icon name="mdi:eye-outline" size={18} />{t('Erst ansehen')}</button>{/if}
			<button class="btn primary" disabled={!changed || app.saving || (fresh && errors > 0)} title={fresh && errors ? t('Behebe zuerst die Fehler') : undefined} onclick={save}><Icon name="mdi:content-save-outline" size={18} />{t('Speichern')}</button>
		</footer>
	</div>
</div>

<style>
	.cover {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		padding: clamp(8px, 2.5vh, 28px) clamp(8px, 2.5vw, 44px);
		color: var(--fg);
	}
	.behind {
		position: absolute;
		inset: 0;
		background: #000a;
		cursor: default;
	}
	.window {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 1700px;
		min-height: 0;
		margin: 0 auto;
		border: 1px solid var(--line);
		border-radius: 22px;
		background: linear-gradient(var(--sheet), var(--sheet)) var(--rail);
		overflow: hidden;
		outline: none;
	}
	header,
	footer {
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
	}
	header {
		border-bottom: 1px solid var(--line);
	}
	header > select {
		width: auto;
		max-width: 220px;
	}
	.find {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		min-width: 0;
	}
	.find > input {
		width: 220px;
		min-width: 0;
	}
	.find small {
		white-space: nowrap;
	}
	.middle {
		flex: 1;
		display: grid;
		grid-template-columns: 210px minmax(0, 1fr) 320px;
		min-height: 0;
	}
	nav,
	section {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 8px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.jump {
		flex: none;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 32px;
		padding-right: 8px;
		border-radius: 9px;
		font-size: 13px;
		text-align: left;
	}
	.jump.page {
		margin-top: 6px;
		font-weight: 700;
	}
	.jump.on {
		background: var(--box);
	}
	.paper {
		display: grid;
		grid-template-columns: calc(var(--digits) * 1ch + 26px) minmax(0, 1fr);
		min-height: 0;
		border: solid var(--line);
		border-width: 0 1px;
		font: 13px/20px ui-monospace, 'Cascadia Mono', Consolas, monospace;
	}
	.numbers,
	.code {
		position: relative;
		overflow: hidden;
	}
	.numbers {
		border-right: 1px solid var(--line);
	}
	.numbers > div {
		position: absolute;
		inset: 0 0 auto;
	}
	.numbers i {
		display: block;
		height: 20px;
		padding-right: 10px;
		font-style: normal;
		text-align: right;
		opacity: 0.6;
	}
	.numbers i.on,
	.numbers i.error,
	.numbers i.warn {
		opacity: 1;
		font-weight: 700;
	}
	.numbers i.error {
		background: var(--bad);
		color: var(--rail);
	}
	.numbers i.warn {
		background: var(--warn);
		color: var(--rail);
	}
	pre {
		position: absolute;
		inset: 0 auto auto 0;
		min-width: 100%;
		margin: 0;
		font: inherit;
		tab-size: 4;
		pointer-events: none;
	}
	.row {
		display: block;
		height: 20px;
		padding: 0 12px;
		white-space: pre;
	}
	.row.on {
		background: var(--box);
	}
	.row.error {
		background: color-mix(in srgb, var(--bad) 22%, transparent);
	}
	.row.warn {
		background: color-mix(in srgb, var(--warn) 18%, transparent);
	}
	.row b {
		font-weight: 400;
	}
	.row .key {
		color: var(--cold);
	}
	.row .num {
		color: var(--hot);
	}
	.row .id {
		color: var(--good);
	}
	.row .note,
	.row .dash {
		opacity: 0.65;
	}
	/* Liegt genau über dem gefärbten Text und zeigt selbst nur Einfügemarke und Markierung */
	textarea {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 12px;
		border: 0;
		border-radius: 0;
		background: none;
		color: transparent;
		caret-color: var(--fg);
		font: inherit;
		tab-size: 4;
		white-space: pre;
		overflow: auto;
		overscroll-behavior: contain;
		resize: none;
		outline: none;
	}
	textarea::selection {
		background: color-mix(in srgb, var(--accent) 40%, transparent);
		color: transparent;
	}
	.paper:focus-within {
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	section {
		gap: 9px;
		padding: 12px;
	}
	.state {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--good);
	}
	.state.bad {
		color: var(--bad);
	}
	.state.warn {
		color: var(--warn);
	}
	.problem {
		flex: none;
		display: grid;
		gap: 8px;
		padding: 10px 12px;
		border: 1px solid var(--line);
		border-left: 4px solid var(--warn);
		border-radius: 12px;
		font-size: 14px;
		line-height: 1.4;
	}
	.problem.error {
		border-left-color: var(--bad);
	}
	.to {
		display: grid;
		gap: 2px;
		text-align: left;
		overflow-wrap: anywhere;
	}
	.diff {
		display: grid;
		gap: 2px;
		font: 12px/1.5 ui-monospace, 'Cascadia Mono', Consolas, monospace;
		overflow-wrap: anywhere;
	}
	.diff del {
		color: var(--bad);
	}
	.diff ins {
		color: var(--good);
		text-decoration: none;
	}
	.diff del::before {
		content: '− ';
	}
	.diff ins::before {
		content: '+ ';
	}
	p {
		flex: none;
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0;
		padding: 8px 14px 0;
		font-size: 14px;
	}
	p.bad {
		color: var(--bad);
	}
	footer {
		border-top: 1px solid var(--line);
	}
	footer > .btn {
		flex: none;
	}
	footer small {
		min-width: 0;
	}
	label.btn {
		position: relative;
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
	@media (max-width: 1099px) {
		.middle {
			grid-template-columns: minmax(0, 1fr) 280px;
		}
		nav {
			display: none;
		}
		.paper {
			border-left: 0;
		}
	}
	@media (max-width: 760px) {
		.cover {
			padding: 0;
		}
		.window {
			border: 0;
			border-radius: 0;
			padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
		}
		.middle {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) auto;
		}
		.paper {
			border-width: 0 0 1px;
		}
		section {
			max-height: 34vh;
		}
		header h3 {
			display: none;
		}
		footer {
			overflow-x: auto;
		}
		footer small {
			display: none;
		}
		footer > .primary {
			order: -1;
		}
		textarea,
		.paper {
			font-size: 13px;
		}
	}
</style>
