import type { Mode } from './types';

/** Macht aus einem Bild Lichtpunkte: Wo das Motiv kräftig ist oder Kanten hat, sitzen sie dichter. */
export interface Pixels {
	data: Uint8ClampedArray;
	width: number;
	height: number;
}
/** Fläche des Bilds, die das Motiv einnimmt */
export type Box = [x0: number, y0: number, x1: number, y1: number];
export interface Sampled {
	/** je Punkt: x, y im Bild, Helligkeit 0 bis 1, Rot, Grün, Blau */
	points: Float32Array;
	box: Box;
}
export const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Mittelwert im Umkreis `r`, nur über Punkte mit Gewicht. Laufzeit hängt nicht vom Umkreis ab. */
function mean(values: Float32Array, weight: Float32Array | undefined, w: number, h: number, r: number): Float32Array {
	const pass = (from: Float32Array, long: number, lines: number, step: number, jump: number) => {
		const to = new Float32Array(from.length);
		for (let l = 0; l < lines; l++) {
			const at = l * jump;
			let sum = 0;
			for (let i = 0; i < Math.min(r, long); i++) sum += from[at + i * step];
			for (let i = 0; i < long; i++) {
				if (i + r < long) sum += from[at + (i + r) * step];
				if (i - r - 1 >= 0) sum -= from[at + (i - r - 1) * step];
				to[at + i * step] = sum;
			}
		}
		return to;
	};
	const both = (v: Float32Array) => pass(pass(v, w, h, 1, w), h, w, w, 1);
	const count = weight ?? new Float32Array(values.length).fill(1);
	const total = both(count);
	const out = both(weight ? values.map((v, i) => v * weight[i]) : values);
	for (let i = 0; i < out.length; i++) out[i] /= Math.max(total[i], 1e-3);
	return out;
}

/**
 * Zeichnung eines Fotos: Helligkeit und Kanten, gemessen an der Umgebung statt am ganzen Bild.
 * So bekommt auch schwarzes Fell oder ein dunkler Pulli Struktur, ohne dass helle Stellen ausbrennen.
 */
export function relief(light: Float32Array, inside: Float32Array, w: number, h: number) {
	const n = w * h;
	// Das Auge unterscheidet dunkle Töne feiner als die Zahlen im Bild
	const soft = mean(light.map(Math.sqrt), inside, w, h, 1);
	const seen: number[] = [];
	for (let i = 0; i < n; i += 5) if (inside[i]) seen.push(soft[i]);
	seen.sort((a, b) => a - b);
	const [low, high] = [seen[Math.floor(seen.length * 0.02)] ?? 0, seen[Math.floor(seen.length * 0.98)] ?? 1];
	const range = high - low;
	const [tone, edge] = [new Float32Array(n), new Float32Array(n)];
	// Einfarbiges wie Schrift und Symbole: nur zart gefüllt, der Umriss trägt
	if (range < 0.06) return { tone: tone.fill(0.2), edge };
	const r = Math.max(4, Math.round(Math.min(w, h) / 14));
	const middle = mean(soft, inside, w, h, r);
	const spread = mean(soft.map((v, i) => (v - middle[i]) ** 2), inside, w, h, r).map(Math.sqrt);
	for (let y = 1; y < h - 1; y++)
		for (let x = 1; x < w - 1; x++) {
			const i = y * w + x;
			if (!inside[i]) continue;
			const near = spread[i] + 0.035;
			tone[i] = 0.68 * Math.max(0, Math.min(1, (soft[i] - low) / range)) + 0.32 * Math.max(0, Math.min(1, 0.42 + (0.27 * (soft[i] - middle[i])) / near));
			if (inside[i - 1] && inside[i + 1] && inside[i - w] && inside[i + w]) edge[i] = Math.min(1, Math.hypot(soft[i + 1] - soft[i - 1], soft[i + w] - soft[i - w]) / near / 0.9);
		}
	return { tone, edge };
}

