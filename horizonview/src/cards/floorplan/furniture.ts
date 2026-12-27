/** Möbel und anderes von oben, aus einfachen Formen gezeichnet. Maße in Zentimetern, die Mitte liegt bei 0/0, die Rückseite oben. */

/** Farbe eines Teils: Grundfarbe, dunkler, heller, fest vorgegeben oder nur eine Linie */
export interface Part {
	d: string;
	tone: 'base' | 'dark' | 'light' | 'line' | (string & {});
}
export interface Shape {
	name: string;
	group: string;
	w: number;
	h: number;
	/** So hoch steht es in der schrägen Ansicht */
	high: number;
	color: string;
	/** Runder Umriss */
	round?: boolean;
	/** Breite und Tiefe gehören zusammen */
	keep?: boolean;
	draw: (w: number, h: number) => Part[];
}

const n = (v: number) => Math.round(v * 10) / 10;
/** Rechteck mit runden Ecken, Anfang links oben */
export function box(x: number, y: number, w: number, h: number, r = 0): string {
	const c = Math.max(0, Math.min(r, w / 2, h / 2));
	if (w <= 0 || h <= 0) return '';
	return c < 0.5 ? `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z` : `M${n(x + c)} ${n(y)}h${n(w - 2 * c)}a${n(c)} ${n(c)} 0 0 1 ${n(c)} ${n(c)}v${n(h - 2 * c)}a${n(c)} ${n(c)} 0 0 1 ${n(-c)} ${n(c)}h${n(2 * c - w)}a${n(c)} ${n(c)} 0 0 1 ${n(-c)} ${n(-c)}v${n(2 * c - h)}a${n(c)} ${n(c)} 0 0 1 ${n(c)} ${n(-c)}z`;
}
export const oval = (x: number, y: number, rx: number, ry = rx): string => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;
const line = (...p: number[]) => `M${n(p[0])} ${n(p[1])}${p.slice(2).reduce((s, _, i, all) => (i % 2 ? s : `${s}L${n(all[i])} ${n(all[i + 1])}`), '')}`;
const all = (w: number, h: number, r = 4): Part => ({ d: box(-w / 2, -h / 2, w, h, r), tone: 'base' });
const part = (tone: Part['tone'], ...d: string[]): Part => ({ d: d.join(''), tone });
/** `count` gleich breite Felder nebeneinander */
const fields = (x: number, y: number, w: number, h: number, count: number, gap = 4, r = 8) => Array.from({ length: count }, (_, i) => box(x + (w / count) * i + gap / 2, y, w / count - gap, h, r)).join('');
const seats = (long: number, size = 78) => Math.max(1, Math.round(long / size));

