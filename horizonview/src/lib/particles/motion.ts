import type { Enter, Leave } from './types';

/** Wege der Lichtpunkte. Alles hängt nur von der Zeit ab, nichts wird fortgeschrieben, so gibt es keine Aussetzer nach einer Pause. */
const TAU = Math.PI * 2;
const { sin, cos, max, min, sqrt, exp, PI } = Math;
export const ease = (x: number) => ((x = max(0, min(1, x))), x * x * (3 - 2 * x));

export interface Dot {
	x: number; y: number; z: number;
	/** Helligkeit */
	a: number;
	/** 0 normal, 1 Boden, 2 kräftig, 3 Staub im Hintergrund */
	kind: number;
	size: number; phase: number; delay: number;
	/** wohin er beim Zerstreuen fliegt */
	dx: number; dy: number; dz: number;
	rgb?: [number, number, number];
	/** gleichmäßig verteilt 0 bis 1, zwei unabhängige */
	n: number; m: number;
	arm: number; noise: number;
}
export interface Pose {
	x: number; y: number; z: number;
	/** Deckkraft */
	o: number;
	/** 0 unterwegs, 1 am Platz */
	f: number;
	/** zusätzliches Leuchten */
	g: number;
}
type Path = [seconds: number, move: (d: Dot, t: number, p: Pose) => void];

/** Beim Auflösen und Ankommen dieselbe Mischung: von einer Form im Raum zum Platz im Bild */
function blend(d: Dot, p: Pose, f: number, x: number, y: number, z: number) {
	const arc = sin(f * PI);
	p.f = f;
	p.x = x * (1 - f) + d.x * f + arc * d.dy * 0.31;
	p.y = y * (1 - f) + d.y * f - arc * d.dx * 0.14;
	p.z = z * (1 - f) + d.z * f + arc * d.dz * 0.35;
}
function bounce(u: number) {
	if (u < 0.55) return (u / 0.55) ** 2;
	if (u < 0.85) return 1 - 0.13 * (1 - ((u - 0.7) / 0.15) ** 2);
	return 1 - 0.03 * (1 - ((u - 0.925) / 0.075) ** 2);
}
const RIDERS = 0.1;

export const ARRIVE: Record<Enter, Path> = {
	/** Zwei Ströme von links und rechts sammeln sich zur Kugel, daraus wird das Bild */
	sphere: [7.7, (d, t, p) => {
		const q = max(0, min(1, (t - 2.3 * d.m) / 1.82));
		const join = ease((q - 0.68) / 0.32);
		const f = ease((t - 5.05 - d.delay * 0.75) / 1.76);
		p.o = ease(q * 6);
		if (!p.o || f === 1) return;
		const a = d.phase + t * 1.12 + f * 2.7;
		const lat = 2 * d.n - 1;
		const R = (145 + 4 * sin(5 * t) + d.noise * 7) * (1 - 0.19 * sin(PI * f));
		const r = R * sqrt(1 - lat * lat);
		const side = d.arm % 2 ? 1 : -1;
		const twist = (d.arm % 5) * (TAU / 5) + q * 7 - t * 2.4 + d.noise * 0.36;
		const wide = 28 + 80 * (1 - q) + 24 * d.noise;
		const z = wide * cos(twist) * (1 - join) + r * sin(a) * join;
		blend(d, p, f, side * (650 - 690 * q) * (1 - join) + r * cos(a) * join, (wide * sin(twist) + side * 42 * sin(q * 5 + t * 2) + d.noise * 38) * (1 - join) + R * lat * join, z);
		p.o *= 0.62 + 0.38 * f + (0.21 * z) / 155;
	}],
	/** Verstreute Punkte wirbeln an ihren Platz */
	swirl: [2.9, (d, t, p) => {
		const f = 1 - ease((t - d.delay) / 1.65);
		const turn = f * 1.35;
		const [u, v] = [cos(turn) * f, sin(turn) * f];
		p.f = 1 - f;
		p.x = d.x + d.dx * u - d.dy * v;
		p.y = d.y + d.dy * u + d.dx * v * 0.45;
		p.z = d.z + f * d.dz;
		p.o = (1 - f * 0.78) * ease(t / 0.7);
	}],
	/** Fallen von oben und federn am Platz aus */
	rain: [4.2, (d, t, p) => {
		const u = max(0, min(1, (t - d.n * 2.5 - ((d.y + 220) / 440) * -0.3 - 0.3) / 1.3));
		p.f = u;
		p.o = ease(u * 6);
		p.y = d.y - (1 - bounce(u)) * 560;
		p.z = d.z + (1 - u) * d.dz * 0.3;
		p.g = (1 - u) * 0.7;
	}],
	/** Ein Lichtstrahl fährt von links nach rechts und lässt das Bild zurück */
	scan: [4.7, (d, t, p) => {
		const beam = -590 + 1180 * (t / 3.7);
		const u = (t - ((d.x + 590) / 1180) * 3.7) / 0.9;
		const lat = (2 * d.m - 1) * 205;
		if (u < 0) {
			// Ein Teil der Punkte reitet auf dem Strahl mit
			p.o = d.n < RIDERS ? 0.85 * ease(t * 3) : 0;
			p.x = beam + d.noise * 9;
			p.y = lat;
			p.z = 0;
			p.f = 0;
			p.g = 0.5;
			return;
		}
		const f = ease(u);
		const from = d.n < RIDERS ? lat : d.y + d.dy * 0.22;
		p.f = f;
		p.x = d.x + (1 - f) * (20 + d.noise * 34);
		p.y = from * (1 - f) + d.y * f;
		p.o = ease(u * 5);
		p.g = exp(-u * 3.2) * 1.4;
	}],
	/** Eine Spiralgalaxie dreht sich und zieht sich zum Bild zusammen */
	galaxy: [6.4, (d, t, p) => {
		const f = ease((t - 3.5 - d.delay * 0.85) / 1.95);
		p.o = ease((t - d.m * 1.3) / 1);
		if (!p.o || f === 1) return;
		const r = 26 + 470 * d.n ** 0.7;
		const a = (d.arm % 3) * (TAU / 3) + d.noise * (0.42 + 40 / r) + r * 0.0105 - t * (0.55 + 95 / (r + 90)) - f * 1.2;
		const lift = d.dz * 0.055 * (1 - d.n) * 2;
		blend(d, p, f, r * cos(a), r * sin(a) * 0.36 + lift, r * sin(a) * 0.93);
		p.o *= 0.6 + 0.4 * f;
	}],
	/** Ein Meer aus Licht, aus dem das Motiv aufsteigt */
	wave: [6, (d, t, p) => {
		const f = ease((t - 2.9 - ((d.x + 512) / 1024) * 1.2) / 1.8);
		p.o = ease((t - d.n * 0.9) / 0.9);
		if (!p.o || f === 1) return;
		const [x, z] = [(d.n - 0.5) * 1240, (d.m - 0.5) * 620];
		blend(d, p, f, x, 120 + z * 0.12 + 30 * sin(x * 0.011 + t * 1.9) + 17 * sin(z * 0.02 - t * 1.5 + x * 0.004), z);
		p.o *= 0.55 + 0.45 * f;
		p.g = 0.4 * sin(f * PI);
	}],
	/** Alles beginnt in einem Punkt */
	burst: [4.6, (d, t, p) => {
		const u = max(0, min(1, (t - 1.05) / 1.35));
		const out = 1 - (1 - u) ** 3;
		const f = ease((t - 2.1 - d.delay * 0.75) / 1.7);
		p.o = ease((t - d.n * 0.8) / 0.25);
		if (f === 1) return;
		const core = 7 + 13 * (1 - ease(t / 1.05)) * (6 * d.m) + 3 * sin(t * 22);
		const a = d.phase + t * 3;
		blend(d, p, f, core * cos(a) * (1 - out) + d.dx * 1.35 * out, core * sin(a) * (1 - out) + d.dy * 1.5 * out, d.dz * out);
		p.o *= 0.35 + 0.65 * max(out * 0.8, f);
		p.g = max(0, 1 - Math.abs(t - 1.1) * 4) * 0.8;
	}]
};

