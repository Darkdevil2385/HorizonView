import type { CardDef, Field } from '$cards/types';
import { load } from 'js-yaml';
import { t } from '$lib/i18n';
import { newId } from '$lib/layout/tree';
import { isEntity } from '$lib/missing';
import type { Card, Column, Dashboard, Row, View } from '$lib/types';

/** Prüft ein Dashboard als YAML: sagt, in welcher Zeile etwas nicht stimmt, und schlägt eine Korrektur vor */

/** Ab Zeile `at` (von 0) fallen `drop` Zeilen weg, `put` kommt dafür hin */
export interface Edit {
	at: number;
	drop: number;
	put: string[];
}
export interface Problem {
	/** `error`: so lässt es sich nicht übernehmen */
	level: 'error' | 'warn';
	/** von 0 */
	line: number;
	text: string;
	fix?: Edit;
	/** Nur geraten, zum Beispiel ein ähnlicher Name. „Alle korrigieren“ lässt es aus. */
	guess?: boolean;
}
export interface Known {
	def: (type: string) => Pick<CardDef, 'fields'> | undefined;
	types: string[];
	/** Geräte in Home Assistant, leer: nicht prüfen */
	entities?: string[];
}

export const applyEdit = (text: string, e: Edit) => text.split('\n').toSpliced(e.at, e.drop, ...e.put).join('\n');

/** Wie viele Buchstaben sich unterscheiden, höchstens `most`. Vertauschte Nachbarn zählen einmal. */
export function distance(a: string, b: string, most = 3): number {
	if (Math.abs(a.length - b.length) > most) return most + 1;
	let before: number[] = [];
	let last = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(last[j] + 1, next[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
		}
		if (Math.min(...next) > most) return most + 1;
		before = last;
		last = next;
	}
	return last[b.length];
}
function nearest(word: string, words: Iterable<string>, most = word.length > 5 ? 2 : 1): string | undefined {
	let best: string | undefined;
	let score = most + 1;
	for (const w of words) {
		const d = distance(word.toLowerCase(), w.toLowerCase(), most);
		if (d < score) [best, score] = [w, d];
	}
	return best;
}

type Path = (string | number)[];
const KEY = /^(?:"([^"]*)"|'([^']*)'|([^\s#"'[{][^:]*?))\s*:(?=\s|$)/;
/** In welcher Zeile steht was? Der YAML-Leser sagt das nicht. Schlüssel ist der Weg dorthin, mit `/` getrennt. */
export function linesOf(lines: string[]): Map<string, number> {
	const out = new Map<string, number>();
	const stack: { list: boolean; indent: number; path: string; at: string | number }[] = [];
	const here = () => (stack.length ? `${stack.at(-1)!.path}/${stack.at(-1)!.at}` : '');
	/** Mehrzeiliger Text: alles, was weiter eingerückt ist, gehört dazu */
	let block = -1;
	lines.forEach((line, n) => {
		let rest = line.trimStart();
		let indent = line.length - rest.length;
		if (block >= 0 && (!rest || indent > block)) return;
		block = -1;
		if (!rest || rest.startsWith('#')) return;
		for (;;) {
			while (stack.length && stack.at(-1)!.indent > indent) stack.pop();
			const top = stack.at(-1);
			if (rest === '-' || rest.startsWith('- ')) {
				if (top?.list && top.indent === indent) top.at = Number(top.at) + 1;
				else stack.push({ list: true, indent, path: here(), at: 0 });
				out.set(here(), n);
				const inner = rest.slice(1).trimStart();
				if (/^[|>]/.test(inner)) block = indent;
				if (!inner) return;
				indent += rest.length - inner.length;
				rest = inner;
				continue;
			}
			const m = KEY.exec(rest);
			if (!m) return;
			if (top?.list && top.indent === indent) stack.pop();
			const map = stack.at(-1);
			const key = m[1] ?? m[2] ?? m[3];
			if (map && !map.list && map.indent === indent) map.at = key;
			else stack.push({ list: false, indent, path: here(), at: key });
			out.set(here(), n);
			if (/^\s*[|>]/.test(rest.slice(m[0].length))) block = indent;
			return;
		}
	});
	return out;
}

