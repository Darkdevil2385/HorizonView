/** Himmel hinter der Wetter-Karte: Farben und Bild nach Wetterlage und Sonnenstand. Idee von der „Dynamic Weather Card“, selbst gezeichnet. */
export type Phase = 'day' | 'dawn' | 'dusk' | 'night';

const TIMES = 45 * 60_000;

export function phaseOf(sun: { state: string; attributes: Record<string, any> } | undefined, now: Date, condition = ''): Phase {
	if (condition === 'clear-night') return 'night';
	if (!sun) return now.getHours() >= 7 && now.getHours() < 19 ? 'day' : 'night';
	const height = Number(sun.attributes.elevation ?? NaN);
	if (Number.isFinite(height)) return height > 6 ? 'day' : height < -6 ? 'night' : sun.attributes.rising ? 'dawn' : 'dusk';
	const until = (key: string) => new Date(sun.attributes[key]).getTime() - now.getTime();
	if (until('next_rising') < TIMES) return 'dawn';
	if (until('next_setting') < TIMES) return 'dusk';
	return sun.state === 'below_horizon' ? 'night' : 'day';
}

type Colors = Record<Phase, [top: string, bottom: string]>;
/** Dunkel genug für weiße Schrift, auch ohne Abdunkeln (tests/sky.test.ts) */
const CLEAR: Colors = { day: ['#17629f', '#39789f'], dawn: ['#3c4a7d', '#a8533d'], dusk: ['#3a2f66', '#a84b39'], night: ['#0b1430', '#25335f'] };
const GREY: Colors = { day: ['#4d6478', '#61737f'], dawn: ['#4a4f6b', '#7d6160'], dusk: ['#453f5c', '#7a5757'], night: ['#161d2b', '#323c4e'] };
const DARK: Colors = { day: ['#34495c', '#52677a'], dawn: ['#383f57', '#695b64'], dusk: ['#322f47', '#61505c'], night: ['#0f1622', '#2a3442'] };
const SNOW: Colors = { day: ['#4f6a84', '#647b91'], dawn: ['#4f5877', '#80686f'], dusk: ['#494468', '#775f70'], night: ['#1a2438', '#3b4860'] };

interface Scene {
	colors: Colors;
	/** Bedeckung, 0 bis 1 */
	clouds: number;
	/** Sonne oder Mond und Sterne */
	lights?: boolean;
	rain?: number;
	snow?: number;
	hail?: number;
	fog?: boolean;
	wind?: boolean;
	storm?: boolean;
}
export const SCENES: Record<string, Scene> = {
	sunny: { colors: CLEAR, clouds: 0, lights: true },
	'clear-night': { colors: CLEAR, clouds: 0, lights: true },
	partlycloudy: { colors: CLEAR, clouds: 0.45, lights: true },
	cloudy: { colors: GREY, clouds: 1 },
	fog: { colors: GREY, clouds: 0.3, fog: true },
	windy: { colors: CLEAR, clouds: 0.4, lights: true, wind: true },
	'windy-variant': { colors: GREY, clouds: 0.9, wind: true },
	rainy: { colors: DARK, clouds: 0.8, rain: 70 },
	pouring: { colors: DARK, clouds: 1, rain: 170 },
	snowy: { colors: SNOW, clouds: 0.7, snow: 80 },
	'snowy-rainy': { colors: SNOW, clouds: 0.8, snow: 40, rain: 45 },
	hail: { colors: DARK, clouds: 0.9, hail: 60 },
	lightning: { colors: DARK, clouds: 1, storm: true },
	'lightning-rainy': { colors: DARK, clouds: 1, storm: true, rain: 100 },
	exceptional: { colors: DARK, clouds: 1, wind: true }
};
export const sceneOf = (condition = '') => SCENES[condition] ?? SCENES.cloudy;
export const skyColors = (condition: string | undefined, phase: Phase) => sceneOf(condition).colors[phase];

/** Feste Zufallszahl je Teilchen, so braucht das Bild kein Gedächtnis und sieht stehend gut aus */
const rnd = (i: number, salt = 1) => {
	const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return n - Math.floor(n);
};
const loop = (value: number, size: number) => ((value % size) + size) % size;

