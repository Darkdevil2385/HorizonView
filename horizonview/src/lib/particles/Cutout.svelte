<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { loadPicture, pixelsOf } from './model';
	import { followEdges, withoutBackground } from './sample';
	import { keep } from './save';
	import { Finder, heartOf, SUBJECTS, subjectsIn, withoutSpecks, type Found } from './subject';

	/** Motiv freistellen: automatisch oder mit dem Pinsel. Gespeichert wird ein zweites Bild mit durchsichtigem Hintergrund. */
	let { image, cut, onset, onclose }: { image: string; cut?: string; onset: (cut: string | undefined) => void; onclose: () => void } = $props();
	let canvas = $state<HTMLCanvasElement>();
	let picture: HTMLImageElement | undefined;
	let pixels = $state.raw<ImageData>();
	let mask: Uint8Array = new Uint8Array(0);
	let past: Uint8Array[] = [];
	let steps = $state(0);
	let busy = $state('');
	let problem = $state('');
	let tool = $state<'tap' | 'less' | 'more'>('tap');
	const finder = new Finder();
	let brush = $state(12);
	let found = $state.raw<Found>();
	let chosen = $state.raw<number[]>([]);
	let tolerance = $state(34);
	/** zuletzt den einfarbigen Hintergrund entfernt, dann zeigt sich dessen Regler */
	let flat = $state(false);
	const all = $derived(found ? subjectsIn(found) : []);

	$effect(() => {
		let gone = false;
		pixels = undefined;
		void (async () => {
			try {
				const img = await loadPicture(image);
				const own = pixelsOf(img);
				let start: Uint8Array = new Uint8Array(own.width * own.height).fill(1);
				if (cut) {
					const old = pixelsOf(await loadPicture(cut));
					if (old.width === own.width && old.height === own.height) start = start.map((_, i) => (old.data[i * 4 + 3] > 127 ? 1 : 0));
				}
				if (gone) return;
				[picture, mask, past, steps, found, flat] = [img, start, [], 0, undefined, false];
				pixels = own;
			} catch {
				if (!gone) problem = t('Dieses Bild lässt sich nicht bearbeiten. Lade es hoch, statt eine Adresse anzugeben.');
			}
		})();
		return () => {
			gone = true;
			finder.close();
		};
	});
	$effect(() => {
		if (!canvas || !pixels) return;
		[canvas.width, canvas.height] = [pixels.width, pixels.height];
		paint();
	});
	function paint() {
		if (!canvas || !pixels) return;
		const out = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
		for (let i = 0; i < mask.length; i++)
			if (!mask[i]) {
				const j = i * 4;
				out.data[j] = out.data[j] * 0.14 + 4;
				out.data[j + 1] = out.data[j + 1] * 0.14 + 12;
				out.data[j + 2] = out.data[j + 2] * 0.14 + 24;
			}
		canvas.getContext('2d')!.putImageData(out, 0, 0);
	}
	function change(next: Uint8Array) {
		remember();
		mask = next;
		paint();
	}
	function remember() {
		past = [...past.slice(-14), mask.slice()];
		steps = past.length;
	}
	function undo() {
		const last = past.pop();
		steps = past.length;
		if (last) mask = last;
		flat = false;
		paint();
	}

	/** Lädt beim ersten Mal, danach geht es schnell */
	async function ask(work: (own: ImageData) => Promise<void>) {
		if (!pixels || busy) return;
		[busy, problem, flat] = [t('Suche das Motiv …'), '', false];
		try {
			await work(pixels);
		} catch {
			problem = t('Die Erkennung ließ sich nicht laden. Sie braucht Internet. Der Pinsel geht immer.');
		} finally {
			busy = '';
		}
	}
	/** Genaue Fläche dessen, was an dieser Stelle zu sehen ist */
	async function at(own: ImageData, point: [number, number]): Promise<Uint8Array> {
		const { classes, width, height } = await finder.ask(own, point);
		const { width: w, height: h } = own;
		const next = new Uint8Array(w * h);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) next[y * w + x] = classes[Math.floor((y * height) / h) * width + Math.floor((x * width) / w)];
		return withoutSpecks(followEdges(next, own, 2), w);
	}
	const detect = () =>
		ask(async (own) => {
			found = await finder.ask(own);
			const first = subjectsIn(found)[0];
			if (first) await use(own, [first]);
			else problem = t('Nichts Bekanntes gefunden. Tipp im Bild auf dein Motiv.');
		});
	async function use(own: ImageData, ids: number[]) {
		chosen = ids;
		const next = new Uint8Array(own.width * own.height);
		for (const id of ids) (await at(own, heartOf(found!, id))).forEach((v, i) => v && (next[i] = 1));
		change(next);
	}
	/** Angetipptes kommt zum Motiv dazu. Beim ersten Mal ist es allein das Motiv. */
	const touch = (point: [number, number]) =>
		ask(async (own) => {
			const next = await at(own, point);
			if (!next.some(Boolean)) return void (problem = t('Hier ist nichts zu erkennen. Tipp auf eine andere Stelle.'));
			change(mask.every(Boolean) ? next : next.map((v, i) => v | mask[i]));
		});
	function flatten(again = false) {
		if (!pixels) return;
		// Beim Ziehen am Regler immer vom selben Stand aus
		if (again && past.length) mask = past.pop()!;
		[flat, found, problem] = [true, undefined, ''];
		const next = withoutBackground(pixels, tolerance);
		change(next.map((v, i) => v & mask[i]));
	}

	let drawing = false;
	let last: [number, number] | undefined;
	function stamp(e: PointerEvent) {
		if (!canvas || !pixels) return;
		const box = canvas.getBoundingClientRect();
		const { width: w, height: h } = pixels;
		const [x, y] = [((e.clientX - box.left) * w) / box.width, ((e.clientY - box.top) * h) / box.height];
		const r = (brush * w) / 250;
		const [a, b] = last ?? [x, y];
		const count = Math.ceil((Math.hypot(a - x, b - y) / r) * 2) || 1;
		for (let j = 1; j <= count; j++) {
			const [cx, cy] = [a + ((x - a) * j) / count, b + ((y - b) * j) / count];
			for (let v = Math.max(0, Math.ceil(cy - r)); v <= Math.min(h - 1, cy + r); v++) {
				const span = Math.sqrt(r * r - (v - cy) ** 2);
				const [from, to] = [Math.max(0, Math.ceil(cx - span)), Math.min(w, Math.floor(cx + span) + 1)];
				if (to > from) mask.fill(tool === 'more' ? 1 : 0, v * w + from, v * w + to);
			}
		}
		last = [x, y];
		paint();
	}
	function down(e: PointerEvent) {
		if (drawing || busy || !pixels) return;
		if (tool === 'tap') {
			const box = canvas!.getBoundingClientRect();
			return void touch([(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]);
		}
		remember();
		[drawing, last, flat] = [true, undefined, false];
		canvas!.setPointerCapture(e.pointerId);
		stamp(e);
	}

	async function save() {
		if (!pixels || !picture) return;
		if (mask.every(Boolean)) return onset(undefined), onclose();
		if (mask.reduce((n, v) => n + v, 0) < 30) return void (problem = t('Es ist nichts mehr übrig. Male das Motiv mit „Pinsel +“ an.'));
		// Krümel, die der Pinsel übrig gelassen hat
		mask = withoutSpecks(mask, pixels.width, 0.01);
		busy = t('Speichert …');
		try {
			const { width: w, height: h } = pixels;
			const small = document.createElement('canvas');
			[small.width, small.height] = [w, h];
			const data = new ImageData(w, h);
			mask.forEach((v, i) => (data.data[i * 4 + 3] = v * 255));
			small.getContext('2d')!.putImageData(data, 0, 0);
			const big = document.createElement('canvas');
			const s = Math.max(1, Math.min(1280 / w, picture.naturalWidth / w));
			[big.width, big.height] = [Math.round(w * s), Math.round(h * s)];
			const c = big.getContext('2d')!;
			// Vergrößert wird die Maske weich, das ergibt saubere Kanten
			c.drawImage(small, 0, 0, big.width, big.height);
			c.globalCompositeOperation = 'source-in';
			c.drawImage(picture, 0, 0, big.width, big.height);
			const blob = await new Promise<Blob | null>((done) => big.toBlob(done, 'image/webp', 0.85));
			if (!blob) throw new Error(t('Bild nicht lesbar'));
			onset(await keep(blob.type === 'image/webp' ? 'motiv.webp' : 'motiv.png', blob));
			onclose();
		} catch (e) {
			app.say((e as Error).message, true);
		} finally {
			busy = '';
		}
	}
</script>

<div class="cutout">
	{#if pixels}
		<canvas bind:this={canvas} class={{ busy }} onpointerdown={down} onpointermove={(e) => drawing && stamp(e)} onlostpointercapture={() => (drawing = false)}></canvas>
		<small>{busy || (tool === 'tap' ? t('Tipp im Bild auf dein Motiv. Dunkles wird weggelassen.') : t('Dunkles gehört nicht zum Motiv und wird weggelassen.'))}</small>
		<div class="two">
			<button type="button" class="btn" disabled={Boolean(busy)} onclick={detect}><Icon name="mdi:auto-fix" size={18} />{t('Von selbst finden')}</button>
			<button type="button" class="btn" disabled={Boolean(busy)} onclick={() => flatten()}><Icon name="mdi:image-off-outline" size={18} />{t('Hintergrund weg')}</button>
		</div>
		{#if all.length > 1}<div class="chips">{#each all as id (id)}<button type="button" class={['chip', { on: chosen.includes(id) }]} aria-pressed={chosen.includes(id)} disabled={Boolean(busy)} onclick={() => ask((own) => use(own, chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]))}>{t(SUBJECTS[id])}</button>{/each}</div>{/if}
		{#if flat}<div class="row"><small>{t('Wie viel vom Hintergrund')}</small><Slider value={tolerance} min={6} max={110} step={2} label={t('Wie viel vom Hintergrund')} onset={(v) => ((tolerance = v), flatten(true))} /></div>{/if}
		{#if problem}<small class="problem" role="alert">{problem}</small>{/if}
		<div class="seg">
			<button type="button" class={{ on: tool === 'tap' }} aria-pressed={tool === 'tap'} onclick={() => (tool = 'tap')}>{t('Antippen')}</button>
			<button type="button" class={{ on: tool === 'less' }} aria-pressed={tool === 'less'} onclick={() => (tool = 'less')}>{t('Pinsel −')}</button>
			<button type="button" class={{ on: tool === 'more' }} aria-pressed={tool === 'more'} onclick={() => (tool = 'more')}>{t('Pinsel +')}</button>
		</div>
		{#if tool !== 'tap'}<div class="row"><small>{t('Größe des Pinsels')}</small><Slider value={brush} min={2} max={42} label={t('Größe des Pinsels')} onset={(v) => (brush = v)} oninput={(v) => (brush = v)} /></div>{/if}
		<div class="chips">
			<button type="button" class="chip" disabled={!steps} onclick={undo}><Icon name="mdi:undo" size={16} />{t('Zurück')}</button>
			<button type="button" class="chip" onclick={() => (change(new Uint8Array(mask.length)), tool === 'less' && (tool = 'more'), (flat = false))}>{t('Alles leeren')}</button>
			<button type="button" class="chip" onclick={() => (change(new Uint8Array(mask.length).fill(1)), tool === 'more' && (tool = 'less'), (flat = false))}>{t('Ganzes Bild')}</button>
		</div>
		<small>{t('Antippen und „Von selbst finden“ laden ein Programm von jsDelivr und Google aus dem Internet. Dein Bild bleibt auf diesem Gerät.')}</small>
	{:else if problem}<small class="problem" role="alert">{problem}</small>{:else}<small>{t('Lädt …')}</small>{/if}
	<div class="two">
		<button type="button" class="btn" onclick={onclose}>{t('Abbrechen')}</button>
		{#if pixels}<button type="button" class="btn primary" disabled={Boolean(busy)} onclick={save}>{t('Übernehmen')}</button>{/if}
	</div>
</div>

<style>
	.cutout,
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
	}
	.row {
		gap: 4px;
	}
	canvas {
		display: block;
		width: 100%;
		border-radius: 12px;
		touch-action: none;
		cursor: crosshair;
		background: #060e19;
	}
	.busy {
		opacity: 0.5;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
		gap: 8px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.problem {
		color: var(--bad);
	}
</style>
