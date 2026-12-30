/** Stellt `horizonview-release` zusammen: Add-on, Quellen und Formulare für GitHub, ohne alles, was nicht weitergegeben werden darf. */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { broken, guide } from './guide-text.mjs';
import { remember, report } from './languages.mjs';
import { ownLicense } from './licenses.mjs';

const PARTS = ['addon-horizonview', 'horizonview', 'horizonview-kiosk', '.github', 'repository.yaml', 'LICENSE', 'README.md', 'README.de.md', 'docs', '.gitignore', '.gitattributes'];
const SKIP = new Set(['node_modules', 'build', 'data', 'private', '.git']);
const TEXT = /\.(ts|js|mjs|svelte|json|yaml|yml|md|txt|sh|css|html|svg|webmanifest|d\.ts)$|(^|[\\/])(LICENSE|Dockerfile|\.\w+)$/;

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === '.git' ? [] : e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

/** Was in keinem Fall hinausdarf. `bytes`: Inhalt privater Bilder, egal unter welchem Namen. `words`: private Namen, stehen selbst nur im Ordner `private`. */
export function leaks(dir, { keys = [], words = [], pictures = [], bytes = [] }) {
	const found = [];
	const names = words.map((w) => [w, new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu')]);
	for (const file of files(dir)) {
		const at = relative(dir, file).replaceAll('\\', '/');
		if (/(^|\/)(keys|secrets)\.json$|(^|\/)\.env/.test(at)) found.push(`${at}: Schlüsseldatei`);
		if (pictures.includes(basename(file))) found.push(`${at}: privates Bild`);
		const data = readFileSync(file);
		if (bytes.some((b) => data.equals(b))) found.push(`${at}: privates Bild`);
		if (keys.some((k) => data.includes(k))) found.push(`${at}: Schlüssel`);
		if (!TEXT.test(at) || at.endsWith('/mdi.json')) continue;
		const text = data.toString('utf8');
		for (const [word, match] of names) if (match.test(text)) found.push(`${at}: „${word}“`);
	}
	return found;
}

const issue = (name, about, title, label, fields) => `name: ${name}\ndescription: ${about}\ntitle: "${title}"\nlabels: ["${label}"]\nbody:\n${fields.map(([type, id, text, hint, need]) => `  - type: ${type}\n    id: ${id}\n    attributes:\n      label: "${text}"\n      description: "${hint}"\n    validations:\n      required: ${need}\n`).join('')}`;

export async function release({ root, own, addon, version, pack }) {
	const out = join(root, '../horizonview-release');
	const { author, repository } = JSON.parse(readFileSync(join(root, 'projekt.json'), 'utf8'));
	mkdirSync(out, { recursive: true });
	// Nur was hier entsteht, wird ersetzt. Ein `.git` und Eigenes bleiben liegen.
	for (const part of PARTS) rmSync(join(out, part), { recursive: true, force: true });
	const wrong = report(join(root, 'languages')).filter((r) => r.bad);
	if (wrong.length) throw new Error(`Sprachdateien stimmen nicht:\n${wrong.map((r) => r.text).join('\n')}`);

	const clean = (from) => ({ recursive: true, filter: (path) => path === from || (!SKIP.has(basename(path)) && !/^\.env/.test(basename(path))) });
	const all = clean(root).filter;
	// Der Leitfaden liegt fertig unter `docs`, seine Bilder nicht doppelt mitgeben
	cpSync(root, join(out, 'horizonview'), { recursive: true, filter: (path) => path !== join(root, 'guide/images') && all(path) });
	const kiosk = join(root, '../horizonview-kiosk');
	cpSync(kiosk, join(out, 'horizonview-kiosk'), clean(kiosk));
	const target = join(out, 'addon-horizonview');
	cpSync(addon, target, { recursive: true, filter: (path) => relative(addon, path).split(/[\\/]/)[0] !== 'app' });
	pack(target, false);
	if (repository) {
		const config = join(target, 'config.yaml');
		writeFileSync(config, readFileSync(config, 'utf8').replace(/^(slug: .*)$/m, `$1\nurl: ${repository}`));
	}

	const license = ownLicense(author);
	for (const at of ['LICENSE', 'addon-horizonview/LICENSE', 'horizonview/LICENSE', 'horizonview-kiosk/LICENSE']) writeFileSync(join(out, at), license);
	writeFileSync(join(out, 'repository.yaml'), `name: HorizonView\n${repository ? `url: ${repository}\n` : ''}maintainer: ${author}\n`);
	writeFileSync(join(out, '.gitignore'), 'node_modules/\nhorizonview/build/\nhorizonview/data/\nhorizonview/private/\n.env*\n');
	// Skripte brauchen auf Linux einfache Zeilenenden
	writeFileSync(join(out, '.gitattributes'), '* text=auto eol=lf\n*.png binary\n*.webp binary\n*.woff2 binary\n*.tgz binary\n');
	const home = repository || 'https://github.com/NAME/horizonview';
	for (const [from, to] of [['release-readme.md', 'README.md'], ['release-readme.de.md', 'README.de.md']]) writeFileSync(join(out, to), readFileSync(join(import.meta.dirname, from), 'utf8').replaceAll('{{home}}', home));
	await guide(root, join(out, 'docs'), home);
	const lost = broken(out, ['README.md', 'README.de.md', ...['de', 'en'].flatMap((lang) => readdirSync(join(out, 'docs', lang)).map((name) => `docs/${lang}/${name}`))]);
	if (lost.length) throw new Error(`Im Leitfaden gehen Verweise ins Leere:\n${lost.join('\n')}`);
	const forms = join(out, '.github/ISSUE_TEMPLATE');
	mkdirSync(forms, { recursive: true });
	writeFileSync(join(forms, 'geraet.yml'), issue('Gerät melden / Report a device', 'Ein Gerät wird nicht richtig erkannt', 'Gerät: ', 'gerät', [
		['input', 'geraet', 'Marke und Modell / Brand and model', 'So genau wie möglich', true],
		['textarea', 'datei', 'Datei aus „Gerät melden“ / File from “Report a device”', 'Hier hineinziehen oder den Text einfügen. Schau sie vorher kurz durch, sie ist hier für alle sichtbar. / Drop it here or paste the text. It will be public.', true],
		['textarea', 'fehlt', 'Was fehlt oder ist falsch? / What is missing or wrong?', 'Bitte keine Namen oder Adressen', false]
	]));
	writeFileSync(join(forms, 'fehler.yml'), issue('Fehler melden / Report a bug', 'Etwas funktioniert nicht', 'Fehler: ', 'fehler', [
		['input', 'version', 'Version', 'Steht in den Einstellungen ganz unten', true],
		['textarea', 'was', 'Was passiert, und was hättest du erwartet? / What happens, what did you expect?', 'Am besten Schritt für Schritt', true],
		['input', 'geraet', 'Gerät und Browser / Device and browser', 'z. B. Android-Tablet, Chrome', false],
		['textarea', 'technik', 'Fehlermeldung / Error message', 'Füllt das Fehlerfenster von HorizonView von selbst aus. / Filled in by the error window of HorizonView.', false]
	]));

	writeFileSync(join(forms, 'sprache.yml'), issue('Übersetzung einreichen / Submit a translation', 'Eine weitere Sprache oder bessere Texte', 'Sprache: ', 'sprache', [
		['textarea', 'datei', 'Sprachdatei / Language file', 'Hier hineinziehen, z. B. fr.json / Drop it here, e.g. fr.json', true],
		['input', 'stand', 'Übersetzte Texte / Translated texts', 'Füllt HorizonView von selbst aus. / Filled in by HorizonView.', false],
		['input', 'version', 'Version', 'Steht in den Einstellungen ganz unten', false],
		['textarea', 'hinweis', 'Hinweise / Notes', 'z. B. wo du unsicher bist / e.g. where you are unsure', false]
	]));
	// Prüft vorgeschlagene Sprachdateien. Nur lesen, sonst nichts.
	const flows = join(out, '.github/workflows');
	mkdirSync(flows, { recursive: true });
	writeFileSync(join(flows, 'languages.yml'), `name: Languages
on:
  pull_request:
    paths: ['horizonview/languages/**']
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
        with:
          persist-credentials: false
      - uses: actions/setup-node@v5
        with:
          node-version: 24
      - run: node horizonview/scripts/languages.mjs
`);

	const read = (file, as) => (existsSync(join(own, file)) ? as(readFileSync(join(own, file), 'utf8')) : []);
	const found = leaks(out, {
		keys: read('keys.json', (t) => Object.values(JSON.parse(t)).map(String)),
		words: read('woerter.txt', (t) => t.split(/\r?\n/).map((w) => w.trim()).filter(Boolean)),
		pictures: existsSync(join(own, 'media')) ? readdirSync(join(own, 'media')).filter((name) => !existsSync(join(root, 'media', name))) : [],
		bytes: existsSync(join(own, 'cat')) ? files(join(own, 'cat')).filter((f) => f.endsWith('.webp')).map((f) => readFileSync(f)) : []
	});
	// Ein halbes Paket soll niemand versehentlich hochladen
	if (found.length) for (const part of PARTS) rmSync(join(out, part), { recursive: true, force: true });
	if (found.length) throw new Error(`Nicht weitergeben, darin steckt noch Privates:\n${found.slice(0, 40).join('\n')}`);
	remember(root);
	const size = files(out).reduce((n, f) => n + statSync(f).size, 0);
	return `horizonview-release ${version} fertig, ${Math.round(size / 1e6)} MB, nichts Privates gefunden${repository ? '' : ', noch ohne Adresse (projekt.json)'}`;
}
