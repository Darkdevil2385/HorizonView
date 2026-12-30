/** Bahn des Lichtschweifs: zieht in weiten Bögen hin und her, fliegt zum Sitzplatz und löst sich dort in die Gestalt auf. */
export interface Place {
	x: number;
	y: number;
}
export interface Sky {
	w: number;
	h: number;
	/** Bildpunkte je Einheit der Gestalt */
	unit: number;
	/** Bildpunkte je Sekunde */
	speed: number;
	/** Darf er gerade umherfliegen? */
	roam: boolean;
	/** Hier soll die Gestalt sitzen: Mitte der Oberkante */
	seat?: Place;
}
const { hypot, max, min, sin, cos, atan2, exp } = Math;
const clamp = (n: number, a = 0, b = 1) => max(a, min(b, n));

/** So viele Stellen der Bahn kennt die Grafikkarte */
export const PATH = 48;
/** So lange zieht der Schweif nach, in Sekunden */
export const TAIL = 1.9;

export class Comet {
	x = 0;
	y = 0;
	/** 0 Schweif, 1 fertige Gestalt */
	form = 0;
	/** 0 bis 1, so sichtbar ist er */
	shown = 0;
	private vx = 0;
	private vy = 0;
	private time = 0;
	private placed = false;
	private way = 1;
	private level = 0.4;
	private spin = 0;
	private round = 0;
	/** Letzte Orte mit Uhrzeit, der neueste am Ende */
	private past: { x: number; y: number; t: number }[] = [];

	constructor(private readonly rand: () => number = Math.random) {}

	private enter(o: Sky) {
		this.way = this.rand() < 0.5 ? 1 : -1;
		[this.x, this.y] = [this.way > 0 ? -o.unit : o.w + o.unit, o.h * (0.25 + 0.3 * this.rand())];
		[this.vx, this.vy, this.form, this.placed] = [this.way * o.speed, 0, 0, true];
		this.past = [];
	}
	/** Ohne Bewegung gleich als Gestalt da, für „Effekte sparsam“ */
	jump(o: Sky) {
		if (!o.seat) return void ([this.shown, this.placed, this.form] = [0, false, 0]);
		[this.x, this.y, this.vx, this.vy, this.form, this.shown, this.placed] = [o.seat.x, o.seat.y, 0, 0, 1, 1, true];
	}
	step(dt: number, o: Sky) {
		dt = min(dt, 0.1);
		this.time += dt;
		if (!this.placed) {
			if (!o.seat && !o.roam) return;
			this.enter(o);
		}
		if (o.seat) {
			this.spin = 0;
			const near = hypot(o.seat.x - this.x, o.seat.y - this.y) < o.unit * 1.1;
			if (near || this.form > 0) this.form = clamp(this.form + dt / 2.3);
			// Weich in den Sitzplatz einschwenken
			const [gx, gy] = [o.seat.x, o.seat.y - o.unit * 0.25];
			this.vx += ((gx - this.x) * 11 - this.vx * 5.4) * dt;
			this.vy += ((gy - this.y) * 11 - this.vy * 5.4) * dt;
			const fast = max(o.speed * 5, o.w * 1.1);
			const now = hypot(this.vx, this.vy);
			if (now > fast) [this.vx, this.vy] = [(this.vx / now) * fast, (this.vy / now) * fast];
		} else {
			if (this.form === 1) {
				// Aufbruch aus der Brust, nach oben und zur freien Seite
				this.y -= o.unit * 1.5;
				this.past = [];
				this.way = this.x < o.w / 2 ? 1 : -1;
				[this.vx, this.vy] = [this.way * o.speed * 0.1, -o.speed * 0.1];
				this.level = 0.3;
			}
			this.form = max(0, this.form - dt / 1.5);
			const radius = max(40, min(o.h * 0.17, o.w * 0.13, o.unit * 1.9));
			if (o.roam) {
				const edge = min(o.w * 0.36, max(o.w * 0.2, radius * 1.4 + o.speed * 0.45));
				if (this.x > o.w - edge && this.way > 0) this.back(-1);
				else if (this.x < edge && this.way < 0) this.back(1);
			}
			const aimX = o.roam ? this.x + this.way * o.w * 0.25 : this.way > 0 ? o.w * 2 : -o.w;
			const aimY = o.h * (this.level + 0.1 * sin(this.time * 0.83) + 0.06 * sin(this.time * 1.9 + 1));
			// Er lenkt in runden Bögen, nie auf der Stelle. Am Rand schwingt er zur freien Seite herum.
			const now = atan2(this.vy, this.vx);
			let bend = atan2(aimY - this.y, aimX - this.x) - now;
			bend = atan2(sin(bend), cos(bend));
			if (Math.abs(bend) < 1.3) this.round = 0;
			else {
				// Einmal entschieden, dreht er die ganze Kurve in dieselbe Richtung, dorthin, wo mehr Platz ist
				this.round ||= this.vx > 0 === this.y < o.h * 0.42 ? 1 : -1;
				bend = Math.abs(bend) * this.round;
			}
			const wide = o.speed / radius;
			this.spin += (clamp(bend * 1.6, -wide, wide) - this.spin) * (1 - exp(-4.5 * dt));
			// Solange die Gestalt sich auflöst, nimmt er erst Fahrt auf
			const fast = o.speed * (1 - 0.75 * this.form) * (1 + 0.12 * sin(this.time * 0.7));
			const pace = this.pace + (fast - this.pace) * (1 - exp(-1.6 * dt));
			[this.vx, this.vy] = [cos(now + this.spin * dt) * pace, sin(now + this.spin * dt) * pace];
		}
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		this.past.push({ x: this.x, y: this.y, t: this.time });
		while (this.past.length > 2 && this.past[1].t < this.time - TAIL) this.past.shift();
		const out = this.x < -o.unit * 5 || this.x > o.w + o.unit * 5;
		this.shown = clamp(this.shown + 1.6 * dt);
		if (!o.seat && !o.roam && out) [this.placed, this.shown] = [false, 0];
	}
	private back(way: number) {
		this.way = way;
		this.level = 0.2 + 0.42 * this.rand();
	}
	get away(): boolean {
		return !this.placed;
	}
	get pace(): number {
		return hypot(this.vx, this.vy);
	}
	/** Die Bahn vom Kopf zurück in gleichen Zeitabständen: x, y */
	path(out: Float32Array, k = 1) {
		let i = this.past.length - 1;
		for (let n = 0; n < PATH; n++) {
			const at = this.time - (n / (PATH - 1)) * TAIL;
			while (i > 0 && this.past[i - 1].t > at) i--;
			const b = this.past[i] ?? this;
			const a = this.past[max(0, i - 1)] ?? b;
			const f = 'pace' in b || a === b ? 1 : clamp((at - a.t) / (b.t - a.t || 1));
			out[n * 2] = (a.x + (b.x - a.x) * f) * k;
			out[n * 2 + 1] = (a.y + (b.y - a.y) * f) * k;
		}
	}
}

