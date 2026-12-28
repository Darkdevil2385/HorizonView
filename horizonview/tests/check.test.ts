import { readFileSync, readdirSync } from 'node:fs';
import { load } from 'js-yaml';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
import { cardDef, cards } from '../src/cards/index';
import { demoDashboard } from '../src/lib/ha/demo';
import { applyEdit, checkYaml, distance, fixAll, linesOf, type Known } from '../src/lib/import/check';
import { readOwn, toYaml } from '../src/lib/import/own';

const known: Known = { def: cardDef, types: cards.map((c) => c.type) };
const GOOD = `version: 1
id: web
name: Web
views:
  - id: v1
    name: Start
    icon: mdi:home
    rows:
      - id: r1
        columns:
          - id: c1
            width: 1
            cards:
              - id: k1
                type: weather
                config:
                  entity: weather.home
                  days: 5
              - id: k2
                type: text
                config:
                  text: |-
                    Eins: zwei
                    - drei
                  title: Hallo
                pos:
                  x: 0
                  'y': 1
                  w: 24
                  h: 10
`;
/** Zeile `from` ändern, prüfen und korrigieren */
const broken = (from: string, to: string) => {
	expect(GOOD).toContain(from);
	const text = GOOD.replace(from, to);
	const [first] = checkYaml(text, known);
	return { text, first, line: text.split('\n')[first?.line ?? 0], fixed: fixAll(text, known).text };
};

