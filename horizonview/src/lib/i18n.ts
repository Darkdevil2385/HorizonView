/**
 * Texte stehen auf Deutsch im Code: `t('Speichern')`. Andere Sprachen sind Wörterbücher
 * mit dem deutschen Text als Schlüssel, siehe languages.ts. Fehlt ein Eintrag, erscheint der deutsche Text.
 */
const dictionaries: Record<string, Record<string, string>> = {};
let language = 'de';

export function setLanguage(next: string, words?: Record<string, string>) {
	language = next;
	if (words) dictionaries[next] = words;
}

export const locale = () => ({ de: 'de-DE', en: 'en-GB' })[language] ?? language;

export function t(text: string, values?: Record<string, string | number>): string {
	let out = dictionaries[language]?.[text] ?? text;
	for (const [key, value] of Object.entries(values ?? {})) out = out.replace(`{${key}}`, () => String(value));
	return out;
}
