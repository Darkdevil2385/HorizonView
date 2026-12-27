/** Zeichnet die freien Hintergrundbilder für den Mediaplayer nach `media/`. Alles selbst gerechnet, keine fremden Vorlagen. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const [W, H] = [1600, 900];
/** Immer dieselben „zufälligen“ Zahlen, damit die Bilder gleich bleiben */
function dice(seed) {
	let s = seed;
	const next = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
	return (from = 0, to = 1) => from + next() * (to - from);
}
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const fade = (id, stops, more = 'x2="0" y2="1"') => `<linearGradient id="${id}" ${more}>${stops.map(([at, color, o = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${o}"/>`).join('')}</linearGradient>`;
const glow = (id, color, o = 1) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const soft = (id, by) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${by}"/></filter>`;
const sky = (id) => `<rect width="${W}" height="${H}" fill="url(#${id})"/>`;
const stars = (r, n, low = H) => many(n, () => `<circle cx="${r(0, W).toFixed()}" cy="${r(0, low).toFixed()}" r="${r(0.5, 1.9).toFixed(2)}" fill="#fff" opacity="${r(0.2, 0.9).toFixed(2)}"/>`);
/** Bergkette: Zacken, die sich immer weiter halbieren */
function ridge(r, y, rough) {
	let line = [[0, y + r(-rough, rough)], [W, y + r(-rough, rough)]];
	for (let by = rough; by > 2; by *= 0.55) line = line.flatMap((p, i) => (i ? [[(line[i - 1][0] + p[0]) / 2, (line[i - 1][1] + p[1]) / 2 + r(-by, by)], p] : [p]));
	return `M0 ${H}L${line.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}L${W} ${H}Z`;
}

