import { appUrl } from '$lib/lovelace/runtime.svelte';
import { marksOf } from '../languages';
import { ha } from './ha.svelte';

/** Übersetzungen, die Home Assistant schon mitbringt */
export type Words = Record<string, string>;
export interface HomeLanguages {
	fragments: string[];
	translations: Record<string, { nativeName: string; hash: string }>;
}

/** Verzeichnis der Sprachdateien, steckt im App-Modul von Home Assistant */
export function languagesIn(code: string): HomeLanguages | undefined {
	const start = code.search(/\{"fragments":\[/);
	if (start < 0) return;
	let depth = 0;
	for (let i = start; i < code.length; i++) {
		if (code[i] === '{') depth++;
		else if (code[i] === '}' && !--depth) {
			try {
				const found = JSON.parse(code.slice(start, i + 1)) as HomeLanguages;
				return found.translations ? found : undefined;
			} catch {
				return;
			}
		}
	}
}
/** `pt-BR` zu `pt-BR`, `fr-CA` zu `fr` */
export const nearest = (code: string, among: string[]) => among.find((x) => x === code) ?? among.find((x) => x === code.split('-')[0]);

const flat = (value: unknown, at = '', to: Words = {}): Words => {
	if (typeof value === 'string') to[at] = value;
	else if (value && typeof value === 'object') for (const [key, x] of Object.entries(value)) flat(x, at ? `${at}.${key}` : key, to);
	return to;
};
const TAIL = /[\s….:!]+$/;
const plain = (text: string) => text.trim().replace(TAIL, '').replace(/\s+/g, ' ').toLowerCase();

/**
 * Sucht zu unseren Texten die fertige Übersetzung. Nur wenn Deutsch und Englisch beide gleich lauten,
 * ist dasselbe gemeint: „Art“ heißt mal „Mode“ und mal „Type“.
 */
export function matchWords(ours: Words, de: Words, en: Words, to: Words): Words {
	const pair = (a: string, b: string) => `${plain(a)}|${plain(b)}`;
	const found = new Map<string, Map<string, number>>();
	for (const [key, text] of Object.entries(to)) {
		if (!de[key] || !en[key] || !text.trim() || /[{}<>]/.test(text)) continue;
		const at = pair(de[key], en[key]);
		const list = found.get(at) ?? found.set(at, new Map()).get(at)!;
		const clean = text.trim().replace(TAIL, '');
		if (clean) list.set(clean, (list.get(clean) ?? 0) + 1);
	}
	const out: Words = {};
	for (const [german, english] of Object.entries(ours)) {
		const list = !marksOf(german).length && found.get(pair(german, english));
		if (!list) continue;
		// Am häufigsten zuerst. Englisch Gebliebenes nur, wenn es nichts anderes gibt.
		const [best] = [...list].sort((a, b) => Number(plain(a[0]) === plain(english)) - Number(plain(b[0]) === plain(english)) || b[1] - a[1]);
		const first = english.trim().charAt(0);
		const small = first !== first.toLocaleUpperCase() && !/^\p{Lu}{2}/u.test(best[0]);
		const text = (small ? best[0].charAt(0).toLocaleLowerCase() : best[0].charAt(0).toLocaleUpperCase()) + best[0].slice(1);
		out[german] = text + (TAIL.exec(english)?.[0] ?? '');
	}
	return out;
}

/** Texte für eine Sprache aus dem Home Assistant dieses Hauses. Er muss die Sprache kennen, sonst leer. */
export async function wordsFromHome(ours: Words, code: string): Promise<Words> {
	const app = await fetch(await appUrl());
	const list = app.ok ? languagesIn(await app.text()) : undefined;
	const lang = list && nearest(code, Object.keys(list.translations));
	if (!list || !lang) return {};
	const load = async (language: string): Promise<Words> => {
		const { hash } = list.translations[language];
		const files = ['', ...list.fragments.map((f) => `${f}/`)].map(async (f) => {
			const res = await fetch(`/static/translations/${f}${language}-${hash}.json`).catch(() => undefined);
			return res?.ok ? flat(await res.json().catch(() => ({}))) : {};
		});
		// Zustände von Geräten kommen über die Verbindung
		const states = ha.demo ? [] : ['entity_component', 'entity'].map((category) => resources(language, category).catch(() => ({})));
		return Object.assign({}, ...(await Promise.all([...files, ...states])));
	};
	const [de, en, to] = await Promise.all([load('de'), load('en'), load(lang)]);
	return matchWords(ours, de, en, to);
}

export const resources = async (language: string, category: string): Promise<Words> => (await ha.send<{ resources?: Words }>({ type: 'frontend/get_translations', language, category })).resources ?? {};
