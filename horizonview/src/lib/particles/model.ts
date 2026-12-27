import { buildIcon, loadIcon } from '@iconify/svelte';
import { ha } from '$lib/ha/ha.svelte';
import { clock } from '$lib/ha/format';
import { t } from '$lib/i18n';
import type { Dot } from './motion';
import { MOTIFS } from './motifs';
import { random, sample, type Pixels } from './sample';
import { COUNT, kindOf, LEVEL, type Item } from './types';

/** Fläche, in der Bilder Platz haben. Die Bühne selbst ist 1150 × 510 groß. */
const [WIDE, HIGH] = [980, 390];
export interface Model {
	dots: Dot[];
	/** Größe des Motivs, damit der Farbverlauf ganz darüber geht */
	size?: [number, number];
	/** Echtes Foto dazu: Adresse und Lage auf der Bühne */
	photo?: { src: string; x: number; y: number; w: number; h: number };
}

function builder(seed = 9034) {
	const rand = random(seed);
	const dots: Dot[] = [];
	/** `x`, `y` auf der Fläche der Motive, `w`: wie weit er davon abweichen darf */
	const point = (x: number, y: number, z: number, a: number, w = 0, kind = 0, rgb?: [number, number, number]) => {
		const angle = rand() * Math.PI * 2;
		const far = 80 + rand() * 440;
		const i = dots.length;
		dots.push({ x: x - 512 + (rand() - 0.5) * w, y: y - 478 + (rand() - 0.5) * w, z: z + (rand() - 0.5) * w * 2, a, kind, size: 2.2 + rand() ** 3 * 3.1, phase: rand() * Math.PI * 2, delay: rand() * 0.65 + Math.abs(x - 512) / 1250, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far * 0.55, dz: (rand() - 0.5) * 560, rgb, n: (i * 0.61803398875) % 1, m: (i * 0.754877666) % 1, arm: i % 30, noise: (Math.cos(angle) * far) / 440 });
	};
	const line = (path: string, step: number, a: number, w: number, kind = 0) => {
		if (!path) return;
		const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		el.setAttribute('d', path);
		for (let i = 0, n = el.getTotalLength(); i < n; i += step) {
			const p = el.getPointAtLength(i);
			point(p.x, p.y, 0, a, w, kind);
		}
	};
	return { dots, rand, point, line };
}

/** Feiner Staub, der immer zu sehen ist */
export function dust(): Dot[] {
	const { dots, rand, point } = builder(77);
	for (let i = 0; i < 280; i++) point(rand() * 1160 - 68, rand() * 510 + 223, rand() * 300 - 150, 0.12 + rand() * 0.35, 0, 3);
	return dots;
}

function motif(name: string): Dot[] {
	const { dots, point, line } = builder();
	if (name !== 'eye') {
		const [, outline, accent, detail] = MOTIFS[name] ?? MOTIFS.home;
		line(outline, 3, 1, 1);
		line(outline, 1.58, 0.85, 12);
		line(accent, 3, 1, 1);
		line(accent, 1.9, 0.8, 9);
		line(detail, 3, 0.8, 3);
		line(detail, 4, 0.55, 7);
		return dots;
	}
	const ctx = document.createElement('canvas').getContext('2d')!;
	const lid = new Path2D('M180 512 C332 250 692 250 844 512 Q797 589 717 641 H307 Q227 589 180 512Z');
	line('M180 512 C332 250 692 250 844 512', 3.6, 1, 1);
	line('M180 512 C332 250 692 250 844 512', 1.65, 0.78, 14);
	for (const path of ['M180 512 Q227 589 307 641', 'M844 512 Q797 589 717 641']) line(path, 3.2, 0.53, 4);
	for (const [r, z, a, step, w] of [[236, -22, 0.38, 5, 2], [195, -10, 0.74, 4, 2], [141, 10, 0.5, 4, 1], [50, 36, 1, 3.6, 1], [50, 36, 0.85, 1.35, 14]])
		for (let i = 0; i < Math.PI * 2; i += step / r) {
			const [x, y] = [512 + Math.cos(i) * r, 512 + Math.sin(i) * r];
			if (ctx.isPointInPath(lid, x, y)) point(x, y, z, a, w, r === 50 ? 2 : 0);
		}
	for (let i = 0; i < 64; i++) {
		const angle = (i * Math.PI) / 32;
		const long = i % 8 === 0;
		for (let r = long ? 102 : 116; r <= (long ? 156 : 127); r += 4) {
			const y = 512 + r * Math.sin(angle);
			if (y < 638) point(512 + r * Math.cos(angle), y, 12, long ? 0.94 : 0.55);
		}
	}
	line('M0 641H1024', 3.6, 1, 0, 1);
	line('M0 641H1024', 1.5, 0.75, 12, 1);
	return dots;
}