export function sample({ data: D, width: w, height: h }: Pixels, o: { mode?: Mode; level: number; count: number; /** freigestellt: Durchsichtiges gehört nicht dazu, sein Rand wird gezeichnet */ cut?: boolean }): Sampled | undefined {
	const n = w * h;
	const rand = random(341);
	const bg = [0, 0, 0, 0];
	let rim = 0;
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x += y && y < h - 1 ? Math.max(1, w - 1) : 1) {
			rim++;
			for (let j = 0; j < 4; j++) bg[j] += D[(y * w + x) * 4 + j] / 255;
		}
	for (let j = 0; j < 4; j++) bg[j] /= rim;
	const light = new Float32Array(n);
	const contrast = new Float32Array(n);
	const inside = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		const k = i * 4;
		const a = D[k + 3] / 255;
		const [r, g, b] = [D[k] / 255, D[k + 1] / 255, D[k + 2] / 255];
		inside[i] = a > 0.5 ? 1 : 0;
		light[i] = a * (0.27 * r + 0.57 * g + 0.16 * b);
		contrast[i] = Math.max(Math.abs(a - bg[3]), Math.abs(a * r - bg[0] * bg[3]), Math.abs(a * g - bg[1] * bg[3]), Math.abs(a * b - bg[2] * bg[3]));
	}
	const spread = (i: number) => Math.max(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]) - Math.min(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]);
	const differ = (i: number, j: number) => Math.max(Math.abs(light[i] - light[j]), Math.abs(contrast[i] - contrast[j]), Math.abs(D[i * 4 + 3] - D[j * 4 + 3]) / 255);
	const edges = new Float32Array(n);
	let peak = 0;
	for (let y = 1; y < h - 1; y++)
		for (let x = 1; x < w - 1; x++) {
			const i = y * w + x;
			// Sonst wäre der ausgeschnittene Rand die stärkste Kante, und innen bliebe nichts übrig
			if (o.cut && !(inside[i - 1] && inside[i + 1] && inside[i - w] && inside[i + w] && inside[i - w - 1] && inside[i - w + 1] && inside[i + w - 1] && inside[i + w + 1])) continue;
			edges[i] = Math.max(differ(i - 1, i + 1), differ(i - w, i + w), differ(i - w - 1, i + w + 1), differ(i - w + 1, i + w - 1));
			if (edges[i] > peak) peak = edges[i];
		}
	let mode = o.mode ?? 'auto';
	if (mode === 'auto' && !o.cut && bg[3] > 0.48) {
		// Leuchtendes auf Schwarz oder Dunkles auf Weiß: Die Fläche selbst ist das Motiv
		const seen: number[] = [];
		let [strong, vivid] = [0, 0];
		for (let i = 0; i < n; i += 11)
			if (D[i * 4 + 3] > 200) {
				seen.push(light[i]);
				if (spread(i) > 135) vivid++;
				if (light[i] > 0.55) strong++;
			}
		seen.sort((a, b) => a - b);
		if (seen.length && seen[Math.floor(seen.length * 0.8)] < 0.245 && strong > seen.length * 0.003) mode = vivid > seen.length * 0.006 ? 'color' : 'bright';
		if (seen.length && seen[Math.floor(seen.length * 0.2)] > 0.82) mode = 'dark';
	}
	const photo = mode === 'auto';
	// Freigestellt gehört alles dazu, die übliche Schwelle ließe sonst gerade die dunklen Stellen weg
	const threshold = photo && o.cut ? Math.max(0, o.level - 15) / 100 : o.level / 100;
	const { tone, edge } = photo ? relief(light, Float32Array.from(inside), w, h) : { tone: light, edge: edges };
	const dense = new Float32Array(n);
	const glow = new Float32Array(n);
	let [found, sum, x0, x1, y0, y1] = [0, 0, w, 0, h, 0];
	for (let i = 0; i < n; i++) {
		const [x, y] = [i % w, Math.floor(i / w)];
		const a = D[i * 4 + 3] / 255;
		if (o.cut && !inside[i]) continue;
		const e = edges[i] / (peak || 1);
		const rim = o.cut && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !inside[i - 1] || !inside[i + 1] || !inside[i - w] || !inside[i + w]);
		const drawn = 0.07 + 0.2 * tone[i] + 0.73 * edge[i] ** 1.2 * (0.4 + 0.6 * tone[i]);
		let v = mode === 'edge' ? e : mode === 'color' ? (a * spread(i)) / 255 : mode === 'dark' ? a - light[i] : mode === 'bright' ? Math.max(0, light[i] - 0.07) * 1.1 : mode === 'contrast' ? contrast[i] : o.cut ? drawn : Math.max(0.4 * Math.min(1, contrast[i]), e);
		if (rim) v = 1;
		v = Math.min(1, v);
		if (v <= threshold) continue;
		dense[i] = photo ? (rim ? 0.7 : o.cut ? v - threshold : (v - threshold) * (0.35 + drawn)) : (v - threshold) ** 1.35;
		glow[i] = photo ? Math.min(1, (rim ? 0.5 : 0.04) + 1.2 * tone[i] ** 1.4 + 0.2 * edge[i] * tone[i]) : v;
		sum += dense[i];
		found++;
		x0 = Math.min(x, x0);
		x1 = Math.max(x, x1);
		y0 = Math.min(y, y0);
		y1 = Math.max(y, y1);
	}
	if (found < 12) return undefined;
	// Fehler an die Nachbarn weitergeben: Die Punkte halten Abstand, statt zufällig zu klumpen. Das bringt feine Zeichnung.
	const points: number[] = [];
	const rest = new Float32Array(n);
	for (let y = 0; y < h; y++) {
		const step = y % 2 ? -1 : 1;
		for (let j = 0, x = step > 0 ? 0 : w - 1; j < w; j++, x += step) {
			const i = y * w + x;
			if (!dense[i]) continue;
			let want = (dense[i] * o.count) / sum + rest[i];
			for (const limit = 0.5 + (rand() - 0.5) * 0.7; want >= limit; want--) points.push(x + rand() - 0.5, y + rand() - 0.5, glow[i], D[i * 4] / 255, D[i * 4 + 1] / 255, D[i * 4 + 2] / 255);
			// Nur an Nachbarn, die selbst Punkte tragen, sonst ginge am Rand Licht verloren
			const to = [[i + step, 7, x + step], [i + w - step, 3, x - step], [i + w, 5, x], [i + w + step, 1, x + step]].filter(([k, , at]) => at >= 0 && at < w && k < n && dense[k]);
			const share = to.reduce((s, t) => s + t[1], 0);
			for (const [k, part] of to) rest[k] += (want * part) / share;
		}
	}
	return { points: Float32Array.from(points), box: [x0, y0, x1, y1] };
}

