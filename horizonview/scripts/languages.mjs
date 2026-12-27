/**
 * Prüft die Sprachdateien in `languages`, auch von selbst bei jedem Vorschlag auf GitHub.
 * Checks the language files, also automatically for every pull request.
 * `node scripts/languages.mjs [ordner]`
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import en from '../src/lib/en.ts';
import { checkLanguage, isCode, readLanguage, writeLanguage, wrongMarks } from '../src/lib/languages.ts';

const KEYS = Object.keys(en);
const jsons = (dir) => (existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.json')) : []);
const read = (file) => (existsSync(file) ? readLanguage(JSON.parse(readFileSync(file, 'utf8'))) : undefined);

/** Bericht je Datei. `bad`: so nicht übernehmen. */
export function report(dir) {
	return jsons(dir).map((name) => {
		const code = name.slice(0, -5);
		const lines = [];
		let file;
		try {
			file = JSON.parse(readFileSync(join(dir, name), 'utf8'));
		} catch (error) {
			return { name, bad: true, text: `❌ ${name}: not valid JSON (${error.message})` };
		}
		if (!isCode(code) || file.code !== code) lines.push(`the file name must match "code", e.g. fr.json with "code": "fr"`);
		if (typeof file.name !== 'string' || !file.name.trim()) lines.push('"name" is missing');
		if (!file.texts || typeof file.texts !== 'object') return { name, bad: true, text: `❌ ${name}: "texts" is missing` };
		const { done, missing, wrong, unknown } = checkLanguage(file.texts, KEYS);
		for (const key of wrong.slice(0, 30)) {
			const { lost, extra } = wrongMarks(key, String(file.texts[key]));
			lines.push(`"${en[key].slice(0, 70)}": ${[lost.length && `missing ${lost.join(' ')}`, extra.length && `not expected ${extra.join(' ')}`].filter(Boolean).join(', ')}`);
		}
		if (wrong.length > 30) lines.push(`and ${wrong.length - 30} more`);
		const percent = Math.floor((done / KEYS.length) * 100);
		const text = `${lines.length ? '❌' : '✅'} ${name}: ${done} of ${KEYS.length} texts (${percent} %), ${missing.length} missing, ${wrong.length} with wrong placeholders, ${unknown.length} no longer used`;
		return { name, bad: lines.length > 0, text: [text, ...lines.map((l) => `   - ${l}`)].join('\n') };
	});
}

/** Drei Fassungen zusammenführen: was andere bei GitHub geändert haben, geht vor */
export function merged(base, mine, theirs) {
	if (!mine) return theirs;
	const texts = { ...mine.texts };
	for (const [key, text] of Object.entries(theirs.texts)) if (base ? base.texts[key] !== text : !texts[key]) texts[key] = text;
	return { code: mine.code, name: base && theirs.name !== base.name ? theirs.name : mine.name, texts };
}
/**
 * Bevor das Paket zum Hochladen neu entsteht: Übersetzungen holen, die dort inzwischen dazukamen.
 * `base`: Stand beim letzten Zusammenstellen
 */
export function adopt(root, out) {
	const [mine, theirs, base] = [join(root, 'languages'), join(out, 'horizonview/languages'), join(root, 'build/languages')];
	const news = [];
	for (const name of jsons(theirs)) {
		const old = existsSync(join(mine, name)) ? readFileSync(join(mine, name), 'utf8') : '';
		const next = merged(read(join(base, name)), read(join(mine, name)), read(join(theirs, name)));
		if (!next) continue;
		const text = writeLanguage(next, KEYS);
		if (text === old) continue;
		mkdirSync(mine, { recursive: true });
		writeFileSync(join(mine, name), text);
		news.push(name);
	}
	return news;
}
/** Diesen Stand hat das Paket jetzt */
export function remember(root) {
	const base = join(root, 'build/languages');
	mkdirSync(base, { recursive: true });
	for (const name of jsons(join(root, 'languages'))) copyFileSync(join(root, 'languages', name), join(base, name));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const all = report(process.argv[2] ?? join(import.meta.dirname, '../languages'));
	const text = all.map((r) => r.text).join('\n') || 'No further languages yet.';
	console.log(text);
	if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
	if (all.some((r) => r.bad)) process.exitCode = 1;
}