export async function loadPicture(address: string): Promise<HTMLImageElement> {
	const src = ha.url(address) ?? address;
	const img = new Image();
	// Fremde Adressen darf der Browser nur auslesen, wenn der andere Server es erlaubt
	if (/^https?:/.test(src) && new URL(src).origin !== location.origin) img.crossOrigin = 'anonymous';
	img.src = src;
	await img.decode().catch(() => {
		throw new Error(t('Das Bild ließ sich nicht laden.'));
	});
	return img;
}
type Region = { x: number; y: number; w: number; h: number };
export function pixelsOf(img: HTMLImageElement, wide = 640, high = 480, part: Region = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight }): ImageData {
	const s = Math.min(wide / part.w, high / part.h);
	const canvas = document.createElement('canvas');
	[canvas.width, canvas.height] = [part.w, part.h].map((n) => Math.max(4, Math.round(n * s)));
	const c = canvas.getContext('2d', { willReadFrequently: true })!;
	c.drawImage(img, part.x, part.y, part.w, part.h, 0, 0, canvas.width, canvas.height);
	return c.getImageData(0, 0, canvas.width, canvas.height);
}
/** Teil des freigestellten Bilds, in dem wirklich etwas ist. Nur der wird umgerechnet, das gibt mehr Einzelheiten. */
function filled(img: HTMLImageElement): Region {
	const { data, width: w, height: h } = pixelsOf(img, 200, 200);
	let [x0, y0, x1, y1] = [w, h, -1, -1];
	for (let i = 0; i < w * h; i++)
		if (data[i * 4 + 3] > 40) {
			[x0, x1] = [Math.min(x0, i % w), Math.max(x1, i % w)];
			[y0, y1] = [Math.min(y0, Math.floor(i / w)), Math.max(y1, Math.floor(i / w))];
		}
	if (x1 < 0) [x0, y0, x1, y1] = [0, 0, w - 1, h - 1];
	[x0, y0, x1, y1] = [Math.max(0, x0 - 2), Math.max(0, y0 - 2), Math.min(w, x1 + 3), Math.min(h, y1 + 3)];
	const [sx, sy] = [img.naturalWidth / w, img.naturalHeight / h];
	return { x: x0 * sx, y: y0 * sy, w: (x1 - x0) * sx, h: (y1 - y0) * sy };
}

function fromPixels(pixels: Pixels, item: Item, cut: boolean, count: number): { dots: Dot[]; size: [number, number]; scale: number; middle: [number, number] } | undefined {
	const got = sample(pixels, { mode: item.mode, level: item.level ?? LEVEL, count, cut });
	if (!got) return undefined;
	const { points, box: [x0, y0, x1, y1] } = got;
	const s = Math.min(WIDE / (1 + x1 - x0), (item.image ? 440 : HIGH) / (1 + y1 - y0));
	// Viele Punkte werden feiner, das Bild bleibt gleich hell
	const fine = Math.max(0.4, Math.min(1.1, (item.image ? 0.86 : 1) * Math.sqrt(3500 / (points.length / 6))));
	const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
	const { dots, rand, point } = builder();
	for (let i = 0; i < points.length; i += 6) {
		const rgb: [number, number, number] = [points[i + 3], points[i + 4], points[i + 5]];
		// Licht kann nicht schwarz sein: dunkle Farben aufhellen, der Ton bleibt
		const top = Math.max(...rgb);
		const up = top < 0.05 ? 0 : Math.max(1, 0.62 / top);
		point(512 + (points[i] - mx) * s, 478 + (points[i + 1] - my) * s, (rand() - 0.5) * 16, item.image ? 0.12 + 0.95 * points[i + 2] : 0.45 + 0.55 * points[i + 2], 2, 2, up ? [rgb[0] * up, rgb[1] * up, rgb[2] * up] : [0.3, 0.34, 0.42]);
	}
	for (const d of dots) d.size *= fine;
	return { dots, size: [(x1 - x0) * s, (y1 - y0) * s], scale: s, middle: [mx, my] };
}