/**
 * Schmiegt eine grobe Maske an die Kanten im Foto an. `radius`: so weit darf sie sich verschieben.
 * In der Umgebung jedes Punkts wird aus der Helligkeit vorhergesagt, ob er zum Motiv gehört.
 */
export function followEdges(mask: Uint8Array, { data: D, width: w, height: h }: Pixels, radius = Math.round(Math.max(w, h) / 90)): Uint8Array {
	const guide = Float32Array.from(mask, (_, i) => Math.sqrt((0.3 * D[i * 4] + 0.59 * D[i * 4 + 1] + 0.11 * D[i * 4 + 2]) / 255));
	const m = Float32Array.from(mask);
	const avg = (v: Float32Array) => mean(v, undefined, w, h, radius);
	const [mg, mm, gg, gm] = [avg(guide), avg(m), avg(guide.map((v) => v * v)), avg(guide.map((v, i) => v * m[i]))];
	const slope = mg.map((g, i) => (gm[i] - g * mm[i]) / (gg[i] - g * g + 0.0012));
	const base = mm.map((v, i) => v - slope[i] * mg[i]);
	const [s, b] = [avg(slope), avg(base)];
	return mask.map((_, i) => (s[i] * guide[i] + b[i] > 0.5 ? 1 : 0));
}

/**
 * Einfarbigen Hintergrund finden: Von den Rändern nach innen zählt alles dazu, was dem Nachbarn und dem Rand ähnelt.
 * Geht ohne Internet und reicht für Logos und Aufnahmen vor ruhigem Hintergrund. 1: gehört zum Motiv.
 */
export function withoutBackground({ data: D, width: w, height: h }: Pixels, tolerance = 34): Uint8Array {
	const mask = new Uint8Array(w * h).fill(1);
	const queue = new Uint32Array(w * h);
	// Je Startpunkt gilt seine eigene Farbe, so darf der Hintergrund auch ein Verlauf sein
	const origin = new Uint32Array(w * h);
	let [head, tail] = [0, 0];
	const far = (i: number, j: number) => Math.max(Math.abs(D[i * 4] - D[j * 4]), Math.abs(D[i * 4 + 1] - D[j * 4 + 1]), Math.abs(D[i * 4 + 2] - D[j * 4 + 2]));
	const add = (i: number, from: number) => {
		mask[i] = 0;
		origin[i] = from;
		queue[tail++] = i;
	};
	for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) if (mask[i]) add(i, i);
	for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (mask[i]) add(i, i);
	while (head < tail) {
		const i = queue[head++];
		const x = i % w;
		for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
			if (j < 0 || j >= mask.length || !mask[j]) continue;
			if (D[j * 4 + 3] < 40 || (far(j, i) < tolerance * 0.6 && far(j, origin[i]) < tolerance * 1.5)) add(j, origin[i]);
		}
	}
	return mask;
}