function sofa(w: number, h: number): Part[] {
	const [arm, back] = [Math.min(24, w * 0.14), Math.min(24, h * 0.28)];
	return [all(w, h, 14), part('dark', box(-w / 2, -h / 2, w, back, 12), box(-w / 2, -h / 2, arm, h, 10), box(w / 2 - arm, -h / 2, arm, h, 10)), part('light', fields(-w / 2 + arm, -h / 2 + back, w - 2 * arm, h - back - 3, seats(w - 2 * arm)))];
}
function bed(w: number, h: number): Part[] {
	const count = w > 135 ? 2 : 1;
	return [all(w, h, 8), part('dark', box(-w / 2, -h / 2, w, 10, 4)), part('#f4f5f8', fields(-w / 2 + 5, -h / 2 + 16, w - 10, Math.min(46, h * 0.24), count, 8, 12)), part('light', box(-w / 2 + 3, -h / 2 + h * 0.34, w - 6, h * 0.66 - 3, 8)), part('line', line(-w / 2 + 3, -h / 2 + h * 0.46, w / 2 - 3, -h / 2 + h * 0.46))];
}
function table(w: number, h: number): Part[] {
	// Stühle an die langen Seiten, bei großen Tischen auch an die Enden
	const [deep, wide] = [Math.min(24, h * 0.24), Math.min(44, w * 0.3)];
	const count = Math.max(1, Math.floor((w - 20) / 58));
	const row = (y: number) => Array.from({ length: count }, (_, i) => box(-w / 2 + ((i + 0.5) * w) / count - wide / 2, y, wide, deep + 14, 8)).join('');
	return [part('dark', row(-h / 2), row(h / 2 - deep - 14)), part('base', box(-w / 2, -h / 2 + deep, w, h - 2 * deep, 6)), part('line', box(-w / 2 + 6, -h / 2 + deep + 6, w - 12, h - 2 * deep - 12, 4))];
}
function round(w: number, h: number): Part[] {
	const seat = Math.min(w, h) * 0.3;
	const spots = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => box(x * (w / 2 - seat / 2) - seat / 2, y * (h / 2 - seat / 2) - seat / 2, seat, seat, seat * 0.3));
	return [part('dark', ...spots), part('base', oval(0, 0, w * 0.34, h * 0.34)), part('line', oval(0, 0, w * 0.29, h * 0.29))];
}
const cupboard = (w: number, h: number): Part[] => {
	const count = seats(w, 60);
	return [all(w, h, 3), part('line', ...Array.from({ length: count - 1 }, (_, i) => line(-w / 2 + ((i + 1) * w) / count, -h / 2, -w / 2 + ((i + 1) * w) / count, h / 2))), part('dark', box(-w / 2, h / 2 - Math.min(6, h * 0.15), w, Math.min(6, h * 0.15)))];
};
const hob = (x: number, y: number, s: number): Part[] => [part('#2a2e38', box(x - s / 2, y - s / 2, s, s, 5)), part('#7b8294', ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => oval(x + a * s * 0.23, y + b * s * 0.23, s * (i % 3 ? 0.13 : 0.17))))];
const bowl = (x: number, y: number, w: number, h: number): Part[] => [part('#dfe6ee', box(x - w / 2, y - h / 2, w, h, 8)), part('#9fb0c0', box(x - w / 2 + 5, y - h / 2 + 8, w - 10, h - 13, 7)), part('#5d6b7b', oval(x, y + 1, 3), box(x - 2, y - h / 2 + 2, 4, h * 0.3, 2))];
function leaves(w: number, h: number, count: number, inner = 0.55): Part[] {
	const at = (i: number, r: number): [number, number] => [Math.cos((i / count) * 2 * Math.PI) * (w / 2) * r, Math.sin((i / count) * 2 * Math.PI) * (h / 2) * r];
	const list = Array.from({ length: count }, (_, i) => oval(...at(i, 1 - inner / 2), (w / 2) * (inner / 2), (h / 2) * (inner / 2)));
	return [part('base', ...list, oval(0, 0, w * 0.36, h * 0.36)), part('dark', ...Array.from({ length: count }, (_, i) => oval(...at(i + 0.5, 0.52), w * 0.075, h * 0.075))), part('light', ...Array.from({ length: Math.ceil(count / 2) }, (_, i) => oval(...at(i * 2, 0.3), w * 0.07, h * 0.07)))];
}
function car(w: number, h: number): Part[] {
	const [x, y] = [-w / 2, -h / 2];
	return [part('#20242d', box(x - 1, y + h * 0.13, 12, h * 0.15, 5), box(w / 2 - 11, y + h * 0.13, 12, h * 0.15, 5), box(x - 1, y + h * 0.71, 12, h * 0.15, 5), box(w / 2 - 11, y + h * 0.71, 12, h * 0.15, 5)), part('base', box(x + 4, y, w - 8, h, w * 0.3)), part('#26303d', box(x + w * 0.14, y + h * 0.27, w * 0.72, h * 0.15, 14), box(x + w * 0.16, y + h * 0.76, w * 0.68, h * 0.1, 12)), part('light', box(x + w * 0.16, y + h * 0.4, w * 0.68, h * 0.37, 12)), part('#fff3c4', box(x + w * 0.14, y + 6, w * 0.2, 12, 6), box(w / 2 - w * 0.34, y + 6, w * 0.2, 12, 6)), part('#e2574c', box(x + w * 0.14, h / 2 - 14, w * 0.2, 9, 4), box(w / 2 - w * 0.34, h / 2 - 14, w * 0.2, 9, 4))];
}

