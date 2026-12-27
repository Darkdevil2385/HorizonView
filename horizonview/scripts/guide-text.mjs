/** Leitfaden für GitHub: füllt die Seiten aus `guide` und prüft, dass jeder Verweis und jedes Bild da ist. */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

/** Alle Karten eines Bereichs mit ihrer Beschreibung, immer passend zum Programm */
async function cards(root) {
	const { default: english } = await import('../src/lib/en.ts');
	const at = join(root, 'src/cards');
	const read = (text, key) => new RegExp(`\\n\\t${key}: '((?:[^'\\\\]|\\\\.)*)'`).exec(text)?.[1].replaceAll("\\'", "'") ?? '';
	const all = readdirSync(at, { withFileTypes: true })
		.filter((d) => d.isDirectory() && d.name !== 'legacy' && existsSync(join(at, d.name, 'index.ts')))
		.map((d) => readFileSync(join(at, d.name, 'index.ts'), 'utf8'))
		.map((text) => ({ name: read(text, 'name'), help: read(text, 'help'), group: read(text, 'group'), type: read(text, 'type') }));
	return (group, lang) => {
		const say = (text) => (lang === 'en' ? (english[text] ?? text) : text);
		// Kurznamen für eigenes CSS
		if (group === '*') return [lang === 'en' ? '| Card | `data-card` |' : '| Karte | `data-card` |', '|---|---|', ...all.filter((c) => c.type).map((c) => [say(c.name), c.type]).sort((a, b) => a[0].localeCompare(b[0], lang)).map(([name, type]) => `| ${name} | \`${type}\` |`)].join('\n');
		const list = all.filter((c) => c.group === group).map((c) => [say(c.name), say(c.help)]);
		if (!list.length) throw new Error(`Leitfaden: Bereich „${group}“ hat keine Karten`);
		return [lang === 'en' ? '| Card | Shows |' : '| Karte | Zeigt |', '|---|---|', ...list.sort((a, b) => a[0].localeCompare(b[0], lang)).map(([name, help]) => `| **${name}** | ${help} |`)].join('\n');
	};
}

/** Schreibt den Leitfaden nach `out` */
export async function guide(root, out, home) {
	const table = await cards(root);
	for (const lang of ['de', 'en']) {
		mkdirSync(join(out, lang), { recursive: true });
		for (const name of readdirSync(join(root, 'guide', lang)).filter((n) => n.endsWith('.md'))) {
			const text = readFileSync(join(root, 'guide', lang, name), 'utf8');
			writeFileSync(join(out, lang, name), text.replaceAll('{{home}}', home).replace(/\{\{cards:(.+?)\}\}/g, (_, group) => table(group, lang)));
		}
	}
	cpSync(join(root, 'guide/images'), join(out, 'images'), { recursive: true });
}

/** So macht GitHub aus einer Überschrift eine Sprungmarke */
const anchor = (title) => title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
/** Verweise, die ins Leere gehen. `pages`: Seiten ab `dir` */
export function broken(dir, pages) {
	const found = [];
	for (const page of pages) {
		const text = readFileSync(join(dir, page), 'utf8').replace(/```[\s\S]*?```/g, '');
		if (text.includes('{{')) found.push(`${page}: Platzhalter`);
		for (const [, a, b] of text.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
			const link = a ?? b;
			if (/^https?:/.test(link)) continue;
			const [file, mark] = decodeURI(link).split('#');
			const target = file ? normalize(join(dir, dirname(page), file)) : join(dir, page);
			if (!existsSync(target)) found.push(`${page}: ${link}`);
			else if (mark && ![...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)].some((h) => anchor(h[1]) === mark)) found.push(`${page}: ${link}`);
		}
	}
	return found;
}