const keys = <T>(all: Record<keyof T, 1>) => Object.keys(all);
const DASHBOARD = keys<Dashboard>({ version: 1, id: 1, name: 1, rev: 1, look: 1, panel: 1, hints: 1, quick: 1, header: 1, assist: 1, greeting: 1, weather: 1, climate: 1, views: 1, groups: 1 });
const VIEW = keys<View>({ id: 1, name: 1, icon: 1, under: 1, pin: 1, hidden: 1, free: 1, fill: 1, placed: 1, rows: 1 });
const ROW = keys<Row>({ id: 1, title: 1, fold: 1, columns: 1 });
const COLUMN = keys<Column>({ id: 1, width: 1, cards: 1 });
const CARD = keys<Card>({ id: 1, type: 1, config: 1, frame: 1, style: 1, pos: 1, tab: 1, from: 1 });

/** Diese Angaben setzen Karten selbst, ohne Feld im Formular */
const QUIET = ['name', 'room', 'mode', 'value', 'one'];

/** Der Wert einer Zeile gegen einen anderen getauscht. Geht nur, wenn er ganz in der Zeile steht. */
function withValue(line: string, value: string): string | undefined {
	const m = /^(\s*(?:- )*(?:[\w-]+:\s+|(?<=- )))\S/.exec(line);
	return m ? m[1] + value : undefined;
}
const isMap = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Aufbau, Karten und Geräte. Setzt voraus, dass sich der Text lesen lässt. */
function checkContent(raw: unknown, lines: string[], known: Known): Problem[] {
	const out: Problem[] = [];
	const at = linesOf(lines);
	const lineOf = (path: Path) => {
		for (let n = path.length; n > 0; n--) {
			const line = at.get('/' + path.slice(0, n).join('/'));
			if (line !== undefined) return line;
		}
		return 0;
	};
	const add = (level: Problem['level'], path: Path, text: string, fix?: string[] | string, guess?: boolean) => {
		const line = lineOf(path);
		out.push({ level, line, text, ...(fix !== undefined && { fix: { at: line, drop: 1, put: [fix].flat() } }), ...(guess && { guess }) });
	};
	/** Steht genau dieser Weg im Text? Sonst träfe eine Korrektur die falsche Zeile. */
	const has = (path: Path) => at.has('/' + path.join('/'));
	const value = (path: Path, next: string) => (has(path) ? withValue(lines[lineOf(path)], next) : undefined);
	/** Fehlende Angabe vorn in einen Eintrag einer Liste schreiben */
	const insert = (path: Path, text: string) => {
		const line = lines[lineOf(path)];
		const m = has(path) ? /^(\s*(?:- )*- )(\S.*)$/.exec(line) : null;
		return m && KEY.test(m[2]) ? [m[1] + text, ' '.repeat(m[1].length) + m[2]] : undefined;
	};
	function names(node: Record<string, unknown>, path: Path, all: string[], loose = false) {
		for (const key of Object.keys(node)) {
			if (all.includes(key) || (loose && QUIET.includes(key))) continue;
			const near = nearest(key, all.filter((k) => !(k in node)));
			if (!near && loose) continue;
			const line = lines[lineOf([...path, key])];
			add('warn', [...path, key], near ? t('„{name}“ gibt es hier nicht. Gemeint ist wohl „{near}“.', { name: key, near }) : t('„{name}“ gibt es hier nicht und bewirkt nichts.', { name: key }), near && has([...path, key]) ? line.replace(key, near) : undefined, loose);
		}
	}
	const taken = new Map<string, Set<string>>();
	/** Jeder Teil braucht eine eigene Kennung, doppelte bringen die Seite durcheinander */
	function unique(kind: string, node: Record<string, unknown>, path: Path) {
		const ids = taken.get(kind) ?? taken.set(kind, new Set()).get(kind)!;
		if (node.id === undefined || node.id === null || node.id === '') {
			const line = has([...path, 'id']) ? lines[lineOf([...path, 'id'])] : undefined;
			add('error', line ? [...path, 'id'] : path, t('Hier fehlt „id“, die eigene Kennung.'), line ? line.replace(/id:.*$/, `id: ${newId()}`) : insert(path, `id: ${newId()}`));
		} else if (ids.has(String(node.id))) add('error', [...path, 'id'], t('Die Kennung „{id}“ gibt es schon. Jede braucht eine eigene.', { id: String(node.id) }), value([...path, 'id'], newId()));
		else ids.add(String(node.id));
	}
	/** Liste unter `key`, jeder Eintrag geprüft */
	function each(node: Record<string, unknown>, key: string, path: Path, fn: (item: Record<string, unknown>, path: Path) => void) {
		const list = node[key];
		const to = [...path, key];
		if (list === undefined) return add('error', path, t('Hier fehlt „{name}“.', { name: key }), insert(path, `${key}: []`));
		if (!Array.isArray(list)) {
			// `cards:` ohne etwas darunter
			const line = lines[lineOf(to)];
			return add('error', to, t('Unter „{name}“ gehört eine Liste, jeder Eintrag beginnt mit „- “.', { name: key }), list === null && has(to) ? `${line.trimEnd()} []` : undefined);
		}
		list.forEach((item, n) => (isMap(item) ? fn(item, [...to, n]) : add('error', [...to, n], t('Dieser Eintrag ist unvollständig. Prüfe die Einrückung.'))));
	}
	function fields(config: Record<string, unknown>, path: Path, all: Field[]) {
		names(config, path, [...new Set(all.flatMap((f) => [f.key, ...(f.type === 'image' && f.crop ? [f.crop] : [])]))], true);
		for (const key of Object.keys(config)) {
			const same = all.filter((f) => f.key === key);
			const v = config[key];
			const to = [...path, key];
			if (!same.length || v === undefined || v === null || v === '') continue;
			if (same.every((f) => f.type === 'toggle')) {
				if (typeof v !== 'boolean') {
					const next = /^(ja|yes|on|an|1|true)$/i.test(String(v)) ? 'true' : /^(nein|no|off|aus|0|false)$/i.test(String(v)) ? 'false' : undefined;
					add('warn', to, t('„{name}“ kennt nur true und false.', { name: key }), next && value(to, next));
				}
			} else if (same.every((f) => f.type === 'number')) {
				if (typeof v !== 'number') {
					const n = typeof v === 'string' ? v.trim().replace(',', '.') : '';
					add('warn', to, t('„{name}“ braucht eine Zahl.', { name: key }), /^-?\d+(\.\d+)?$/.test(n) ? value(to, n) : undefined);
				}
			} else if (same.every((f) => f.type === 'select')) {
				const options = same.flatMap((f) => (f.type === 'select' ? f.options.map(([id]) => id) : []));
				if (options.includes(String(v))) continue;
				const near = nearest(String(v), options.filter(Boolean));
				add('warn', to, t('„{value}“ gibt es bei „{name}“ nicht. Möglich: {all}', { value: String(v), name: key, all: options.filter(Boolean).join(', ') }), near && value(to, near));
			} else if (same.every((f) => f.type === 'entities')) {
				if (typeof v === 'string') add('warn', to, t('Unter „{name}“ gehört eine Liste, jeder Eintrag beginnt mit „- “.', { name: key }), value(to, `[${v}]`));
			} else if (same.length === 1 && same[0].type === 'list') {
				const inner = same[0].fields;
				if (!Array.isArray(v)) add('warn', to, t('Unter „{name}“ gehört eine Liste, jeder Eintrag beginnt mit „- “.', { name: key }));
				else
					v.forEach((item, n) => {
						if (isMap(item)) return fields(item, [...to, n], inner);
						// `- entity:light.a` ist für YAML nur ein Text
						const m = /^(\w+)(?::|\s+)(\S.*)$/.exec(String(item));
						if (m && (inner.some((f) => f.key === m[1]) || QUIET.includes(m[1]))) add('error', [...to, n], String(item).includes(`${m[1]}:`) ? t('Nach dem Doppelpunkt fehlt ein Leerzeichen.') : t('Nach „{name}“ fehlt der Doppelpunkt.', { name: m[1] }), value([...to, n], `${m[1]}: ${m[2]}`));
					});
			}
		}
	}
	function card(node: Record<string, unknown>, path: Path) {
		names(node, path, CARD);
		unique('card', node, path);
		const type = node.type;
		const near = typeof type === 'string' ? (known.types.includes(type) ? type : nearest(type, known.types)) : undefined;
		if (typeof type !== 'string' || !type) add('error', path, t('Der Karte fehlt „type“, also welche Karte es ist.'));
		else if (near !== type) {
			add('warn', [...path, 'type'], near ? t('Die Karte „{type}“ gibt es nicht. Gemeint ist wohl „{near}“.', { type, near }) : t('Die Karte „{type}“ gibt es nicht.', { type }), near && value([...path, 'type'], near));
		}
		if (node.config === undefined) add('error', path, t('Hier fehlt „{name}“.', { name: 'config' }), insert(path, 'config: {}'));
		else if (!isMap(node.config)) add('error', [...path, 'config'], t('Unter „config“ gehören die Einstellungen der Karte, zwei Leerzeichen eingerückt.'), node.config === null && has([...path, 'config']) ? `${lines[lineOf([...path, 'config'])].trimEnd()} {}` : undefined);
		else {
			const def = known.def(near ?? '');
			if (def) fields(node.config, [...path, 'config'], def.fields);
			if (type === 'stack' && Array.isArray(node.config.cards)) each(node.config, 'cards', [...path, 'config'], card);
		}
		if (node.pos !== undefined)
			for (const side of ['x', 'y', 'w', 'h']) {
				const v = (isMap(node.pos) ? node.pos : {})[side];
				if (typeof v === 'number' && Number.isFinite(v)) continue;
				const n = typeof v === 'string' ? v.replace(',', '.') : '';
				add('error', [...path, 'pos', side], t('Bei „pos“ muss „{name}“ eine Zahl sein.', { name: side }), /^-?\d+(\.\d+)?$/.test(n) ? value([...path, 'pos', side], n) : undefined);
			}
	}

	if (!isMap(raw)) return [{ level: 'error', line: 0, text: t('Das ist kein Dashboard. Es beginnt mit Angaben wie „name:“ und „views:“.') }];
	names(raw, [], DASHBOARD);
	if (raw.views === undefined) add('error', [], t('Hier fehlt „{name}“.', { name: 'views' }));
	else if (Array.isArray(raw.views) && !raw.views.length) add('error', ['views'], t('Ein Dashboard braucht mindestens eine Seite.'));
	else
		each(raw, 'views', [], (view, path) => {
			names(view, path, VIEW);
			unique('view', view, path);
			if (!view.name) add('warn', has([...path, 'name']) ? [...path, 'name'] : path, t('Die Seite hat keinen Namen.'));
			each(view, 'rows', path, (row, path) => {
				names(row, path, ROW);
				unique('row', row, path);
				each(row, 'columns', path, (column, path) => {
					names(column, path, COLUMN);
					unique('column', column, path);
					each(column, 'cards', path, card);
				});
			});
		});

	if (known.entities?.length) {
		const all = new Set(known.entities);
		const seen = new Map<string, string | undefined>();
		const look = (node: unknown, path: Path, name = '') => {
			if (!node || typeof node !== 'object') return;
			for (const [k, v] of Object.entries(node)) {
				const key = Array.isArray(node) ? name : k;
				const to = [...path, Array.isArray(node) ? Number(k) : k];
				if (typeof v !== 'string') {
					// Der gemerkte frühere Stand einer aufgeteilten Karte zählt nicht
					if (key !== 'from' || !isMap(v)) look(v, to, key);
				} else if (isEntity(key, v) && !all.has(v)) {
					if (!seen.has(v)) seen.set(v, nearest(v, known.entities!.filter((id) => id.split('.')[0] === v.split('.')[0]), 3));
					const near = seen.get(v);
					add('warn', to, near ? t('Home Assistant kennt „{id}“ nicht. Ähnlich heißt „{near}“.', { id: v, near }) : t('Home Assistant kennt „{id}“ nicht.', { id: v }), near && value(to, near), true);
				}
			}
		};
		look(raw, []);
	}
	const note = lines.findIndex((l) => /^\s*#/.test(l));
	if (note >= 0) out.push({ level: 'warn', line: note, text: t('Kommentare mit # bleiben beim Übernehmen nicht erhalten.') });
	return out.sort((a, b) => a.line - b.line);
}

interface Broken {
	line: number;
	reason: string;
}
function parse(text: string): { raw: unknown } | Broken {
	try {
		return { raw: load(text) };
	} catch (e) {
		const { mark, reason } = e as { mark?: { line: number }; reason?: string };
		return { line: mark?.line ?? 0, reason: reason ?? '' };
	}
}

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
/** Was an einer Zeile üblicherweise nicht stimmt, das Wahrscheinlichste zuerst */
function repairs(lines: string[], n: number): [line: string, why: string][] {
	const line = lines[n];
	const body = line.trimStart();
	const lead = line.slice(0, line.length - body.length);
	const out: [string, string][] = [];
	const add = (next: string, why: string) => next !== line && !out.some(([l]) => l === next) && out.push([next, why]);
	if (/\t/.test(lead)) add(lead.replace(/\t/g, '  ') + body, t('Hier steht ein Tabulator. YAML rückt nur mit Leerzeichen ein.'));
	if (/[\u00a0\u200b\ufeff]/.test(line)) add(line.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, ''), t('Hier steht ein unsichtbares Sonderzeichen.'));
	const dash = /^((?:- )*)(.*)$/.exec(body)!;
	const [, dashes, rest] = dash;
	if (/^-[^\s-]/.test(rest)) add(`${lead}${dashes}- ${rest.slice(1)}`, t('Nach dem Strich fehlt ein Leerzeichen.'));
	if (/^[\w-]+:[^\s]/.test(rest)) add(lead + dashes + rest.replace(':', ': '), t('Nach dem Doppelpunkt fehlt ein Leerzeichen.'));
	const m = /^([\w-]+:\s+)?(\S.*?)\s*$/.exec(rest);
	if (m) {
		const [, key = '', v] = m;
		const mark = v[0];
		if (mark === '"' || mark === "'") {
			const why = t('Ein Anführungszeichen wird nicht geschlossen.');
			if (/[“”‘’]$/.test(v)) add(lead + dashes + key + v.slice(0, -1) + mark, why);
			if (v.length === 1 || !v.endsWith(mark)) add(lead + dashes + key + v + mark, why);
			add(lead + dashes + key + quote(v.length > 1 && v.endsWith(mark) ? v.slice(1, -1) : v), t('Der Text braucht andere Anführungszeichen.'));
		} else if (key || !KEY.test(v)) {
			if (key && /["']$/.test(v)) add(lead + dashes + key + v.slice(0, -1), t('Ein Anführungszeichen steht nur am Ende.'));
			if (/^\[[^\]]*$/.test(v)) add(lead + dashes + key + v + ']', t('Eine Klammer wird nicht geschlossen.'));
			if (/^\{[^}]*$/.test(v)) add(lead + dashes + key + v + '}', t('Eine Klammer wird nicht geschlossen.'));
			if (key || dashes) add(lead + dashes + key + quote(v), t('Der Text enthält Zeichen mit Bedeutung und braucht Anführungszeichen.'));
		}
	}
	const words = /^([A-Za-z_]\w*)(?:\s+(\S.*))?$/.exec(rest);
	if (words) add(`${lead}${dashes}${words[1]}:${words[2] ? ` ${words[2]}` : ''}`, t('Nach „{name}“ fehlt der Doppelpunkt.', { name: words[1] }));
	// Einrückung an die Zeilen darum angleichen
	const near = new Set<number>();
	const look = (step: number, count: number) => {
		for (let i = n + step; i >= 0 && i < lines.length && count > 0; i += step) {
			const other = lines[i].trimStart();
			if (!other || other.startsWith('#')) continue;
			const indent = lines[i].length - other.length;
			near.add(indent);
			if (other.startsWith('- ')) near.add(indent + 2);
			if (other.endsWith(':')) near.add(indent + 2);
			count--;
		}
	};
	look(-1, 2);
	look(1, 1);
	// Dazu alles, worin die Zeile steckt: ein neuer Eintrag beginnt oft weiter links als die Zeile davor
	for (let i = n - 1, least = Infinity; i >= 0 && least > 0 && near.size < 9; i--) {
		const indent = lines[i].length - lines[i].trimStart().length;
		if (lines[i].trim() && indent < least) near.add((least = indent));
	}
	for (const indent of [...near].sort((a, b) => Math.abs(a - lead.length) - Math.abs(b - lead.length)).slice(0, 7)) add(' '.repeat(indent) + body, t('Die Einrückung passt nicht zu den Zeilen darum.'));
	return out;
}

function reasonText(reason: string): string {
	if (/tab char/.test(reason)) return t('Hier steht ein Tabulator. YAML rückt nur mit Leerzeichen ein.');
	if (/duplicated mapping/.test(reason)) return t('Diese Angabe steht hier zweimal.');
	if (/quoted scalar/.test(reason)) return t('Ein Anführungszeichen wird nicht geschlossen.');
	if (/flow collection|expected the node content/.test(reason)) return t('Eine Klammer wird nicht geschlossen oder ein Komma fehlt.');
	if (/indentation|line break|end of the stream/.test(reason)) return t('Die Einrückung passt nicht zu den Zeilen darum.');
	if (/colon|key/.test(reason)) return t('Hier fehlt ein Doppelpunkt, oder die Einrückung passt nicht.');
	return t('Hier stimmt etwas nicht.');
}

/** Zeilen mit einem Anführungszeichen, das am Ende der Zeile noch offen ist. Auffallen kann das erst viel später. */
function openQuotes(lines: string[]): number[] {
	return lines.flatMap((line, n) => {
		const body = line.trimStart().replace(/^(?:- )+/, '');
		const v = (KEY.exec(body) ? body.slice(KEY.exec(body)![0].length) : body).trim();
		return /^["']/.test(v) && (v.length === 1 || !v.endsWith(v[0])) && !/^(["']).*\1\s+#/.test(v) ? [n] : [];
	});
}

/** Wie weit sich ein Text lesen lässt und was dann noch stört, je größer desto besser */
type Score = [line: number, errors: number, all: number];
const better = (a: Score, b: Score) => (a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2]);
function scoreOf(text: string, lines: string[], known: Known): Score {
	const result = parse(text);
	if (!('raw' in result)) return [result.line, 0, 0];
	const left = checkContent(result.raw, lines, { ...known, entities: undefined });
	return [Infinity, -left.filter((p) => p.level === 'error').length, -left.length];
}
/** Sucht die Änderung an einer dieser Zeilen, nach der sich am meisten lesen lässt. Besser als `start` muss es werden. */
function search(lines: string[], places: number[], start: Score, known: Known): Problem | undefined {
	let best: { score: Score; problem: Problem } | undefined;
	function attempt(n: number, put: string, why: string) {
		const next = lines.with(n, put);
		const score = scoreOf(next.join('\n'), next, known);
		if (better(score, best?.score ?? start)) best = { score, problem: { level: 'error', line: n, text: why, fix: { at: n, drop: 1, put: [put] } } };
	}
	for (const n of places) for (const [put, why] of repairs(lines, n)) attempt(n, put, why);
	if (!best)
		// Zwei Fehler in einer Zeile
		for (const n of places.slice(0, 2))
			for (const [first, why] of repairs(lines, n).slice(0, 4)) for (const [put] of repairs(lines.with(n, first), n).slice(0, 5)) attempt(n, put, why);
	return best?.problem;
}
function repair(lines: string[], broken: Broken, known: Known): Problem {
	const end = Math.min(broken.line, lines.length - 1);
	const plain: Problem = { level: 'error', line: end, text: reasonText(broken.reason) };
	const quotes = openQuotes(lines).slice(0, 3);
	if (/duplicated mapping/.test(broken.reason) && !quotes.length) {
		const deep = (l?: string) => (l?.trim() ? l.length - l.trimStart().length : 0);
		if (/^\s*-/.test(lines[end]) || deep(lines[end + 1]) > deep(lines[end])) return plain;
		return { ...plain, fix: { at: end, drop: 1, put: [] } };
	}
	const places = [...new Set([...quotes, end, end - 1, end - 2])].filter((n) => n >= 0 && lines[n].trim());
	return search(lines, places, [end, 0, 0], known) ?? plain;
}

export function checkYaml(text: string, known: Known): Problem[] {
	const lines = text.split('\n');
	if (!text.trim()) return [{ level: 'error', line: 0, text: t('Hier steht noch nichts.') }];
	const result = parse(text);
	if (!('raw' in result)) return [repair(lines, result, known)];
	const problems = checkContent(result.raw, lines, known);
	// Lesbar, aber falsch verstanden: ein Tippfehler macht aus Einstellungen auch einmal bloßen Text
	const stuck = problems.find((p) => p.level === 'error' && !p.fix);
	const quotes = openQuotes(lines).slice(0, 3);
	const score = scoreOf(text, lines, known);
	if (quotes.length) {
		// Der Text läuft bis zum nächsten Anführungszeichen weiter und verschluckt, was dazwischen steht.
		// Ein gewollt mehrzeiliger ließe sich nach dem Schließen nicht mehr lesen.
		const found = search(lines, quotes, [score[0], score[1], score[2] - 1], known);
		if (found && !openQuotes(found.fix!.put).length) return [found];
	}
	if (stuck) {
		const places = [stuck.line, stuck.line + 1].filter((n) => lines[n]?.trim());
		const found = search(lines, places, score, known);
		if (found) return [...problems.filter((p) => p !== stuck), found].sort((a, b) => a.line - b.line);
	}
	return problems;
}

/** Alle sicheren Korrekturen nacheinander, denn nach einer verschieben sich die Zeilen */
export function fixAll(text: string, known: Known): { text: string; count: number } {
	const seen = new Set<string>();
	let count = 0;
	for (; count < 200 && !seen.has(text); count++) {
		seen.add(text);
		const next = checkYaml(text, known).find((p) => p.fix && !p.guess);
		if (!next) break;
		text = applyEdit(text, next.fix!);
	}
	return { text, count };
}