it('findet nichts, wo nichts ist', () => {
	expect(checkYaml(GOOD, known)).toEqual([]);
	const demo = toYaml(demoDashboard());
	expect(checkYaml(demo, known)).toEqual([]);
	expect(fixAll(demo, known)).toEqual({ text: demo, count: 0 });
});
it('kennt zu jeder Angabe die Zeile', () => {
	const at = linesOf(GOOD.split('\n'));
	const line = (path: string) => GOOD.split('\n')[at.get(path)!]?.trim();
	expect(line('/views/0/rows/0/columns/0/cards/1/type')).toBe('type: text');
	expect(line('/views/0/rows/0/columns/0/cards/1/config/title')).toBe('title: Hallo');
	expect(line('/views/0/rows/0/columns/0/cards/1/pos/y')).toBe("'y': 1");
	expect([...at.keys()].some((k) => k.includes('Eins'))).toBe(false);
	// Liste ohne eigene Einrückung, danach geht es mit der nächsten Angabe weiter
	const flat = linesOf(['a:', '- b: 1', '  c: 2', '- d', 'e: 3']);
	expect([...flat]).toEqual([['/a', 0], ['/a/0', 1], ['/a/0/b', 1], ['/a/0/c', 2], ['/a/1', 3], ['/e', 4]]);
});
it('korrigiert Schreibfehler', () => {
	const cases: [string, string, RegExp][] = [
		['name: Web', 'name:Web', /Doppelpunkt fehlt ein Leerzeichen/],
		['type: weather', 'type:weather', /Doppelpunkt fehlt ein Leerzeichen/],
		['- id: k1', '-id: k1', /Strich fehlt/],
		['    icon: mdi:home', '\ticon: mdi:home', /Tabulator|Einrückung/],
		['    name: Start', '     name: Start', /Einrückung/],
		['                type: weather', '               type: weather', /Einrückung/],
		['type: text', 'type text', /Doppelpunkt/],
		['            cards:', '            cards', /Doppelpunkt/],
		['title: Hallo', 'title: "Hallo', /Anführungszeichen/],
		['name: Start', 'name: "Start', /Anführungszeichen/],
		['title: Hallo', 'title: Hallo: Welt', /Anführungszeichen/],
		['title: Hallo', 'title: @Hallo', /Anführungszeichen/],
		['title: Hallo', 'title: "Hallo" Welt', /Anführungszeichen/],
		['width: 1', 'width: 1\n            width: 2', /zweimal/]
	];
	for (const [from, to, why] of cases) {
		const { first, fixed } = broken(from, to);
		expect(first, to).toMatchObject({ level: 'error', text: expect.stringMatching(why) });
		expect(first.fix, to).toBeTruthy();
		expect(checkYaml(fixed, known), to).toEqual([]);
		const d = readOwn(fixed);
		expect(d.views[0].rows[0].columns[0].cards.map((c) => c.type), to).toEqual(['weather', 'text']);
	}
	expect(readOwn(broken('title: Hallo', 'title: Hallo: Welt').fixed).views[0].rows[0].columns[0].cards[1].config.title).toBe('Hallo: Welt');
	expect(broken('name: Web', 'name:Web').fixed).toBe(GOOD);
	expect(broken('name: Start', 'name: "Start').fixed).toBe(GOOD.replace('name: Start', 'name: "Start"'));
});
it('korrigiert mehrere Fehler nacheinander', () => {
	const text = GOOD.replace('name: Web', 'name:Web').replace('type: weather', 'typ: wether').replace('- id: k2', '- id: k1').replace('width: 1', 'width:1').replace('days: 5', "days: '5'");
	const { text: fixed, count } = fixAll(text, known);
	expect(count).toBe(6);
	expect(checkYaml(fixed, known)).toEqual([]);
	expect(readOwn(fixed).views[0].rows[0].columns[0]).toMatchObject({ width: 1, cards: [{ type: 'weather', config: { days: 5 } }, { type: 'text' }] });
});
it('lässt gewollt mehrzeiligen Text in Ruhe', () => {
	expect(checkYaml(GOOD.replace('title: Hallo', 'title: "Hallo\n                    Welt"'), known)).toEqual([]);
	expect(checkYaml(GOOD.replace('title: Hallo', "title: 'Hallo' # Notiz"), known)).toHaveLength(0);
});
it('prüft den Aufbau', () => {
	expect(broken('- id: k2\n                type: text', '- type: text').first).toMatchObject({ level: 'error', text: expect.stringContaining('fehlt „id“') });
	expect(checkYaml(broken('- id: k2\n                type: text', '- type: text').fixed, known)).toEqual([]);
	expect(broken('- id: k2', '- id: k1')).toMatchObject({ first: { level: 'error', text: expect.stringContaining('gibt es schon') }, line: '              - id: k1' });
	expect(broken('                config:\n                  entity: weather.home\n                  days: 5\n', '').first).toMatchObject({ level: 'error', fix: { put: ['              - config: {}', '                id: k1'] } });
	expect(broken('w: 24', 'w: breit').first).toMatchObject({ level: 'error', text: expect.stringContaining('„w“ eine Zahl') });
	expect(broken('w: 24', "w: '24'").fixed).toBe(GOOD);
	expect(checkYaml('', known)[0].level).toBe('error');
	expect(checkYaml('hallo', known)[0]).toMatchObject({ level: 'error', line: 0 });
	expect(checkYaml('name: x', known)[0].text).toContain('views');
	expect(checkYaml('name: x\nviews: []', known)[0]).toMatchObject({ line: 1, level: 'error' });
	expect(checkYaml('name: x\nviews:', known)[0].level).toBe('error');
	// Was hier ohne Fehler durchgeht, lässt sich auch übernehmen
	expect(readOwn(GOOD).views).toHaveLength(1);
});
it('weist auf Vertipptes in den Karten hin', () => {
	expect(broken('type: weather', 'type: wether')).toMatchObject({ first: { level: 'warn', text: expect.stringContaining('„weather“') }, fixed: GOOD });
	expect(broken('type: weather', 'type: raumschiff').first).toMatchObject({ level: 'warn', text: 'Die Karte „raumschiff“ gibt es nicht.' });
	const near = broken('days: 5', 'dais: 5');
	expect(near.first).toMatchObject({ level: 'warn', guess: true, text: expect.stringContaining('„days“') });
	expect(applyEdit(near.text, near.first.fix!)).toBe(GOOD);
	expect(near.fixed).toBe(near.text);
	expect(broken('icon: mdi:home', 'icon: mdi:home\n    # Notiz').first.text).toContain('Kommentare');
});
it('kennt die Geräte aus Home Assistant', () => {
	const with_ = { ...known, entities: ['weather.home', 'light.a'] };
	expect(checkYaml(GOOD, with_)).toEqual([]);
	const text = GOOD.replace('weather.home', 'weather.hoem');
	const [p] = checkYaml(text, with_);
	expect(p).toMatchObject({ level: 'warn', guess: true });
	expect(applyEdit(text, p.fix!)).toBe(GOOD);
	expect(fixAll(text, with_).count).toBe(0);
	expect(checkYaml(GOOD.replace('weather.home', 'weather.ganz_woanders'), with_)[0].fix).toBeUndefined();
});
it('hält keine echte Angabe einer Karte für vertippt', () => {
	const wrong: string[] = [];
	let seen = 0;
	for (const c of cards) {
		const dir = `src/cards/${c.type}`;
		let source = '';
		try {
			source = readdirSync(dir).filter((f) => /\.(ts|svelte)$/.test(f)).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
		} catch {
			continue;
		}
		const used = new Set([...source.matchAll(/\b(?:config|c)\??\.([a-zA-Z]\w*)/g)].map((m) => m[1]));
		seen += used.size;
		wrong.push(...[...used].filter((key) => checkYaml(`name: x\nviews:\n  - id: a\n    name: b\n    rows:\n      - id: a\n        columns:\n          - id: a\n            cards:\n              - id: a\n                type: ${c.type}\n                config:\n                  ${key}: null`, known).some((p) => p.text.includes('Gemeint'))).map((key) => `${c.type}.${key}`));
	}
	expect(seen).toBeGreaterThan(300);
	expect(wrong).toEqual([]);
});
it('zählt vertauschte Buchstaben als einen Fehler', () => {
	expect([distance('weather', 'wether'), distance('hoem', 'home'), distance('abc', 'xyz', 2)]).toEqual([1, 1, 3]);
});
it('findet und korrigiert Tippfehler überall in einem großen Dashboard', () => {
	const good = toYaml(demoDashboard());
	const meaning = load(good);
	const lines = good.split('\n');
	const at = lines.flatMap((l, n) => (/^\s+(- )?(title|name|entity|text): [^'"|]/.test(l) ? [n] : [])).filter((_, i) => i % 37 === 0);
	const typos: Record<string, (l: string) => string> = { quote: (l) => l.replace(': ', ": '"), space: (l) => l.replace(': ', ':'), right: (l) => ' ' + l, left: (l) => l.slice(1), colon: (l) => l.replace(':', ''), tab: (l) => l.replace('  ', '\t') };
	expect(at.length).toBeGreaterThan(6);
	const wrong: string[][] = [];
	for (const [name, typo] of Object.entries(typos))
		for (const n of at) {
			const { text } = fixAll(lines.with(n, typo(lines[n])).join('\n'), known);
			if (JSON.stringify(load(text)) !== JSON.stringify(meaning)) wrong.push([name, ...lines.slice(Math.max(0, n - 4), n + 3), '=>', ...text.split('\n').filter((l, i) => l !== lines[i]).slice(0, 4)]);
		}
	expect(wrong).toEqual([]);
}, 30_000);
