import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isCode, readLanguage, readTexts, type LanguageAnswer, type LanguageFile, type LanguageInfo } from '../src/lib/languages.ts';
import { HttpError, type Store } from './store.ts';

/** Mitgelieferte Sprachen, `dir` ändert sich im Betrieb nicht */
const built = new Map<string, Promise<LanguageFile[]>>();
const load = async (dir: string) => {
	const names = (await readdir(dir).catch(() => [] as string[])).filter((name) => name.endsWith('.json'));
	const files = await Promise.all(names.map((name) => readFile(join(dir, name), 'utf8').then((text) => readLanguage(JSON.parse(text)), () => undefined).catch(() => undefined)));
	return files.filter((f): f is LanguageFile => Boolean(f)).sort((a, b) => a.name.localeCompare(b.name));
};

/** Sprachen aus dem Programm und eigene Übersetzungen aus dem Haus */
export function languageBook(store: Store, dir = '') {
	const shipped = () => {
		const files = built.get(dir) ?? load(dir);
		if (dir) built.set(dir, files);
		return files;
	};
	return {
		async list(): Promise<LanguageInfo[]> {
			const [files, own] = [await shipped(), await store.languages()];
			const codes = [...new Set([...files, ...own].map((f) => f.code))];
			return codes.map((code) => {
				const [a, b] = [files.find((f) => f.code === code), own.find((f) => f.code === code)];
				return { code, name: b?.name ?? a!.name, own: Object.keys(b?.texts ?? {}).length, built: Boolean(a) };
			});
		},
		async get(code: string): Promise<LanguageAnswer> {
			const [file, own] = [(await shipped()).find((f) => f.code === code), isCode(code) ? await store.language(code) : undefined];
			if (!file && !own) throw new HttpError(404, 'Diese Sprache gibt es hier nicht');
			return { code, name: own?.name ?? file!.name, texts: file?.texts ?? {}, own: own?.texts ?? {} };
		},
		/** Nur die geänderten Texte. Ein leerer nimmt die eigene Fassung zurück. */
		async change(code: string, sent: { name?: unknown; texts?: unknown }) {
			if (!isCode(code)) throw new HttpError(400, 'Ungültiges Kürzel');
			await store.saveLanguage(code, typeof sent?.name === 'string' ? sent.name.trim().slice(0, 40) : '', readTexts(sent?.texts, true));
		},
		async remove(code: string) {
			if (!isCode(code)) throw new HttpError(400, 'Ungültiges Kürzel');
			await store.removeLanguage(code);
		}
	};
}
