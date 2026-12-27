/**
 * Stand von Sonne und Mond, selbst gerechnet: ohne Internet und ohne Integration.
 * Formeln nach Meeus, „Astronomical Algorithms“, gekürzt auf etwa eine Minute genau (Mond wenige Minuten).
 */
const RAD = Math.PI / 180;
const HOUR = 3_600_000;
const sin = (x: number) => Math.sin(x * RAD);
const cos = (x: number) => Math.cos(x * RAD);
const turn = (x: number) => ((x % 360) + 360) % 360;
/** Tage seit dem 1. Januar 2000, 12 Uhr */
const days = (time: number) => time / 86_400_000 - 10957.5;
const TILT = 23.4393;

export interface Place {
	lat: number;
	lon: number;
}
const sunAt = (d: number) => {
	const m = 357.5291 + 0.98560028 * d;
	return { lon: turn(280.4665 + 0.98564736 * d + 1.9148 * sin(m) + 0.02 * sin(2 * m) + 0.0003 * sin(3 * m)), lat: 0 };
};
const moonAt = (d: number) => {
	const [l, e, m, a, f] = [218.3164 + 13.17639648 * d, 297.8502 + 12.19074912 * d, 357.5291 + 0.98560028 * d, 134.9634 + 13.06499295 * d, 93.2721 + 13.22935024 * d];
	return {
		lon: turn(l + 6.289 * sin(a) + 1.274 * sin(2 * e - a) + 0.658 * sin(2 * e) + 0.214 * sin(2 * a) - 0.186 * sin(m) - 0.114 * sin(2 * f) + 0.059 * sin(2 * e - 2 * a) + 0.057 * sin(2 * e - m - a) + 0.053 * sin(2 * e + a) + 0.046 * sin(2 * e - m) - 0.041 * sin(m - a) - 0.035 * sin(e) - 0.03 * sin(m + a)),
		lat: 5.128 * sin(f) + 0.281 * sin(a + f) + 0.278 * sin(a - f) + 0.173 * sin(2 * e - f) + 0.055 * sin(2 * e - a + f) + 0.046 * sin(2 * e - a - f)
	};
};
/** Höhe über dem Horizont in Grad, ohne Lichtbrechung */
function height(of: typeof sunAt, time: number, p: Place): number {
	const d = days(time);
	const { lon, lat } = of(d);
	const up = Math.asin(sin(lat) * cos(TILT) + cos(lat) * sin(TILT) * sin(lon)) / RAD;
	const right = Math.atan2(sin(lon) * cos(TILT) - Math.tan(lat * RAD) * sin(TILT), cos(lon)) / RAD;
	const hour = 280.4606 + 360.98564737 * d + p.lon - right;
	return Math.asin(sin(p.lat) * sin(up) + cos(p.lat) * cos(up) * cos(hour)) / RAD;
}
export const sunHeight = (time: number, p: Place) => height(sunAt, time, p);
export const moonHeight = (time: number, p: Place) => height(moonAt, time, p);

/** Wann eine Höhe in dieser Zeit erreicht wird, steigend oder fallend */
function crossing(fn: (time: number) => number, from: number, to: number, level: number, rising: boolean): number | undefined {
	const step = HOUR / 4;
	for (let at = from; at < to; at += step) {
		let [a, b] = [at, Math.min(to, at + step)];
		const [x, y] = [fn(a) - level, fn(b) - level];
		if (rising ? !(x < 0 && y >= 0) : !(x >= 0 && y < 0)) continue;
		for (let i = 0; i < 16; i++) {
			const mid = (a + b) / 2;
			if (fn(mid) - level < 0 === rising) a = mid;
			else b = mid;
		}
		return b;
	}
	return undefined;
}
/** Oberer Rand der Sonne mit Lichtbrechung */
const RISE = -0.833;
export interface SunDay {
	rise?: number;
	set?: number;
	/** Höchster Stand */
	noon: number;
	top: number;
	/** Beginn der Morgen- und Ende der Abenddämmerung */
	dawn?: number;
	dusk?: number;
	/** Goldene Stunde: morgens bis, abends ab */
	goldEnd?: number;
	goldStart?: number;
	/** Millisekunden mit Sonne */
	light: number;
}
export function sunDay(day: Date, p: Place): SunDay {
	const from = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
	const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
	const at = (time: number) => sunHeight(time, p);
	const find = (level: number, rising: boolean) => crossing(at, from, to, level, rising);
	let noon = from;
	for (let x = from; x < to; x += HOUR / 4) if (at(x) > at(noon)) noon = x;
	for (let step = HOUR / 8; step > 5000; step /= 2) for (const x of [noon - step, noon + step]) if (at(x) > at(noon)) noon = x;
	const [rise, set] = [find(RISE, true), find(RISE, false)];
	const top = at(noon);
	const light = top < RISE ? 0 : rise !== undefined && set !== undefined ? (set > rise ? set - rise : to - rise + set - from) : rise !== undefined ? to - rise : set !== undefined ? set - from : to - from;
	return { rise, set, noon, top, dawn: find(-6, true), dusk: find(-6, false), goldEnd: find(6, true), goldStart: find(6, false), light };
}

/** 0 Neumond, 90 erstes Viertel, 180 Vollmond, 270 letztes Viertel */
const angle = (time: number) => turn(moonAt(days(time)).lon - sunAt(days(time)).lon);
function nextPhase(time: number, want: number): number {
	const off = (x: number) => turn(angle(x) - want + 180) - 180;
	let at = time;
	while (!(off(at) < 0 && off(at + 6 * HOUR) >= 0)) at += 6 * HOUR;
	let [a, b] = [at, at + 6 * HOUR];
	for (let i = 0; i < 20; i++) {
		const mid = (a + b) / 2;
		if (off(mid) < 0) a = mid;
		else b = mid;
	}
	return b;
}
export interface Moon {
	angle: number;
	/** Beleuchteter Teil, 0 bis 1 */
	lit: number;
	name: string;
	rise?: number;
	set?: number;
	full: number;
	fresh: number;
}
const NAMES = ['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel'];
export const MOON_NAMES = NAMES;
/** Neumond, Viertel und Vollmond heißen nur am Tag selbst so, das sind gut 12 Grad */
export function phaseName(a: number): string {
	const near = Math.round(a / 90);
	return Math.abs(a - near * 90) <= 6.1 ? NAMES[(near % 4) * 2] : NAMES[Math.floor(a / 90) * 2 + 1];
}
export function moonOf(now: Date, p: Place): Moon {
	const time = now.getTime();
	const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
	const a = angle(time);
	const at = (x: number) => moonHeight(x, p);
	return {
		angle: a,
		lit: (1 - cos(moonAt(days(time)).lat) * cos(a)) / 2,
		name: phaseName(a),
		rise: crossing(at, from, to, 0.125, true),
		set: crossing(at, from, to, 0.125, false),
		full: nextPhase(time, 180),
		fresh: nextPhase(time, 0)
	};
}
/** Umriss des hellen Teils in einem Kreis mit Radius 50 um 50,50. Südlich des Äquators steht er andersherum. */
export function moonPath(a: number, south = false): string {
	const waxing = a < 180;
	const right = waxing !== south;
	// Halbachse der Schattengrenze: 50 bei Neumond, 0 bei Halbmond, -50 bei Vollmond
	const r = 50 * cos(a);
	return `M50 0A50 50 0 0 ${right ? 1 : 0} 50 100A${Math.abs(r).toFixed(2)} 50 0 0 ${r > 0 === right ? 0 : 1} 50 0Z`;
}
