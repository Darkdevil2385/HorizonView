/**
 * Weitere Sprachen: eine Datei je Sprache im Ordner `languages`, Schlüssel ist der deutsche Text aus dem Code.
 * Deutsch steht im Code, Englisch in `en.ts`. Fehlt ein Text, erscheint er auf Englisch.
 */
export interface LanguageFile {
	/** z. B. `fr` oder `pt-BR` */
	code: string;
	/** So, wie sich die Sprache selbst nennt */
	name: string;
	texts: Record<string, string>;
}
/** `own`: im Haus übersetzt, geht den mitgelieferten Texten vor */
export interface LanguageAnswer extends LanguageFile {
	own: Record<string, string>;
}
export interface LanguageInfo {
	code: string;
	name: string;
	/** Texte, die im Haus übersetzt wurden */
	own: number;
	/** Gehört zum Programm */
	built: boolean;
}

/** Deutsch und Englisch gehören fest zum Programm */
export const FIXED = ['de', 'en'];
export const isCode = (code: unknown): code is string => typeof code === 'string' && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(code) && !FIXED.includes(code);
const LONGEST = 3000;

/** `fr`, `FR`, `pt_br` → `fr`, `fr`, `pt-BR` */
export function codeOf(text: string): string {
	const [a = '', b] = text.trim().split(/[-_]/);
	return a.toLowerCase() + (b ? `-${b.toUpperCase()}` : '');
}
/** „Français“ zu `fr`. Kennt der Browser die Sprache nicht, bleibt das Kürzel. */
export function nameOfLanguage(code: string, inside = code): string {
	try {
		const name = new Intl.DisplayNames([inside], { type: 'language' }).of(code) ?? code;
		return name.charAt(0).toLocaleUpperCase(inside) + name.slice(1);
	} catch {
		return code;
	}
}

/** Platzhalter wie `{n}`. `{wert}` heißt außerhalb des Deutschen auch `{value}`. */
export const marksOf = (text: string) => (text.replaceAll('{value}', '{wert}').match(/\{\w+\}/g) ?? []).sort();
/** Was an den Platzhaltern nicht stimmt */
export function wrongMarks(source: string, text: string): { lost: string[]; extra: string[] } {
	const [want, have] = [marksOf(source), marksOf(text)];
	const without = (a: string[], b: string[]) => {
		const rest = [...b];
		return a.filter((x) => (rest.includes(x) ? (rest.splice(rest.indexOf(x), 1), false) : true));
	};
	return { lost: without(want, have), extra: without(have, want) };
}
/** Nur solche Texte kommen auf den Bildschirm */
export const isGood = (source: string, text: string | undefined): text is string => Boolean(text?.trim()) && marksOf(source).join() === marksOf(text!).join();

/** Nur Text zu Text, leere und viel zu lange fallen weg */
export function readTexts(value: unknown, empty = false): Record<string, string> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	const fine = Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string' && Boolean(empty || e[1].trim()) && e[0].length <= LONGEST && e[1].length <= LONGEST);
	return Object.fromEntries(fine.slice(0, 10_000));
}
export function readLanguage(value: unknown): LanguageFile | undefined {
	const { code, name, texts } = (value ?? {}) as Partial<LanguageFile>;
	if (!isCode(code) || !texts || typeof texts !== 'object') return;
	return { code, name: (typeof name === 'string' && name.trim().slice(0, 40)) || nameOfLanguage(code), texts: readTexts(texts) };
}

/** Datei zum Sichern und Einreichen: immer gleich geordnet, damit man Änderungen gut sieht */
export function writeLanguage(file: LanguageFile, order: string[]): string {
	const texts = Object.fromEntries(order.flatMap((key) => (file.texts[key]?.trim() ? [[key, file.texts[key]]] : [])));
	return `${JSON.stringify({ code: file.code, name: file.name, texts }, null, '\t')}\n`;
}

/** Wie weit eine Sprache ist */
export function checkLanguage(texts: Record<string, string>, sources: string[]) {
	const wrong = sources.filter((key) => texts[key]?.trim() && !isGood(key, texts[key]));
	const missing = sources.filter((key) => !texts[key]?.trim());
	const known = new Set(sources);
	return { done: sources.length - wrong.length - missing.length, missing, wrong, unknown: Object.keys(texts).filter((key) => !known.has(key)) };
}
