import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Alle deutschen Texte der Oberfläche: `t('…')` im Code und die Beschriftungen der Karten */
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(svelte|ts)$/.test(f.name) ? [join(dir, f.name)] : []));
export function wordsIn(dir: string): Set<string> {
	const found = new Set<string>();
	for (const file of files(dir)) {
		if (/[\\/](en|legacy)\.ts$/.test(file)) continue;
		const code = readFileSync(file, 'utf8');
		for (const m of code.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) found.add(m[1].replace(/\\'/g, "'"));
		// t(bedingung ? 'a' : 'b')
		for (const m of code.matchAll(/\bt\([^'()]*\? '([^']*)' : '([^']*)'\)/g)) (found.add(m[1]), found.add(m[2]));
	}
	return found;
}