/** Funken, die sich vom Schweif lösen und in der Luft verglühen */
export class Sparks {
	/** x, y, Halbmesser, Licht */
	readonly dust: Float32Array;
	count = 0;
	private rest = 0;
	private all: { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; p: number }[] = [];

	constructor(private readonly most = 1500, private readonly rand: () => number = Math.random) {
		this.dust = new Float32Array(most * 4);
	}
	/** `path`: Bahn des Schweifs, mit `k` vergrößert */
	step(dt: number, comet: Comet, path: Float32Array, unit: number, k = 1) {
		const { rand } = this;
		const off = () => rand() + rand() - 1;
		this.rest += dt * 300 * min(1, comet.pace / 200) * (1 - comet.form) * comet.shown;
		for (; this.rest >= 1; this.rest--) {
			if (this.all.length >= this.most) continue;
			const at = Math.floor(rand() ** 1.5 * 20) * 2;
			const wide = unit * (0.14 + at * 0.015);
			this.all.push({ x: path[at] / k + off() * wide, y: path[at + 1] / k + off() * wide, vx: (rand() - 0.5) * unit * 0.3, vy: (rand() - 0.25) * unit * 0.35, age: 0, life: 0.8 + rand() * 2, size: 0.6 + rand() ** 3 * 1.5, p: rand() * 6.28 });
		}
		this.all = this.all.filter((d) => (d.age += dt) < d.life);
		this.count = this.all.length;
		this.all.forEach((d, i) => {
			const r = d.age / d.life;
			this.dust.set([(d.x + d.vx * d.age + 7 * d.age * sin(d.p + d.age * 2.7)) * k, (d.y + d.vy * d.age) * k, d.size * (1 - 0.4 * r) * k, (1 - r) ** 1.5 * (0.7 + 0.3 * sin(d.age * 7 + d.p))], i * 4);
		});
	}
	clear() {
		[this.all, this.count, this.rest] = [[], 0, 0];
	}
}
