/** Findet mit KI, was auf dem Foto zu sehen ist. Läuft im Browser, das Bild verlässt das Gerät nicht. */
export interface Found {
	/** je Punkt die Nummer der Art, 0 ist Hintergrund */
	classes: Uint8Array;
	width: number;
	height: number;
}
/** Was das Modell kennt, in seiner Reihenfolge */
export const SUBJECTS = ['', 'Flugzeug', 'Fahrrad', 'Vogel', 'Boot', 'Flasche', 'Bus', 'Auto', 'Katze', 'Stuhl', 'Kuh', 'Esstisch', 'Hund', 'Pferd', 'Motorrad', 'Person', 'Pflanze', 'Schaf', 'Sofa', 'Zug', 'Bildschirm'];

/** Gefundene Arten, die größte zuerst. Winzige Flecken sind meist Irrtümer. */
export function subjectsIn({ classes }: Pick<Found, 'classes'>): number[] {
	const count = new Array<number>(256).fill(0);
	for (const c of classes) count[c]++;
	return count.map((n, id) => [id, n]).filter(([id, n]) => id && id < SUBJECTS.length && n > classes.length * 0.004).sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Lässt Flecken weg, die viel kleiner sind als das Motiv */
export function withoutSpecks(mask: Uint8Array, width: number, share = 0.08): Uint8Array {
	const group = new Int32Array(mask.length);
	const sizes = [0];
	for (let i = 0; i < mask.length; i++) {
		if (!mask[i] || group[i]) continue;
		const id = sizes.length;
		let size = 0;
		const todo = [i];
		group[i] = id;
		while (todo.length) {
			const at = todo.pop()!;
			size++;
			const x = at % width;
			for (const next of [x ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width])
				if (next >= 0 && next < mask.length && mask[next] && !group[next]) {
					group[next] = id;
					todo.push(next);
				}
		}
		sizes.push(size);
	}
	const least = sizes.reduce((a, b) => Math.max(a, b), 0) * share;
	return mask.map((v, i) => (v && sizes[group[i]] >= least ? 1 : 0));
}

/** Punkt, der am tiefsten in der gefundenen Fläche liegt, 0 bis 1. Dort tippt die genaue Erkennung an. */
export function heartOf({ classes, width, height }: Found, id: number): [number, number] {
	const depth = new Uint16Array(classes.length);
	let best = 0;
	for (let y = 1; y < height; y++)
		for (let x = 1; x < width; x++) {
			const i = y * width + x;
			// Größtes Quadrat, das hier unten rechts endet
			if (classes[i] === id) depth[i] = Math.min(depth[i - 1], depth[i - width], depth[i - width - 1]) + 1;
		}
	for (let i = 0; i < depth.length; i++) if (depth[i] > depth[best]) best = i;
	return [((best % width) - depth[best] / 2) / width, (Math.floor(best / width) - depth[best] / 2) / height];
}

const CODE = `import { FilesetResolver, ImageSegmenter, InteractiveSegmenter } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
const from = 'https://storage.googleapis.com/mediapipe-models/';
const files = FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
let all, one;
addEventListener('message', async ({ data: { id, pixels, at } }) => {
	try {
		if (at) {
			one ??= files.then((f) => InteractiveSegmenter.createFromOptions(f, { baseOptions: { modelAssetPath: from + 'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite' }, outputCategoryMask: false, outputConfidenceMasks: true }));
			const { confidenceMasks: [m] } = (await one).segment(pixels, { keypoint: { x: at[0], y: at[1] } });
			parent.postMessage({ id, width: m.width, height: m.height, classes: Uint8Array.from(m.getAsFloat32Array(), (v) => (v > 0.5 ? 1 : 0)) }, '*');
		} else {
			all ??= files.then((f) => ImageSegmenter.createFromOptions(f, { baseOptions: { modelAssetPath: from + 'image_segmenter/deeplab_v3/float32/1/deeplab_v3.tflite' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }));
			(await all).segment(pixels, ({ categoryMask: m }) => parent.postMessage({ id, width: m.width, height: m.height, classes: m.getAsUint8Array().slice() }, '*'));
		}
	} catch (e) { parent.postMessage({ id, error: String(e) }, '*'); }
});
parent.postMessage('ready', '*');`;

/**
 * Erkennung im abgeschotteten Rahmen: Das fremde Programm kommt weder an die Anmeldung bei Home Assistant
 * noch an den Rest der Seite, und erfährt auch deren Adresse nicht. Bleibt offen, bis `close` kommt.
 */
export class Finder {
	private frame?: HTMLIFrameElement;
	private ready?: Promise<void>;
	private count = 0;
	private waiting = new Map<number, { done: (f: Found) => void; fail: (e: Error) => void }>();
	private awake = () => {};
	private heard = ({ source, data }: MessageEvent) => {
		if (!this.frame || source !== this.frame.contentWindow) return;
		if (data === 'ready') return this.awake();
		const asked = this.waiting.get(data?.id);
		if (!asked) return;
		if (data.classes instanceof Uint8Array && data.classes.length === data.width * data.height) asked.done(data);
		else asked.fail(new Error());
	};
	private open(): Promise<void> {
		return (this.ready ??= new Promise((done) => {
			this.awake = done;
			const frame = (this.frame = document.createElement('iframe'));
			frame.setAttribute('sandbox', 'allow-scripts');
			frame.referrerPolicy = 'no-referrer';
			frame.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
			frame.srcdoc = `<!doctype html><meta name="referrer" content="no-referrer"><script type="module">${CODE}</` + 'script>';
			addEventListener('message', this.heard);
			document.body.append(frame);
		}));
	}
	/** Ohne `at` alle bekannten Arten im Bild, sonst genau das, was an dieser Stelle zu sehen ist */
	async ask(pixels: ImageData, at?: [number, number]): Promise<Found> {
		const id = ++this.count;
		let timer = 0;
		try {
			return await new Promise<Found>((done, fail) => {
				timer = window.setTimeout(() => fail(new Error()), 60_000);
				this.waiting.set(id, { done, fail });
				void this.open().then(() => this.frame?.contentWindow?.postMessage({ id, pixels, at }, '*'));
			});
		} catch (e) {
			// Beim nächsten Versuch frisch laden, vielleicht war nur kurz kein Internet da
			this.close();
			throw e;
		} finally {
			clearTimeout(timer);
			this.waiting.delete(id);
		}
	}
	close() {
		removeEventListener('message', this.heard);
		this.frame?.remove();
		for (const { fail } of this.waiting.values()) fail(new Error());
		this.waiting.clear();
		this.frame = this.ready = undefined;
	}
}