/** Schreibt groß und fett, bei längeren Texten in mehreren Zeilen */
function textPixels(text: string): Pixels {
	const canvas = document.createElement('canvas');
	const c = canvas.getContext('2d', { willReadFrequently: true })!;
	const font = (size: number) => `800 ${size}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
	c.font = font(100);
	const words = text.trim().slice(0, 80).split(/\s+/);
	/** Beste Aufteilung: die, bei der die Schrift am größten bleibt */
	const split = (rows: number) => {
		const all = words.join(' ').length / rows;
		const lines = [''];
		for (const w of words) lines[lines.length - 1].length && lines[lines.length - 1].length + w.length / 2 > all && lines.length < rows ? lines.push(w) : (lines[lines.length - 1] = `${lines[lines.length - 1]} ${w}`.trim());
		return lines;
	};
	const options = [1, 2, 3].map(split).map((lines) => {
		const wide = Math.max(...lines.map((l) => c.measureText(l).width), 1);
		return { lines, wide, scale: Math.min(WIDE / wide, HIGH / (lines.length * 104)) };
	});
	const best = options.reduce((a, b) => (b.scale > a.scale * 1.05 ? b : a));
	const size = Math.min(1, 1000 / (best.wide + 40));
	canvas.width = Math.ceil((best.wide + 40) * size);
	canvas.height = Math.ceil((best.lines.length * 104 + 50) * size);
	c.scale(size, size);
	c.font = font(100);
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = '#fff';
	best.lines.forEach((l, i) => c.fillText(l, best.wide / 2 + 20, 25 + 104 * (i + 0.5)));
	return c.getImageData(0, 0, canvas.width, canvas.height);
}
async function iconPixels(name: string): Promise<Pixels> {
	const icon = await loadIcon(name);
	const { attributes, body } = buildIcon(icon, { height: 460 });
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${parseFloat(attributes.width ?? '460')}" height="460" viewBox="${attributes.viewBox}" color="#fff">${body.replaceAll('currentColor', '#fff')}</svg>`;
	return pixelsOf(await loadPicture(`data:image/svg+xml,${encodeURIComponent(svg)}`));
}

const kept = new Map<string, Promise<Model>>();
/** Lichtpunkte für einen Eintrag. Gleiches wird nur einmal gerechnet, mehrere Karten teilen es sich. */
export function modelOf(item: Item): Promise<Model> {
	const time = item.motif === 'clock' ? clock(new Date()) : '';
	const { photo, ...rest } = item;
	const key = JSON.stringify(rest) + time;
	let found = kept.get(key);
	if (!found) {
		found = make(item, time);
		kept.set(key, found);
		found.catch(() => kept.delete(key));
		if (kept.size > 14) kept.delete(kept.keys().next().value!);
	}
	return found;
}
async function make(item: Item, time: string): Promise<Model> {
	const kind = kindOf(item);
	if (kind === 'motif' && !time) return { dots: motif(item.motif!) };
	const count = Math.min(15000, Math.max(500, item.count ?? (kind === 'image' ? COUNT : 3500)));
	if (kind !== 'image') {
		if (!time && kind === 'text') await document.fonts?.ready;
		// Freigestellt gerechnet: So leuchtet der Umriss, und innen bleibt es zart gefüllt
		const model = fromPixels(kind === 'icon' ? await iconPixels(item.icon!) : textPixels(time || item.text!), { level: 20 }, true, count);
		if (!model) throw new Error(t('Hier ist nichts zu sehen'));
		for (const d of model.dots) d.rgb = undefined;
		return { dots: model.dots, size: model.size };
	}
	const src = item.cut || item.image!;
	const img = await loadPicture(src);
	const part = item.cut ? filled(img) : { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
	const pixels = pixelsOf(img, 640, 480, part);
	const model = fromPixels(pixels, item, Boolean(item.cut), count);
	if (!model) throw new Error(t('Zu wenig Kontrast. Senke die Schwelle oder wähle eine andere Erkennung.'));
	const { scale, middle, size, dots } = model;
	// Vom Ausschnitt zurück auf das ganze Foto
	const zoom = (pixels.width / part.w) * scale;
	return { dots, size, photo: { src: img.src, x: -middle[0] * scale - part.x * zoom, y: -middle[1] * scale - part.y * zoom, w: img.naturalWidth * zoom, h: img.naturalHeight * zoom } };
}
