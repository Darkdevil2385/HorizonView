/** QR-Code nach ISO/IEC 18004: Bytes, Fehlerkorrektur M, Größen 1 bis 10. Ohne Zusatzpaket und ohne Internet. */

/** Je Größe: Fehlerkorrektur je Block, dann Anzahl und Länge der Datenblöcke */
const BLOCKS: [ec: number, ...groups: [n: number, data: number][]][] = [
	[10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]
];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// Rechnen im Körper GF(256) mit 0x11d
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
	EXP[i] = EXP[i + 255] = x;
	LOG[x] = i;
	x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function correction(data: number[], count: number): number[] {
	let poly = [1];
	for (let i = 0; i < count; i++) {
		const next = [...poly, 0];
		for (let j = 0; j < poly.length; j++) next[j + 1] ^= mul(poly[j], EXP[i]);
		poly = next;
	}
	const rest = [...data, ...Array<number>(count).fill(0)];
	for (let i = 0; i < data.length; i++) {
		const f = rest[i];
		if (f) for (let j = 0; j < poly.length; j++) rest[i + j] ^= mul(poly[j], f);
	}
	return rest.slice(data.length);
}

export const MASKS: ((y: number, x: number) => boolean)[] = [
	(y, x) => (y + x) % 2 === 0, (y) => y % 2 === 0, (_, x) => x % 3 === 0, (y, x) => (y + x) % 3 === 0,
	(y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
	(y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0, (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0
];

/** Restwert für die Angaben zu Format und Größe */
function guard(value: number, bits: number, poly: number): number {
	let v = value << bits;
	for (let i = 31 - Math.clz32(v); i >= bits; i = 31 - Math.clz32(v)) v ^= poly << (i - bits);
	return (value << bits) | v;
}

/** Wie gut sich ein Muster lesen lässt, kleiner ist besser */
function penalty(m: boolean[][]): number {
	const n = m.length;
	let sum = 0;
	let dark = 0;
	const FINDER = [true, false, true, true, true, false, true];
	for (const at of [(a: number, b: number) => m[a][b], (a: number, b: number) => m[b][a]])
		for (let a = 0; a < n; a++) {
			let run = 0;
			for (let b = 0; b < n; b++) {
				run = b && at(a, b) === at(a, b - 1) ? run + 1 : 1;
				if (run === 5) sum += 3;
				else if (run > 5) sum++;
				if (b + 7 <= n && FINDER.every((v, i) => at(a, b + i) === v)) {
					const quiet = (from: number) => [0, 1, 2, 3].every((i) => from + i < 0 || from + i >= n || !at(a, from + i));
					if (quiet(b - 4) || quiet(b + 7)) sum += 40;
				}
			}
		}
	for (let y = 0; y < n; y++)
		for (let x = 0; x < n; x++) {
			if (m[y][x]) dark++;
			if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) sum += 3;
		}
	return sum + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

/** Die Punkte des Codes, `true` ist dunkel. `undefined`: Text zu lang. */
export function qr(text: string): boolean[][] | undefined {
	const bytes = new TextEncoder().encode(text);
	const version = BLOCKS.findIndex(([, ...g], i) => bytes.length + (i < 9 ? 2 : 3) <= g.reduce((s, [n, d]) => s + n * d, 0)) + 1;
	if (!version || !text) return;
	const [ec, ...groups] = BLOCKS[version - 1];
	const room = groups.reduce((s, [n, d]) => s + n * d, 0);

	// Kennung für Bytes, Länge, Daten, Ende, dann auffüllen
	const bits: number[] = [];
	const put = (value: number, count: number) => {
		for (let i = count - 1; i >= 0; i--) bits.push((value >> i) & 1);
	};
	put(4, 4);
	put(bytes.length, version < 10 ? 8 : 16);
	for (const b of bytes) put(b, 8);
	put(0, Math.min(4, room * 8 - bits.length));
	while (bits.length % 8) bits.push(0);
	const data: number[] = [];
	for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((v, b) => v * 2 + b, 0));
	for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);

	const blocks: number[][] = [];
	let from = 0;
	for (const [n, d] of groups) for (let i = 0; i < n; i++) blocks.push(data.slice(from, (from += d)));
	const extra = blocks.map((b) => correction(b, ec));
	const stream: number[] = [];
	for (let i = 0; i < Math.max(...blocks.map((b) => b.length)); i++) for (const b of blocks) if (i < b.length) stream.push(b[i]);
	for (let i = 0; i < ec; i++) for (const b of extra) stream.push(b[i]);

	const size = 17 + version * 4;
	const m = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
	const fixed = m.map((r) => r.slice());
	const set = (y: number, x: number, on: boolean) => {
		if (y < 0 || x < 0 || y >= size || x >= size) return;
		m[y][x] = on;
		fixed[y][x] = true;
	};
	for (let i = 0; i < size; i++) {
		set(6, i, i % 2 === 0);
		set(i, 6, i % 2 === 0);
	}
	for (const [cy, cx] of [[3, 3], [3, size - 4], [size - 4, 3]])
		for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) set(cy + y, cx + x, ![2, 4].includes(Math.max(Math.abs(y), Math.abs(x))));
	const marks = ALIGN[version - 1];
	const last = marks.length - 1;
	marks.forEach((cy, i) => marks.forEach((cx, j) => {
		if ((!i && !j) || (!i && j === last) || (i === last && !j)) return;
		for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cy + y, cx + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
	}));
	if (version > 6) {
		const info = guard(version, 12, 0x1f25);
		for (let i = 0; i < 18; i++) {
			const on = ((info >> i) & 1) === 1;
			set(Math.floor(i / 3), size - 11 + (i % 3), on);
			set(size - 11 + (i % 3), Math.floor(i / 3), on);
		}
	}
	const format = (mask: number) => {
		const info = guard(mask, 10, 0x537) ^ 0x5412;
		for (let i = 0; i < 15; i++) {
			const on = ((info >> i) & 1) === 1;
			if (i < 6) set(i, 8, on);
			else if (i < 8) set(i + 1, 8, on);
			else set(size - 15 + i, 8, on);
			if (i < 8) set(8, size - 1 - i, on);
			else if (i < 9) set(8, 7, on);
			else set(8, 14 - i, on);
		}
		set(size - 8, 8, true);
	};
	format(0);

	// In Zweierspalten von rechts unten im Zickzack
	let k = 0;
	let up = false;
	for (let right = size - 1; right > 0; right -= 2) {
		if (right === 6) right--;
		up = !up;
		for (let i = 0; i < size; i++) {
			const y = up ? size - 1 - i : i;
			for (const x of [right, right - 1]) {
				if (fixed[y][x]) continue;
				m[y][x] = ((stream[k >> 3] ?? 0) >> (7 - (k & 7))) % 2 === 1;
				k++;
			}
		}
	}
	const flip = (mask: number) => m.forEach((r, y) => r.forEach((v, x) => !fixed[y][x] && MASKS[mask](y, x) && (r[x] = !v)));
	let best = [0, Infinity];
	for (let mask = 0; mask < 8; mask++) {
		format(mask);
		flip(mask);
		const p = penalty(m);
		if (p < best[1]) best = [mask, p];
		flip(mask);
	}
	format(best[0]);
	flip(best[0]);
	return m;
}

/** Sonderzeichen brauchen im WLAN-Code einen Schrägstrich davor */
const safe = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
export interface Wifi {
	ssid: string;
	password?: string;
	/** `WPA`, `WEP` oder `nopass` */
	security?: string;
	hidden?: boolean;
}
export function wifiText({ ssid, password = '', security, hidden }: Wifi): string {
	const kind = security === 'nopass' || !password ? 'nopass' : security === 'WEP' ? 'WEP' : 'WPA';
	return `WIFI:T:${kind};S:${safe(ssid)};${kind === 'nopass' ? '' : `P:${safe(password)};`}${hidden ? 'H:true;' : ''};`;
}