const pictures = {
	/** Saal mit Lichtkegel */
	background: () => {
		const r = dice(7);
		const seats = (y, w, fill) => many(Math.ceil(W / w) + 1, (i) => `<rect x="${i * w - w / 2 + (y % 2) * (w / 2)}" y="${y}" width="${w * 0.86}" height="${w * 1.2}" rx="${w * 0.24}" fill="${fill}"/>`);
		return `<defs>${fade('a', [[0, '#090b18'], [0.6, '#141a33'], [1, '#05060c']])}${fade('b', [[0, '#cfe4ff', 0.75], [1, '#6e9dff', 0]], 'x1="1" y1="0" x2="0" y2="0.55"')}${glow('g', '#ffe9c4', 0.95)}${glow('s', '#5f86ff', 0.55)}${soft('w', 14)}${soft('w2', 3)}</defs>${sky('a')}
			<ellipse cx="420" cy="360" rx="760" ry="420" fill="url(#s)"/><path d="M1420 96L60 40V640Z" fill="url(#b)" filter="url(#w)"/><path d="M1420 96L60 190V500Z" fill="url(#b)" opacity="0.6" filter="url(#w)"/>
			${many(150, () => { const x = r(120, 1380); const half = ((1420 - x) / 1360) * 250; return `<circle cx="${x.toFixed()}" cy="${(96 + ((1420 - x) / 1360) * 240 + r(-half, half)).toFixed()}" r="${r(0.8, 3).toFixed(1)}" fill="#fff" opacity="${r(0.15, 0.7).toFixed(2)}"/>`; })}
			<circle cx="1420" cy="96" r="150" fill="url(#g)"/><circle cx="1420" cy="96" r="15" fill="#fff"/>
			${seats(640, 116, '#1b1030')}${seats(705, 134, '#140b25')}${seats(785, 156, '#0c0718')}`;
	},
	berge: () => {
		const r = dice(21);
		return `<defs>${fade('a', [[0, '#1c1f4a'], [0.42, '#7d3f7c'], [0.62, '#f0835f'], [0.75, '#ffd08a']])}${glow('g', '#fff0c0', 0.9)}${soft('w', 26)}</defs>${sky('a')}${stars(r, 120, 300)}<circle cx="1040" cy="560" r="330" fill="url(#g)"/><circle cx="1040" cy="560" r="62" fill="#fff4d6"/>
			${[[560, 120, '#b3627a'], [625, 95, '#83476f'], [690, 80, '#54315c'], [765, 60, '#2d1e40'], [835, 40, '#140f23']].map(([y, rough, c], i) => `<path d="${ridge(r, y, rough)}" fill="${c}"/>${i < 4 ? `<ellipse cx="${r(300, 1300).toFixed()}" cy="${y + 95}" rx="900" ry="34" fill="#ffd9b0" opacity="0.13" filter="url(#w)"/>` : ''}`).join('')}`;
	},
	planet: () => {
		const r = dice(33);
		return `<defs>${fade('a', [[0, '#04050f'], [1, '#0c1433']])}${glow('n1', '#7a3cff', 0.42)}${glow('n2', '#00b6c8', 0.34)}${glow('h', '#7fd3ff', 0.5)}<radialGradient id="p" cx="0.28" cy="0.24" r="0.95"><stop offset="0" stop-color="#ffd9a6"/><stop offset="0.4" stop-color="#d2756b"/><stop offset="0.8" stop-color="#3a1c4a"/><stop offset="1" stop-color="#0b0816"/></radialGradient><clipPath id="c"><circle cx="1120" cy="430" r="250"/></clipPath>${soft('w', 9)}</defs>${sky('a')}<ellipse cx="350" cy="250" rx="800" ry="420" fill="url(#n1)"/><ellipse cx="520" cy="720" rx="760" ry="340" fill="url(#n2)"/>${stars(r, 520)}
			<circle cx="1120" cy="430" r="330" fill="url(#h)"/><g transform="rotate(-17 1120 430)"><path d="M690 430A430 78 0 0 1 1550 430" fill="none" stroke="#e8c7a4" stroke-width="26" opacity="0.5"/></g><circle cx="1120" cy="430" r="250" fill="url(#p)"/>
			<g clip-path="url(#c)" transform="rotate(-17 1120 430)" filter="url(#w)">${many(9, (i) => `<rect x="800" y="${200 + i * 54}" width="640" height="${r(8, 26).toFixed()}" fill="${i % 2 ? '#fff0d8' : '#3d1530'}" opacity="0.16"/>`)}</g>
			<g transform="rotate(-17 1120 430)"><path d="M690 430A430 78 0 0 0 1550 430" fill="none" stroke="#f4d9b8" stroke-width="26" opacity="0.72"/><path d="M650 430A470 92 0 0 0 1590 430" fill="none" stroke="#c79a86" stroke-width="7" opacity="0.6"/></g><circle cx="330" cy="210" r="34" fill="#b9c4da"/><circle cx="342" cy="204" r="34" fill="#080b1c" opacity="0.62"/>`;
	},
	polarlicht: () => {
		const r = dice(52);
		const band = (y, color, o) => { const p = Array.from({ length: 9 }, (_, i) => [i * 200, y + r(-70, 70)]); return `<path d="M${p.map((q) => q.join(' ')).join('L')}L${[...p].reverse().map(([x, v]) => `${x} ${v - r(190, 330)}`).join('L')}Z" fill="${color}" opacity="${o}" filter="url(#w)"/>`; };
		const hills = ridge(r, 590, 70);
		return `<defs>${fade('a', [[0, '#040a1e'], [0.66, '#0c2b45'], [1, '#06101d']])}${soft('w', 42)}${soft('s', 5)}${fade('l', [[0, '#0f3c50'], [1, '#040a14']])}</defs>${sky('a')}${stars(r, 300, 520)}${band(430, '#2bf0a0', 0.5)}${band(330, '#25c8c0', 0.38)}${band(250, '#8a5cff', 0.34)}
			<path d="${hills}" fill="#071521"/><rect y="650" width="${W}" height="250" fill="url(#l)"/><g opacity="0.45" filter="url(#w)"><ellipse cx="560" cy="720" rx="520" ry="50" fill="#2bf0a0"/><ellipse cx="1180" cy="750" rx="360" ry="40" fill="#8a5cff"/></g>${many(70, () => { const x = r(0, W); const y = r(660, 890); return `<rect x="${x.toFixed()}" y="${y.toFixed()}" width="${r(40, 220).toFixed()}" height="1.4" fill="#bff" opacity="${r(0.04, 0.2).toFixed(2)}"/>`; })}`;
	},
	stadt: () => {
		const r = dice(77);
		const row = (base, low, high, fill, light) => { let x = -20; let out = ''; while (x < W) { const [w, h] = [r(60, 135), r(low, high)]; out += `<rect x="${x.toFixed()}" y="${(base - h).toFixed()}" width="${w.toFixed()}" height="${(h + 300).toFixed()}" fill="${fill}"/>`; if (light) for (let wx = x + 9; wx < x + w - 14; wx += 17) for (let wy = base - h + 14; wy < H - 70; wy += 24) if (r() < 0.36) out += `<rect x="${wx.toFixed()}" y="${wy.toFixed()}" width="8" height="12" fill="${r() < 0.75 ? '#ffd38a' : '#8fd8ff'}" opacity="${r(0.35, 0.95).toFixed(2)}"/>`; x += w + r(2, 16); } return out; };
		return `<defs>${fade('a', [[0, '#0a0d28'], [0.55, '#3b2168'], [0.85, '#c2477f']])}${glow('m', '#ffd9ec', 0.6)}${fade('f', [[0, '#ff5fa2', 0], [1, '#ff5fa2', 0.35]])}</defs>${sky('a')}${stars(r, 150, 380)}<circle cx="430" cy="250" r="270" fill="url(#m)"/><circle cx="430" cy="250" r="78" fill="#ffeef6"/>${row(640, 60, 300, '#43246d')}${row(720, 60, 330, '#251642')}<rect y="420" width="${W}" height="480" fill="url(#f)"/>${row(860, 90, 360, '#0c0a1c', true)}`;
	},
	lichter: () => {
		const r = dice(95);
		const colors = ['#ff9d5c', '#ff5f8f', '#7c7bff', '#35d0ba', '#ffd166'];
		return `<defs>${fade('a', [[0, '#150a26'], [1, '#0a1c33']], 'x2="1" y2="1"')}${soft('w', 16)}${soft('s', 4)}</defs>${sky('a')}${many(26, () => `<circle cx="${r(0, W).toFixed()}" cy="${r(0, H).toFixed()}" r="${r(70, 170).toFixed()}" fill="${colors[Math.floor(r(0, 5))]}" opacity="${r(0.08, 0.24).toFixed(2)}" filter="url(#w)"/>`)}${many(44, () => { const c = colors[Math.floor(r(0, 5))]; const [x, y, d] = [r(0, W), r(0, H), r(16, 60)]; return `<g filter="url(#s)" opacity="${r(0.2, 0.6).toFixed(2)}"><circle cx="${x.toFixed()}" cy="${y.toFixed()}" r="${d.toFixed()}" fill="${c}" opacity="0.55"/><circle cx="${x.toFixed()}" cy="${y.toFixed()}" r="${d.toFixed()}" fill="none" stroke="${c}" stroke-width="3"/></g>`; })}`;
	}
};

const out = join(import.meta.dirname, '../media');
mkdirSync(out, { recursive: true });
for (const [name, draw] of Object.entries(pictures)) {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${draw()}</svg>`;
	writeFileSync(join(out, `${name}.png`), new Resvg(svg, { fitTo: { mode: 'width', value: 1280 } }).render().asPng());
}
console.log(`${Object.keys(pictures).length} Bilder gezeichnet`);