/** Verschiebt einen Punkt, der schon am Platz ist. `s`: Sekunden seit dem Aufbruch. */
export const DEPART: Record<Leave, Path> = {
	scatter: [2.4, (d, s, p) => {
		const f = ease((s - d.delay * 0.65) / 1.6);
		p.x += f * (d.dx + d.x * 0.62);
		p.y += f * d.dy;
		p.z += f * d.dz;
		p.o *= 1 - f;
	}],
	/** Rieselt von unten nach oben auf den Boden und verlischt dort */
	fall: [3.3, (d, s, p) => {
		const u = max(0, s - (1 - (d.y + 220) / 440) * 1.05 - d.n * 0.45);
		const floor = 212 + d.noise * 9;
		const y = p.y + 520 * u * u;
		p.x += d.noise * 26 * min(1, u) + (y > floor ? d.noise * 34 * min(1, u) : 0);
		p.y = min(max(floor, p.y), y);
		p.o *= 1 - ease((u - 0.75) / 0.8);
	}],
	wind: [3.4, (d, s, p) => {
		const u = max(0, s - ((d.x + 512) / 1024) * 1.35 - d.n * 0.35);
		p.x += u * u * (300 + 190 * d.m) + u * 40;
		p.y += -46 * u * sin(u * 3 + d.phase) + u * u * d.dy * 0.24;
		p.z += u * d.dz * 0.5;
		p.o *= 1 - ease((u - 0.15) / 1.35);
	}],
	hole: [2.7, (d, s, p) => {
		const u = ease((s - d.n * 0.55) / 1.9);
		const [r, a] = [(1 - u) ** 1.4, u * u * 5.2];
		const [x, y] = [p.x, p.y];
		p.x = r * (x * cos(a) - y * sin(a));
		p.y = r * (x * sin(a) * 0.7 + y * cos(a));
		p.z *= 1 - u;
		p.o *= 1 - ease((u - 0.86) / 0.14);
		p.g += u * (1 - u) * 1.6;
	}],
	fade: [2.4, (d, s, p) => {
		const u = (s - d.m * 1.5) / 0.8;
		p.o *= 1 - ease(u);
		p.g += max(0, sin(max(0, min(1, u + 0.4)) * PI)) * 0.8;
		p.y -= ease(u) * 16;
	}],
	stay: [0, () => {}]
};

/** Von Bild zu Bild, ohne sich aufzulösen */
export const MORPH = 2.8;
export function morph(from: Dot, d: Dot, t: number, p: Pose) {
	const f = ease((t - d.delay * 0.85) / 1.85);
	const arc = sin(f * PI);
	p.f = 1;
	p.x = from.x * (1 - f) + d.x * f + arc * d.dy * 0.4;
	p.y = from.y * (1 - f) + d.y * f - arc * d.dx * 0.16;
	p.z = from.z * (1 - f) + d.z * f + arc * d.dz * 0.4;
	p.g = arc * 0.35;
}

export const pick = <T extends string>(all: Record<T, unknown>, not?: string, rand = Math.random): T => {
	const names = (Object.keys(all) as T[]).filter((n) => n !== 'stay' && n !== not);
	return names[Math.floor(rand() * names.length)];
};
