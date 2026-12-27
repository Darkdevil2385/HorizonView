import { dust, modelOf, type Model } from './model';
import { ARRIVE, DEPART, ease, MORPH, morph, pick, type Dot, type Pose } from './motion';
import { STRIDE, type Painter } from './painter';
import { COLORS, HOLD, itemsOf, type Enter, type Fx, type Item, type Leave } from './types';

const { sin, cos, max, min, exp, hypot } = Math;
const TAU = Math.PI * 2;
const hex = (c: string | undefined, or: string) => ((/^#[0-9a-f]{6}$/i.test(c ?? '') ? c! : or).slice(1).match(/../g)!.map((x) => parseInt(x, 16) / 255) as [number, number, number]);
/** 61 Zwischentöne aus drei Farben */
export function gradient(colors: string[] | undefined): Float32Array {
	const [a, b, c] = COLORS.map((or, i) => hex(colors?.[i], or));
	const out = new Float32Array(61 * 3);
	for (let i = 0; i < 61; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = i < 30 ? a[k] + ((b[k] - a[k]) * i) / 30 : b[k] + ((c[k] - b[k]) * (i - 30)) / 30;
	return out;
}

/** Eine Runde: Motiv entsteht, bleibt stehen, geht. Danach kommt das nächste. */
interface Scene {
	model: Model;
	item: Item;
	/** wie das vorige aussah, wenn es sich verwandelt */
	from?: Dot[];
	enter: Enter;
	leave: Leave;
	/** Sekunden bis zum fertigen Bild */
	built: number;
	start: number;
}

export class Stage {
	private scene?: Scene;
	private items: Item[] = [];
	private index = -1;
	private busy = false;
	/** So lange dauert ein Bild im Schnitt. Schwache Geräte zeichnen nur jeden zweiten Punkt, dafür größer. */
	private cost = 0;
	private thin = 1;
	/** Bild war nicht zu laden: später noch einmal versuchen */
	private retry = 0;
	private round = 0;
	private lut = gradient(undefined);
	private readonly haze = dust();
	private points = new Float32Array(0);
	private readonly pose: Pose = { x: 0, y: 0, z: 0, o: 1, f: 1, g: 0 };
	private fx: Fx = {};
	private begun = performance.now();

	constructor(private readonly on: { photo: (photo: Model['photo'], opacity: number, scale: number) => void; error: (message: string) => void; /** dieser Eintrag ist jetzt dran */ now?: (index: number) => void }) {}

	/** `keep`: nur Farben oder Zeiten geändert, das Bild bleibt stehen. `still`: gleich das fertige Bild. */
	async set(fx: Fx, still = false) {
		const before = JSON.stringify(this.items);
		const moved = fx.enter !== this.fx.enter || fx.leave !== this.fx.leave;
		this.fx = fx;
		this.lut = gradient(fx.colors);
		this.items = itemsOf(fx);
		const same = JSON.stringify(this.items) === before;
		if (same && this.scene && !moved) return;
		// Beim Einstellen soll das geänderte Motiv zu sehen sein, nicht wieder das erste
		const old = (before ? (JSON.parse(before) as Item[]) : []).map((i) => JSON.stringify(i));
		const changed = this.items.findIndex((i) => !old.includes(JSON.stringify(i)));
		await this.show(same ? max(0, this.index) : max(0, old.length ? changed : 0), !same && old.length > 0 && !moved ? 'built' : still ? 'built' : 'enter');
	}
	/** Gleich zum nächsten Motiv, z. B. beim Tippen */
	next() {
		if (!this.busy && this.items.length) void this.show((this.index + 1) % this.items.length, 'enter');
	}
	again() {
		void this.show(max(0, this.index), 'enter');
	}

	private async show(index: number, at: 'enter' | 'built', from?: Dot[]) {
		const round = ++this.round;
		this.retry = 0;
		if (!this.items.length) {
			this.scene = undefined;
			this.busy = false;
			return;
		}
		this.busy = true;
		for (let tries = 0; tries < this.items.length; tries++) {
			const item = this.items[(index + tries) % this.items.length];
			try {
				const model = await modelOf(item);
				if (round !== this.round) return;
				const enter = !this.fx.enter ? 'sphere' : this.fx.enter === 'mix' ? pick(ARRIVE, this.scene?.enter) : this.fx.enter;
				const leave = !this.fx.leave ? 'scatter' : this.fx.leave === 'mix' ? pick(DEPART, this.scene?.leave) : this.fx.leave;
				// Gleiche Uhrzeit wie eben: stehen lassen
				if (from === model.dots) [at, from] = ['built', undefined];
				const built = from ? MORPH : (ARRIVE[enter] ?? ARRIVE.sphere)[0];
				this.index = (index + tries) % this.items.length;
				this.scene = { model, item, from, enter: ARRIVE[enter] ? enter : 'sphere', leave: DEPART[leave] ? leave : 'scatter', built, start: performance.now() - (at === 'built' ? built * 1000 : 0) };
				this.busy = false;
				this.on.now?.(this.index);
				return;
			} catch (e) {
				if (round !== this.round) return;
				this.on.error((e as Error).message);
			}
		}
		// Lieber nichts als weiter das vorige, das gar nicht mehr gewählt ist
		this.scene = undefined;
		this.busy = false;
		this.retry = performance.now() + 15_000;
	}

	/** Bildpunkte je Einheit der Bühne. Steht ein schmales Motiv allein, darf es eine hohe Karte ausfüllen. */
	private scale(width: number, height: number): number {
		const size = this.items.length < 2 && this.scene?.model.size;
		return min((width / 1150) * (size ? max(1, 980 / max(size[0], 1)) : 1), height / 510);
	}

	draw(painter: Painter, width: number, height: number, now = performance.now(), still = false) {
		if (!width || !height) return;
		if (this.retry && now > this.retry && !this.busy) void this.show(0, 'enter');
		const s = this.scene;
		const dots = s?.model.dots ?? [];
		if (this.points.length < (dots.length + this.haze.length) * STRIDE) this.points = new Float32Array((dots.length + this.haze.length) * STRIDE);
		const hold = max(1, this.fx.hold ?? HOLD);
		const t = s ? (now - s.start) / 1000 : 0;
		const stays = s?.leave === 'stay';
		const gone = s && !still ? t - s.built - hold : -1;
		const away = gone > 0 && !stays;
		if (s && gone > 0 && !this.busy) {
			// Bleibt es stehen und kommt noch etwas, verwandelt sich das Bild ins nächste. Eine Uhr stellt sich so weiter.
			const alone = this.items.length < 2;
			if (stays && (!alone || s.item.motif === 'clock')) void this.show((this.index + 1) % this.items.length, 'enter', dots);
			else if (away && gone > DEPART[s.leave][0] + 0.35) void this.show((this.index + 1) % this.items.length, 'enter');
		}
		const photo = s?.item.photo && s.model.photo ? (still ? 1 : ease((t - s.built - 0.25) / 1.3) * (stays && this.items.length < 2 ? 1 : 1 - ease((t - s.built - hold + 0.9) / 0.9))) : 0;
		const k = this.scale(width, height);
		this.on.photo(s?.model.photo, photo, k);

		const p = ((((now - this.begun) / 1000) % 15) * TAU) / 15;
		const calm = 1 - photo;
		const [yaw, tilt] = still ? [0, 0] : [0.26 * sin(p * 2) * calm, 0.085 * sin(p) * calm];
		const [cy, sy, ct, st] = [cos(yaw), sin(yaw), cos(tilt), sin(tilt)];
		const [mx, my] = [width / 2, height / 2 + (still ? 0 : 6 * k * sin(p * 2) * calm)];
		const sweep = (1200 * (((now - this.begun) / 1000) % 4.5)) / 4.5 - 600;
		const big = ((this.fx.size ?? 100) / 100) * 2.85 * k;
		const { points, pose, lut } = this;
		const { direction, real } = this.fx;
		// Schmale Motive bekommen den ganzen Farbverlauf, nicht nur dessen Mitte
		const [wx, wy] = s?.model.size ? [min(5, 860 / max(1, s.model.size[0])), min(3, 340 / max(1, s.model.size[1]))] : [1, 1];
		const [arrive, depart] = [s && ARRIVE[s.enter][1], s && DEPART[s.leave][1]];
		let n = 0;
		const since = performance.now();
		const grow = this.thin > 1 ? 1.35 : 1;
		for (const set of [this.haze, dots]) {
			const hazy = set === this.haze;
			for (let i = 0; i < set.length; i += hazy ? 1 : this.thin) {
				const d = set[i];
				const drift = sin(p * 3 + d.phase);
				pose.x = d.x;
				pose.y = d.y;
				pose.z = d.z;
				pose.o = pose.f = 1;
				pose.g = 0;
				if (hazy) {
					pose.x += 30 * drift;
					pose.y += 18 * cos(p * 2 + d.phase);
				} else {
					if (t < s!.built) s!.from ? morph(s!.from[i % s!.from.length], d, t, pose) : arrive!(d, t, pose);
					if (away) depart!(d, gone, pose);
					if (pose.o <= 0.004) continue;
				}
				const X = pose.x * cy + pose.z * sy;
				const Z = pose.z * cy - pose.x * sy;
				const Y = pose.y * ct - Z * st;
				const scale = 2200 / (2200 - Z * ct - pose.y * st);
				const spark = (0.5 + 0.5 * sin(p * 7 + d.phase)) ** 6;
				const pulse = hazy || still ? 0 : exp(-((X - sweep) ** 2) / (d.kind === 1 ? 1500 : 4500));
				const r = d.size * (hazy ? 1.15 : 1) * (1 + 0.45 * spark + 0.65 * pulse + 0.5 * pose.g) * scale * big * (hazy ? 1 : grow);
				const a = min(1, d.a * (0.74 + 0.26 * drift + 0.4 * spark + 0.52 * pulse + pose.g) * pose.o * (hazy ? 1 : 1 - (real ? 0.86 : 0.95) * photo));
				if (a < 0.004) continue;
				points[n++] = mx + X * scale * k;
				points[n++] = my + Y * scale * k;
				points[n++] = r;
				if (real && d.rgb) {
					points[n++] = d.rgb[0];
					points[n++] = d.rgb[1];
					points[n++] = d.rgb[2];
				} else {
					const [gx, gy] = hazy ? [pose.x, pose.y] : [pose.x * wx, pose.y * wy];
					const u = direction === 'vertical' ? (gy + 182) / 350 : direction === 'radial' ? hypot(gx, gy) / 335 : direction === 'diagonal' ? 0.5 + gx / 1260 + gy / 750 : 0.5 + gx / 900;
					const c = Math.round(max(0, min(1, hazy ? u : u * pose.f + (1 - pose.f) * (0.5 + pose.x / 360))) * 60) * 3;
					points[n++] = lut[c];
					points[n++] = lut[c + 1];
					points[n++] = lut[c + 2];
				}
				// Echte Farben sind heller als die Farbwelten und brennen sonst aus
				points[n++] = real && d.rgb ? a * 0.8 : a;
			}
		}
		painter.paint(points, n / STRIDE);
		this.cost = this.cost * 0.95 + (performance.now() - since) * 0.05;
		if (this.cost > 14 && dots.length > 4000) [this.thin, this.cost] = [2, 0];
	}
}
