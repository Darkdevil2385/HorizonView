/**
 * Farbwelten: je eine Fassung für dunkel und hell. Alles Weitere leitet `app.css` unter `.world` davon ab.
 * Karten, Schrift und Menü richten sich danach, eigene Farben gehen vor.
 */
export interface Tones {
	/** Grundfarbe, auch für Fenster und Listen */
	bg: string;
	/** Farbschein oben links, rechts und unten */
	left: string;
	right: string;
	bottom: string;
	accent: string;
}
export interface World {
	id: string;
	name: string;
	dark: Tones;
	light: Tones;
	/** Farben der Lichtpunkte */
	dots: string[];
}
const tones = (list: string): Tones => {
	const [bg, left, right, bottom, accent] = list.split(' ').map((c) => `#${c}`);
	return { bg, left, right, bottom, accent };
};
const world = (id: string, name: string, dark: string, light: string, dots: string): World => ({ id, name, dark: tones(dark), light: tones(light), dots: dots.split(' ').map((c) => `#${c}`) });
export const WORLDS: World[] = [
	world('aurora', 'Aurora', '101629 365677 553143 39282c 7debd6', 'e8ecf7 b7d9fa f8d7e3 fde6d4 006e6a', '5affea 84caff cf95ff'),
	world('ozean', 'Ozean', '051327 144568 122954 063e4a 55dcff', 'e4f3fc a0dafb c2d8ff b2f5ef 005eab', '44f5ec 64d0ff 467bff'),
	world('wald', 'Wald', '081d1c 285949 17382c 363e23 a1edab', 'e6f1e7 b1dfc7 e1ecc0 c2e4da 146442', 'c8f878 76f3ad 36bfaf'),
	world('lavendel', 'Lavendel', '19142e 443478 50254f 291d49 d4b1ff', 'f1ecff d5c2ff f6cee7 c7dafe 6936ac', '78cafa c297ff f093ed'),
	world('abendrot', 'Abendrot', '28131d 823d40 4b2438 562b16 ffba87', 'fcf0e5 ffd4b0 f8c9cd fbe5b9 9c3d12', 'ffe38b ff985e ff6393'),
	world('graphit', 'Graphit', '101216 303640 1b2028 25282d d8e1ed', 'eef0f3 cdd3db f6f7fa dce1e6 344258', 'ffffff cbd6ed 92a4bc')
];
export const worldOf = (id: unknown): World | undefined => WORLDS.find((w) => w.id === id);

const part = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Fester Farbwert statt `color-mix()`: Diagramme aus Home Assistant zeichnen auf ein Canvas */
export const mix = (a: string, b: string, share: number) => `#${part(a).map((v, i) => Math.round(v + (part(b)[i] - v) * share).toString(16).padStart(2, '0')).join('')}`;

export function worldVars(w: World | undefined, light: boolean): Record<string, string> {
	if (!w) return {};
	const c = light ? w.light : w.dark;
	return { '--w-bg': c.bg, '--w-left': c.left, '--w-right': c.right, '--w-bottom': c.bottom, '--w-accent': c.accent, '--w-rail': mix(c.bg, '#ffffff', light ? 0.3 : 0.09), '--bright': w.dark.accent, '--lit-accent': w.light.accent };
}

/** Kleines Landschaftsbild für die Auswahl: Himmel, Mond oder Sonne, vier Bergketten */
export function landscape(w: World, light: boolean) {
	const at0 = WORLDS.findIndex((x) => x.id === w.id);
	let seed = 105 + (at0 < 0 ? [...w.id].reduce((n, c) => n + c.charCodeAt(0), 6) : at0) * 17;
	const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const at = (n: number) => Math.round(n * 10) / 10;
	const stars = light ? [] : Array.from({ length: 34 }, () => ({ x: at(200 * r()), y: at(58 * r()), r: at(r() * 0.8 + 0.3), o: at(r()) }));
	const hills = [0, 1, 2, 3].map((k) => {
		let path = 'M0 106';
		for (let x = 0; x <= 200; x += 5) path += `L${x} ${at(53 + 13 * k + 11 * Math.sin(x / 22 + seed / 1e9 + 2 * k) + 7 * Math.cos(x / 14 + k) + r() * 2)}`;
		return { path: `${path}V106H0Z`, o: 0.25 + k * 0.21 };
	});
	return { sky: light ? `linear-gradient(168deg, ${w.dots[2]}, ${w.light.bottom})` : `linear-gradient(168deg, ${w.dark.right}, ${w.dots[1]})`, hill: light ? w.light.accent : w.dark.bg, orb: light ? '#fff5cd' : '#edfbff', stars, hills };
}