const [LIVING, DINING, BEDROOM, KITCHEN, BATH, HOUSE, OUTSIDE] = ['Wohnen', 'Essen und Arbeiten', 'Schlafen', 'Küche', 'Bad', 'Haus', 'Draußen'];
const WOOD = '#a9774a';
const WHITE = '#e3e7ec';
const GREEN = '#4f9a57';
export const SHAPES: Record<string, Shape> = {
	sofa: { name: 'Sofa', group: LIVING, w: 220, h: 95, high: 34, color: '#6f86a8', draw: sofa },
	corner: {
		name: 'Ecksofa', group: LIVING, w: 270, h: 190, high: 30, color: '#6f86a8',
		draw: (w, h) => {
			const [deep, back] = [Math.min(95, h * 0.5, w * 0.4), 22];
			const [x, y] = [-w / 2, -h / 2];
			return [part('base', box(x, y, w, deep, 14), box(x, y, deep, h, 14)), part('dark', box(x, y, w, back, 11), box(x, y, back, h, 11), box(w / 2 - 20, y, 20, deep, 10)), part('light', fields(x + deep, y + back, w - deep - 20, deep - back - 3, seats(w - deep - 20)), box(x + back + 2, y + back, deep - back - 4, deep - back - 3, 8), box(x + back + 2, y + deep, deep - back - 4, h - deep - 4, 8))];
		}
	},
	armchair: { name: 'Sessel', group: LIVING, w: 90, h: 90, high: 32, color: '#6f86a8', draw: sofa },
	coffee: { name: 'Couchtisch', group: LIVING, w: 110, h: 60, high: 18, color: WOOD, draw: (w, h) => [all(w, h, 10), part('line', box(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 7))] },
	tv: { name: 'Fernseher', group: LIVING, w: 180, h: 42, high: 24, color: WOOD, draw: (w, h) => [all(w, h, 3), part('line', line(-w / 6, h / 2, -w / 6, -h / 8), line(w / 6, h / 2, w / 6, -h / 8)), part('#171a21', box(-w * 0.39, -h / 2 + 5, w * 0.78, Math.min(9, h * 0.25), 2)), part('#7fb5ff', box(-w * 0.37, -h / 2 + 5 + Math.min(9, h * 0.25), w * 0.74, 2.5))] },
	shelf: { name: 'Regal', group: LIVING, w: 120, h: 35, high: 75, color: WOOD, draw: (w, h) => [all(w, h, 2), part('light', box(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8)), part('dark', ...Array.from({ length: Math.max(1, Math.floor(w / 11)) }, (_, i) => box(-w / 2 + 6 + i * 11, -h / 2 + 6, 6, (h - 12) * (0.65 + ((i * 7) % 4) * 0.11))))] },
	rug: { name: 'Teppich', group: LIVING, w: 240, h: 170, high: 0, color: '#b98a86', draw: (w, h) => [all(w, h, 5), part('light', box(-w / 2 + 11, -h / 2 + 11, w - 22, h - 22, 3)), part('base', box(-w / 2 + 19, -h / 2 + 19, w - 38, h - 38, 2)), part('line', `M0 ${n(-h * 0.27)}L${n(w * 0.27)} 0L0 ${n(h * 0.27)}L${n(-w * 0.27)} 0z`)] },
	plant: { name: 'Pflanze', group: LIVING, w: 55, h: 55, high: 30, color: GREEN, round: true, keep: true, draw: (w, h) => leaves(w, h, 7) },
	stove: { name: 'Kamin', group: LIVING, w: 90, h: 55, high: 60, color: '#6b7079', draw: (w, h) => [all(w, h, 5), part('#23262d', box(-w * 0.36, h * 0.08, w * 0.72, h * 0.34, 3)), part('#ff9b3d', oval(-w * 0.14, h * 0.25, w * 0.09, h * 0.11), oval(w * 0.02, h * 0.23, w * 0.11, h * 0.14), oval(w * 0.18, h * 0.26, w * 0.08, h * 0.1)), part('dark', oval(0, -h * 0.22, h * 0.15))] },
	piano: { name: 'Klavier', group: LIVING, w: 150, h: 60, high: 45, color: '#3b3f49', draw: (w, h) => [all(w, h, 4), part('#f3f4f6', box(-w / 2 + 8, h / 2 - 22, w - 16, 16)), part('#23262d', ...Array.from({ length: Math.floor((w - 20) / 9) }, (_, i) => (i % 7 === 2 || i % 7 === 6 ? '' : box(-w / 2 + 14 + i * 9, h / 2 - 22, 5, 10))))] },
	table: { name: 'Esstisch', group: DINING, w: 180, h: 140, high: 28, color: WOOD, draw: table },
	round: { name: 'Runder Tisch', group: DINING, w: 160, h: 160, high: 28, color: WOOD, round: true, draw: round },
	chair: { name: 'Stuhl', group: DINING, w: 46, h: 48, high: 20, color: WOOD, draw: (w, h) => [part('base', box(-w / 2, -h / 2 + 4, w, h - 4, 9)), part('dark', box(-w / 2, -h / 2, w, 10, 5))] },
	desk: { name: 'Schreibtisch', group: DINING, w: 140, h: 115, high: 28, color: WOOD, draw: (w, h) => { const top = h * 0.6; return [part('#4a5160', oval(0, h / 2 - 25, 25, 25)), part('#6b7384', box(-22, h / 2 - 10, 44, 10, 5)), part('base', box(-w / 2, -h / 2, w, top, 5)), part('#20242d', box(-w * 0.2, -h / 2 + 8, w * 0.4, 7, 2)), part('light', box(-w * 0.16, -h / 2 + top * 0.55, w * 0.32, top * 0.24, 3))]; } },
	double: { name: 'Doppelbett', group: BEDROOM, w: 180, h: 210, high: 24, color: '#8193b0', draw: bed },
	single: { name: 'Einzelbett', group: BEDROOM, w: 100, h: 210, high: 24, color: '#8193b0', draw: bed },
	wardrobe: { name: 'Kleiderschrank', group: BEDROOM, w: 200, h: 60, high: 85, color: '#b9a48a', draw: cupboard },
	dresser: { name: 'Kommode', group: BEDROOM, w: 110, h: 45, high: 38, color: '#b9a48a', draw: cupboard },
	night: { name: 'Nachttisch', group: BEDROOM, w: 45, h: 40, high: 22, color: WOOD, draw: (w, h) => [all(w, h, 4), part('light', oval(0, 0, Math.min(w, h) * 0.28))] },
	counter: { name: 'Küchenzeile', group: KITCHEN, w: 260, h: 62, high: 38, color: '#c8ccd3', draw: (w, h) => { const s = Math.min(h * 0.8, w * 0.28); return [all(w, h, 3), part('dark', box(-w / 2, h / 2 - 4, w, 4)), ...hob(w / 2 - s * 0.8, 0, s), ...bowl(-w / 2 + s * 0.95, 0, s * 1.2, s * 0.9)]; } },
	hob: { name: 'Herd', group: KITCHEN, w: 60, h: 60, high: 38, color: '#c8ccd3', draw: (w, h) => [all(w, h, 3), ...hob(0, 0, Math.min(w, h) * 0.86)] },
	sink: { name: 'Spüle', group: KITCHEN, w: 80, h: 60, high: 38, color: '#c8ccd3', draw: (w, h) => [all(w, h, 3), ...bowl(0, 0, w * 0.74, h * 0.78)] },
	fridge: { name: 'Kühlschrank', group: KITCHEN, w: 60, h: 65, high: 80, color: WHITE, draw: (w, h) => [all(w, h, 4), part('dark', box(-w / 2, h / 2 - 6, w, 6, 2)), part('#6b7787', `M0 ${n(-h * 0.3)}V${n(h * 0.16)}`, line(-w * 0.2, -h * 0.19, w * 0.2, h * 0.05), line(w * 0.2, -h * 0.19, -w * 0.2, h * 0.05))].map((p, i) => (i === 2 ? { ...p, tone: 'line' } : p)) },
	island: { name: 'Kochinsel', group: KITCHEN, w: 190, h: 95, high: 38, color: '#c8ccd3', draw: (w, h) => { const s = Math.min(h * 0.6, w * 0.34); return [all(w, h, 5), part('line', box(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 3)), ...hob(w * 0.24, 0, s)]; } },
	bath: { name: 'Badewanne', group: BATH, w: 170, h: 75, high: 25, color: WHITE, draw: (w, h) => [all(w, h, 10), part('#a9d2ea', box(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, h * 0.36)), part('#5d6b7b', oval(-w / 2 + 24, 0, 4), box(-w / 2 + 1, -5, 16, 10, 3))] },
	shower: { name: 'Dusche', group: BATH, w: 90, h: 90, high: 6, color: WHITE, draw: (w, h) => [all(w, h, 4), part('#bfe0f0', box(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 3)), part('line', line(-w / 2 + 5, -h / 2 + 5, w / 2 - 5, h / 2 - 5), line(w / 2 - 5, -h / 2 + 5, -w / 2 + 5, h / 2 - 5)), part('#5d6b7b', oval(0, 0, 6))] },
	toilet: { name: 'Toilette', group: BATH, w: 40, h: 62, high: 22, color: WHITE, draw: (w, h) => [part('base', box(-w / 2, -h / 2, w, h * 0.29, 5), box(-w * 0.43, -h * 0.17, w * 0.86, h * 0.67, w * 0.43)), part('#a9c6d8', box(-w * 0.27, -h * 0.07, w * 0.54, h * 0.46, w * 0.27))] },
	basin: { name: 'Waschbecken', group: BATH, w: 65, h: 48, high: 36, color: WHITE, draw: (w, h) => [all(w, h, 9), part('#a9c6d8', oval(0, h * 0.07, w * 0.36, h * 0.3)), part('#5d6b7b', box(-2.5, -h / 2 + 3, 5, h * 0.32, 2))] },
	washer: { name: 'Waschmaschine', group: BATH, w: 60, h: 60, high: 38, color: WHITE, draw: (w, h) => { const r = Math.min(w, h) * 0.3; return [all(w, h, 4), part('dark', box(-w / 2, -h / 2, w, h * 0.14, 3)), part('#8fa3b5', oval(0, h * 0.09, r)), part('#4d6a86', oval(0, h * 0.09, r * 0.72))]; } },
	stairs: { name: 'Treppe', group: HOUSE, w: 100, h: 280, high: 0, color: '#b7a58d', draw: (w, h) => [all(w, h, 0), part('line', ...Array.from({ length: Math.max(2, Math.round(h / 26)) - 1 }, (_, i, l = Math.max(2, Math.round(h / 26))) => line(-w / 2, -h / 2 + ((i + 1) * h) / l, w / 2, -h / 2 + ((i + 1) * h) / l)), line(0, h * 0.42, 0, -h * 0.42), line(-w * 0.13, -h * 0.35, 0, -h * 0.42, w * 0.13, -h * 0.35))] },
	radiator: { name: 'Heizkörper', group: HOUSE, w: 100, h: 14, high: 32, color: WHITE, draw: (w, h) => [all(w, h, 3), part('line', ...Array.from({ length: Math.max(1, Math.floor(w / 9)) }, (_, i) => line(-w / 2 + 5 + i * 9, -h / 2 + 2, -w / 2 + 5 + i * 9, h / 2 - 2)))] },
	battery: { name: 'Technikschrank', group: HOUSE, w: 70, h: 35, high: 70, color: WHITE, draw: (w, h) => [all(w, h, 5), part('#3fbf86', `M${n(w * 0.05)} ${n(-h * 0.34)}L${n(-w * 0.13)} ${n(h * 0.06)}H0L${n(-w * 0.05)} ${n(h * 0.34)}L${n(w * 0.13)} ${n(-h * 0.06)}H0z`)] },
	car: { name: 'Auto', group: OUTSIDE, w: 185, h: 450, high: 34, color: '#8a97a8', draw: car },
	bike: { name: 'Fahrrad', group: OUTSIDE, w: 60, h: 180, high: 0, color: '#3f4756', draw: (w, h) => [part('dark', box(-3, -h / 2, 6, h * 0.36, 3), box(-3, h * 0.14, 6, h * 0.36, 3)), part('base', box(-2.5, -h * 0.3, 5, h * 0.55, 2), box(-w / 2, -h * 0.26, w, 5, 2)), part('dark', box(-7, h * 0.08, 14, 28, 6))] },
	bin: { name: 'Mülltonne', group: OUTSIDE, w: 58, h: 73, high: 40, color: '#5b626e', draw: (w, h) => [all(w, h, 8), part('dark', box(-w / 2, -h / 2, w, 9, 4)), part('line', box(-w / 2 + 7, -h / 2 + 15, w - 14, h - 22, 5))] },
	tree: { name: 'Baum', group: OUTSIDE, w: 280, h: 280, high: 0, color: GREEN, round: true, keep: true, draw: (w, h) => leaves(w, h, 11, 0.45) },
	bush: { name: 'Busch', group: OUTSIDE, w: 100, h: 100, high: 0, color: GREEN, round: true, draw: (w, h) => leaves(w, h, 6, 0.6) },
	parasol: { name: 'Sonnenschirm', group: OUTSIDE, w: 260, h: 260, high: 0, color: '#d9905a', round: true, keep: true, draw: (w, h) => { const p = Array.from({ length: 8 }, (_, i): [number, number] => [Math.cos((i / 4 + 0.125) * Math.PI) * w * 0.5, Math.sin((i / 4 + 0.125) * Math.PI) * h * 0.5]); return [part('base', `${line(...p.flat())}z`), part('light', ...p.filter((_, i) => i % 2).map(([x, y], i) => `M0 0L${n(x)} ${n(y)}L${n(p[(i * 2 + 2) % 8][0])} ${n(p[(i * 2 + 2) % 8][1])}z`)), part('dark', oval(0, 0, 6))]; } },
	lounger: { name: 'Liege', group: OUTSIDE, w: 70, h: 195, high: 18, color: '#c9b48f', draw: (w, h) => [all(w, h, 6), part('light', box(-w / 2 + 5, -h / 2 + 5, w - 10, h * 0.33, 6), box(-w / 2 + 5, -h / 2 + h * 0.37, w - 10, h * 0.6, 6))] },
	pool: { name: 'Pool', group: OUTSIDE, w: 500, h: 300, high: 0, color: '#5fb8dc', draw: (w, h) => [part('#d8dde2', box(-w / 2, -h / 2, w, h, 16)), part('base', box(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 10)), part('light', ...[-0.22, 0.05, 0.28].map((y, i) => box(-w * (0.3 - i * 0.07), h * y, w * 0.26, 5, 3)))] },
	grill: { name: 'Grill', group: OUTSIDE, w: 70, h: 70, high: 30, color: '#3b3f49', round: true, keep: true, draw: (w, h) => [part('base', oval(0, 0, w / 2, h / 2)), part('#8a919e', oval(0, 0, w * 0.4, h * 0.4)), part('line', ...[-0.24, -0.12, 0, 0.12, 0.24].map((y) => line(-w * Math.sqrt(0.16 - y * y), h * y, w * Math.sqrt(0.16 - y * y), h * y)))] }
};
export const GROUPS = [LIVING, DINING, BEDROOM, KITCHEN, BATH, HOUSE, OUTSIDE];
