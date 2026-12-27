/** Lizenztexte aller Teile, die im fertigen Paket stecken. MIT und Apache verlangen den vollen Text. */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const MIT = (holder) => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
export const ownLicense = (author, year = 2026) => MIT(`${year} ${author}`);

/** `build`: Ordner mit den Listen, die Vite beim Bauen schreibt */
export function licenses(root, build) {
	const found = new Map();
	for (const file of ['web/packages.json', 'packages.json']) {
		const path = join(build, file);
		if (!existsSync(path)) throw new Error(`${file} fehlt, die Lizenzen wären unvollständig`);
		for (const p of JSON.parse(readFileSync(path, 'utf8'))) found.set(p.name, { name: `${p.name} ${p.version}`, kind: p.identifier, text: p.text });
	}
	const text = (file) => readFileSync(join(root, 'node_modules', file), 'utf8');
	const add = (key, name, kind, body) => found.set(key, { name, kind, text: body });
	add('@fontsource-variable/manrope', 'Manrope (Schrift)', 'OFL-1.1', text('@fontsource-variable/manrope/LICENSE'));
	add('@iconify-json/mdi', 'Material Design Icons (Pictogrammers)', 'Apache-2.0', text('hls.js/LICENSE').replace(/^[\s\S]*?(?=\s*Apache License\s+Version 2\.0)/, ''));
	add('meteocons', 'Meteocons, https://github.com/basmilius/weather-icons', 'MIT', MIT('2020-2024 Bas Milius'));
	add('dynamic-weather-card', 'Dynamic Weather Card, https://github.com/teuchezh/dynamic-weather-card (Himmel der Wetter-Karte)', 'MIT', MIT('2026 Teuchezh Nurbiy'));
	const list = [...found].sort(([a], [b]) => a.localeCompare(b)).map(([, p]) => p);
	const missing = list.filter((p) => !p.text?.trim());
	if (missing.length) console.warn(`Hinweis: ohne Lizenztext: ${missing.map((p) => p.name).join(', ')}`);
	return { count: list.length, text: list.map((p) => `${'='.repeat(78)}\n${p.name}${p.kind ? ` (${p.kind})` : ''}\n${'='.repeat(78)}\n\n${(p.text ?? '').trim()}\n`).join('\n') };
}
/** Die Listen selbst gehören nicht ins Paket */
export const dropLists = (web) => rmSync(join(web, 'packages.json'), { force: true });