/** Ein Bild zur Zeit `t` in Sekunden */
export function paint(c: CanvasRenderingContext2D, w: number, h: number, t: number, condition: string | undefined, phase: Phase, still = false) {
	const s = sceneOf(condition);
	const area = Math.min(1.6, Math.max(0.35, (w * h) / 90_000));
	c.clearRect(0, 0, w, h);
	const back = c.createLinearGradient(0, 0, w * 0.35, h);
	const [top, bottom] = s.colors[phase];
	back.addColorStop(0, top);
	back.addColorStop(1, bottom);
	c.fillStyle = back;
	c.fillRect(0, 0, w, h);
	if (s.lights) lights(c, w, h, t, phase);
	clouds(c, w, h, t, s.clouds, phase === 'day' ? 0.3 : phase === 'night' ? 0.13 : 0.2);
	if (s.fog) fog(c, w, h, t);
	if (s.wind) wind(c, w, h, t);
	if (s.rain) rain(c, w, h, t, Math.round(s.rain * area), s.rain > 120);
	if (s.snow) snow(c, w, h, t, Math.round(s.snow * area));
	if (s.hail) hail(c, w, h, t, Math.round(s.hail * area));
	if (s.storm) storm(c, w, h, t, still);
	c.globalAlpha = 1;
}

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, `rgba(${color},${alpha})`);
	g.addColorStop(0.4, `rgba(${color},${alpha * 0.4})`);
	g.addColorStop(1, `rgba(${color},0)`);
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Sonne und Mond stehen in der Mitte, links und rechts steht Schrift */
function lights(c: CanvasRenderingContext2D, w: number, h: number, t: number, phase: Phase) {
	const [x, y, r] = [w * 0.52, Math.min(h * 0.17, 40), Math.min(22, Math.max(8, Math.min(w * 0.05, h * 0.09)))];
	if (phase === 'dawn' || phase === 'dusk') return glow(c, w * 0.54, h, Math.max(w, h) * 0.55, '255,170,95', 0.45);
	if (phase === 'day') {
		glow(c, x, y, r * (6 + Math.sin(t * 0.5) * 0.4), '255,226,150', 0.6);
		c.fillStyle = '#ffe9ad';
		c.beginPath();
		c.arc(x, y, r, 0, 7);
		return c.fill();
	}
	c.fillStyle = '#fff';
	for (let i = 0; i < Math.min(60, (w * h) / 2200); i++) {
		c.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * (0.4 + rnd(i, 3)) + i * 2));
		c.beginPath();
		c.arc(rnd(i) * w, rnd(i, 2) * h * 0.85, 0.5 + rnd(i, 4) * 0.8, 0, 7);
		c.fill();
	}
	c.globalAlpha = 1;
	glow(c, x, y, r * 4, '205,220,255', 0.3);
	// Sichel aus zwei Bögen
	c.fillStyle = '#eef2ff';
	c.beginPath();
	c.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
	c.ellipse(x, y, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, true);
	c.fill();
}

function clouds(c: CanvasRenderingContext2D, w: number, h: number, t: number, cover: number, alpha: number) {
	const count = cover && Math.max(2, Math.round((w / 95) * cover));
	for (let i = 0; i < count; i++) {
		const size = (0.6 + rnd(i, 5) * 0.7) * Math.min(95, Math.max(45, h * 0.42));
		const road = w + size * 3;
		const x = loop(((i + rnd(i, 6) * 0.5) * road) / count + t * (2 + rnd(i, 7) * 4), road) - size * 1.8;
		const y = h * (0.06 + rnd(i, 8) * 0.34);
		const g = c.createLinearGradient(0, y - size * 0.6, 0, y + size * 0.4);
		g.addColorStop(0, `rgba(255,255,255,${alpha})`);
		g.addColorStop(1, `rgba(255,255,255,${alpha * 0.15})`);
		c.fillStyle = g;
		c.beginPath();
		for (const [dx, dy, r] of [[0, 0.1, 0.28], [0.32, -0.1, 0.38], [0.72, -0.16, 0.42], [1.1, 0, 0.34], [1.4, 0.12, 0.24]]) {
			c.moveTo(x + (dx + r) * size, y + dy * size);
			c.arc(x + dx * size, y + dy * size, r * size, 0, 7);
		}
		c.fill();
	}
}

