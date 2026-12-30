/** Eigenes Bild als Gestalt: Es wird auf dasselbe Blatt gelegt wie die Katze, dann passt alles Übrige von selbst. */
import { relief } from '$lib/particles/sample';
import { SIZE, type Body } from './body';
import type { Picture } from './luna';

/** Mitte und Boden auf dem Blatt, dazu so viel Platz ist dort höchstens */
export const SHEET = { px: 370, x: SIZE / 2, ground: 1200 };
const WIDE = 960;
const HIGH = 1150;

/** Größtmöglich auf das Blatt, unten auf der Kante, in der Mitte */
export function fitOf(w: number, h: number): { x: number; y: number; w: number; h: number } {
	const k = Math.min(WIDE / w, HIGH / h);
	return { x: SHEET.x - (w * k) / 2, y: SHEET.ground - h * k, w: w * k, h: h * k };
}
/** Wie hell die Punkte leuchten: Umriss kräftig, innen Zeichnung und Kanten. So bleibt auch Dunkles zu erkennen. */
export function glowOf(data: Uint8ClampedArray, w: number, h: number): Uint8Array {
	const inside = Float32Array.from({ length: w * h }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
	const light = Float32Array.from(inside, (v, i) => (v * (0.27 * data[i * 4] + 0.57 * data[i * 4 + 1] + 0.16 * data[i * 4 + 2])) / 255);
	const { tone, edge } = relief(light, inside, w, h);
	const out = new Uint8Array(w * h);
	for (let i = 0; i < out.length; i++) {
		if (!inside[i]) continue;
		const rim = [i - 2, i + 2, i - 2 * w, i + 2 * w].some((j) => !inside[j]);
		out[i] = 255 * Math.min(1, (rim ? 0.55 : 0.1) + 0.6 * tone[i] ** 1.3 + 0.4 * edge[i] * (0.3 + 0.7 * tone[i]));
	}
	return out;
}
/** Teil des Bilds, in dem wirklich etwas ist, und ob es überhaupt Durchsichtiges hat */
export function partOf(data: Uint8ClampedArray, w: number, h: number): { x: number; y: number; w: number; h: number; clear: boolean } {
	let [x0, y0, x1, y1, empty] = [w, h, -1, -1, 0];
	for (let i = 0; i < w * h; i++) {
		if (data[i * 4 + 3] <= 40) {
			empty++;
			continue;
		}
		[x0, x1] = [Math.min(x0, i % w), Math.max(x1, i % w)];
		[y0, y1] = [Math.min(y0, Math.floor(i / w)), Math.max(y1, Math.floor(i / w))];
	}
	if (x1 < 0) return { x: 0, y: 0, w, h, clear: false };
	return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, clear: empty > w * h * 0.01 };
}

const sheetOf = (w: number, h: number) => {
	const c = document.createElement('canvas');
	[c.width, c.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
	return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};
/** Verkleinert, damit das Ausmessen schnell geht. Vektorbilder ohne Größe gelten als Quadrat. */
export function measure(image: HTMLImageElement): ReturnType<typeof partOf> & { k: number } {
	const [w, h] = [image.naturalWidth || 512, image.naturalHeight || 512];
	const k = Math.min(1, 512 / Math.max(w, h));
	const [c, g] = sheetOf(w * k, h * k);
	g.drawImage(image, 0, 0, c.width, c.height);
	return { ...partOf(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height), k };
}
export function ownPicture(image: HTMLImageElement): Picture {
	const part = measure(image);
	const { k } = part;
	const at = fitOf(part.w, part.h);
	const [fur, g] = sheetOf(SIZE, SIZE);
	g.imageSmoothingQuality = 'high';
	if (!part.clear) {
		// Ein ganzes Foto bekommt runde Ecken
		g.beginPath();
		g.roundRect(at.x, at.y, at.w, at.h, Math.min(at.w, at.h) * 0.08);
		g.clip();
	}
	g.drawImage(image, part.x / k, part.y / k, part.w / k, part.h / k, at.x, at.y, at.w, at.h);
	const side = at.w / 2 / SHEET.px;
	return lit(fur, { ...SHEET, tall: at.h / SHEET.px, left: side, right: side, head: 0 });
}
/** Punkte nach Umriss und Zeichnung, dafür reicht die halbe Größe */
function lit(fur: HTMLCanvasElement, body: Body): Picture {
	const half = SIZE / 2;
	const [, small] = sheetOf(half, half);
	small.drawImage(fur, 0, 0, half, half);
	const light = glowOf(small.getImageData(0, 0, half, half).data, half, half);
	return { w: half, h: half, light, fur, body, shine: 1.4, area: light.reduce((n, v) => n + (v > 17 ? 1 : 0), 0) / (body.px / 2) ** 2 };
}
/** Mitgeliefertes Tier, liegt schon passend auf seinem Blatt */
export function animalPicture(image: HTMLImageElement, body: Body): Picture {
	const [fur, g] = sheetOf(SIZE, SIZE);
	g.drawImage(image, 0, 0, SIZE, SIZE);
	return lit(fur, body);
}