function rain(c: CanvasRenderingContext2D, w: number, h: number, t: number, count: number, heavy: boolean) {
	const slope = heavy ? 0.22 : 0.12;
	c.strokeStyle = '#dcedff';
	c.lineCap = 'round';
	for (let i = 0; i < count; i++) {
		const long = (heavy ? 15 : 10) + rnd(i, 3) * 8;
		const y = loop(rnd(i, 2) * h + t * (heavy ? 420 : 260) * (0.75 + rnd(i, 4) * 0.5), h + 40) - 20;
		const x = loop(rnd(i) * w - y * slope, w + 20) - 10;
		c.globalAlpha = 0.16 + rnd(i, 5) * 0.3;
		c.lineWidth = heavy ? 1.4 : 1;
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(x - long * slope, y + long);
		c.stroke();
	}
}

function snow(c: CanvasRenderingContext2D, w: number, h: number, t: number, count: number) {
	c.fillStyle = '#fff';
	for (let i = 0; i < count; i++) {
		const near = rnd(i, 3);
		const y = loop(rnd(i, 2) * h + t * (12 + near * 22), h + 12) - 6;
		const x = loop(rnd(i) * w + Math.sin(t * (0.4 + rnd(i, 4) * 0.5) + i) * 9, w + 10) - 5;
		c.globalAlpha = 0.35 + near * 0.45;
		c.beginPath();
		c.arc(x, y, 0.9 + near * 1.9, 0, 7);
		c.fill();
	}
}

function hail(c: CanvasRenderingContext2D, w: number, h: number, t: number, count: number) {
	c.fillStyle = '#eef7ff';
	for (let i = 0; i < count; i++) {
		const y = loop(rnd(i, 2) * h + t * (300 + rnd(i, 4) * 160), h + 20) - 10;
		c.globalAlpha = 0.4 + rnd(i, 5) * 0.35;
		c.beginPath();
		c.arc(loop(rnd(i) * w - y * 0.08, w), y, 1.3 + rnd(i, 3) * 1.5, 0, 7);
		c.fill();
	}
}

function fog(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
	for (let i = 0; i < 4; i++) {
		const y = h * (0.32 + i * 0.19);
		const g = c.createLinearGradient(0, y - h * 0.12, 0, y + h * 0.3);
		g.addColorStop(0, 'rgba(225,232,238,0)');
		g.addColorStop(0.45, 'rgba(225,232,238,.17)');
		g.addColorStop(1, 'rgba(225,232,238,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(0, h);
		for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, y - h * 0.1 + Math.sin(x / 70 + t * (0.18 + i * 0.05) + i * 2) * h * 0.045);
		c.lineTo(w, h);
		c.fill();
	}
}

function wind(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
	c.strokeStyle = '#fff';
	c.lineWidth = 1.3;
	c.lineCap = 'round';
	for (let i = 0; i < 9; i++) {
		const long = 50 + rnd(i, 2) * 80;
		const x = loop(rnd(i) * w + t * (90 + rnd(i, 3) * 90), w + long * 2) - long;
		const y = h * (0.08 + rnd(i, 4) * 0.84);
		c.globalAlpha = 0.1 + rnd(i, 5) * 0.16;
		c.beginPath();
		c.moveTo(x, y);
		c.bezierCurveTo(x + long * 0.35, y - 7, x + long * 0.65, y + 7, x + long, y);
		c.stroke();
	}
}

/** Alle paar Sekunden ein Blitz mit einem weichen Aufleuchten, kein Flackern */
function storm(c: CanvasRenderingContext2D, w: number, h: number, t: number, still: boolean) {
	const every = 8;
	const round = Math.floor(t / every);
	const age = still ? 0 : t - round * every;
	if (age > 0.7) return;
	const fade = 1 - age / 0.7;
	if (!still) {
		c.globalAlpha = 0.16 * fade;
		c.fillStyle = '#dfe8ff';
		c.fillRect(0, 0, w, h);
	}
	let x = w * (0.42 + (still ? 0.5 : rnd(round, 9)) * 0.24);
	c.globalAlpha = 0.8 * fade;
	c.strokeStyle = '#fff3c4';
	c.lineWidth = 2;
	c.lineJoin = 'round';
	c.beginPath();
	c.moveTo(x, 0);
	for (let i = 1; i <= 6; i++) {
		x += (rnd(round * 7 + i, 10) - 0.45) * w * 0.05;
		c.lineTo(x, (h * 0.62 * i) / 6);
	}
	c.stroke();
}
