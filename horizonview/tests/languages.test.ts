import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import areas from 'virtual:areas';
import en from '../src/lib/en';
import { fromHome, stateText } from '../src/lib/ha/format';
import { languagesIn, matchWords, nearest } from '../src/lib/ha/homeWords';
import { locale, setLanguage, t } from '../src/lib/i18n';
import { checkLanguage, codeOf, isCode, isGood, nameOfLanguage, readLanguage, readTexts, writeLanguage, wrongMarks } from '../src/lib/languages';
// @ts-expect-error reines Skript ohne Typen
import { adopt, merged, remember, report } from '../scripts/languages.mjs';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const dir = mkdtempSync(join(tmpdir(), 'hv-sprachen-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('Weitere Sprachen', () => {
	it('kennt Kürzel und Namen', () => {
		expect(['fr', 'pt-BR', 'gsw'].every(isCode)).toBe(true);
		expect(['de', 'en', 'FR', '../x', 'fr-', '', 5, undefined].some(isCode)).toBe(false);
		expect([codeOf(' FR '), codeOf('pt_br')]).toEqual(['fr', 'pt-BR']);
		expect([nameOfLanguage('fr'), nameOfLanguage('pl'), nameOfLanguage('!')]).toEqual(['Français', 'Polski', '!']);
	});
	it('achtet auf Platzhalter', () => {
		expect(isGood('{n} von {all}', '{all}: {n}')).toBe(true);
		expect(isGood('Mit {wert} im Text', 'Avec {value}')).toBe(true);
		expect(isGood('Fertig', '  ')).toBe(false);
		expect(wrongMarks('{n} Termine', 'rendez-vous {name}')).toEqual({ lost: ['{n}'], extra: ['{name}'] });
		expect(wrongMarks('{n}', '{n} {n}')).toEqual({ lost: [], extra: ['{n}'] });
	});
	it('liest nur, was eine Sprachdatei ist', () => {
		expect(readLanguage({ code: 'fr', texts: { a: 'b', c: 5, d: ' ', e: 'x'.repeat(4000) } })).toEqual({ code: 'fr', name: 'Français', texts: { a: 'b' } });
		for (const bad of [null, [], 'x', { code: 'de', texts: {} }, { code: 'fr' }, { code: '../fr', texts: {} }]) expect(readLanguage(bad)).toBeUndefined();
		expect(readTexts(['a'])).toEqual({});
		expect(readTexts({ a: '' }, true)).toEqual({ a: '' });
	});
	it('schreibt immer in derselben Reihenfolge und zählt richtig', () => {
		const file = { code: 'fr', name: 'Français', texts: { b: '2', a: '1', alt: 'x' } };
		expect(Object.keys(JSON.parse(writeLanguage(file, ['a', 'b', 'c'])).texts)).toEqual(['a', 'b']);
		expect(checkLanguage({ a: '1', '{n} b': 'x', alt: 'y' }, ['a', '{n} b', 'c'])).toEqual({ done: 1, missing: ['c'], wrong: ['{n} b'], unknown: ['alt'] });
	});
	it('Datum folgt der Sprache, Fehlendes bleibt englisch', () => {
		setLanguage('fr', { ...en, Heute: 'Aujourd’hui' });
		expect([locale(), t('Heute'), t('Morgen')]).toEqual(['fr', 'Aujourd’hui', en.Morgen]);
		expect(new Date(2026, 11, 27).toLocaleDateString(locale(), { month: 'long' })).toBe('décembre');
		setLanguage('de');
		expect([locale(), t('Heute')]).toEqual(['de-DE', 'Heute']);
	});
	it('weiß zu jedem Text, wo er vorkommt', () => {
		expect(areas.length).toBe(Object.keys(en).length);
		expect(areas).toMatch(/^[0-3]+$/);
		expect(areas.replace(/[^3]/g, '').length).toBeLessThan(areas.length / 4);
	});
});

describe('Sprachdateien im Projekt', () => {
	it('die mitgelieferten stimmen', () => {
		expect(report(join(import.meta.dirname, '../languages')).filter((r: { bad: boolean }) => r.bad)).toEqual([]);
	});
	it('meldet, was nicht passt', () => {
		const at = join(dir, 'pruefen');
		mkdirSync(at);
		writeFileSync(join(at, 'fr.json'), JSON.stringify({ code: 'fr', name: 'Français', texts: { Heute: 'Aujourd’hui' } }));
		writeFileSync(join(at, 'es.json'), JSON.stringify({ code: 'it', name: 'Español', texts: { '{n} Termine': 'citas' } }));
		writeFileSync(join(at, 'nl.json'), '{');
		const all = report(at) as { name: string; bad: boolean; text: string }[];
		expect(all.map((r) => [r.name, r.bad])).toEqual([['es.json', true], ['fr.json', false], ['nl.json', true]]);
		expect(all[0].text).toContain('missing {n}');
		expect(all[1].text).toContain('1 of ');
	});
	it('führt zusammen, was bei GitHub dazukam', () => {
		const f = (texts: Record<string, string>) => ({ code: 'fr', name: 'Français', texts });
		// Beide haben etwas geändert: Fremdes und Eigenes bleibt
		expect(merged(f({ a: '1', b: '1' }), f({ a: '2', b: '1' }), f({ a: '1', b: '3', c: '4' })).texts).toEqual({ a: '2', b: '3', c: '4' });
		expect(merged(undefined, f({ a: '2' }), f({ a: '1', c: '4' })).texts).toEqual({ a: '2', c: '4' });
		expect(merged(undefined, undefined, f({ a: '1' })).texts).toEqual({ a: '1' });
	});
	it('ein neues Paket löscht keine angenommenen Übersetzungen', () => {
		const [root, out] = [join(dir, 'quelle'), join(dir, 'paket')];
		const [mine, theirs] = [join(root, 'languages'), join(out, 'horizonview/languages')];
		mkdirSync(theirs, { recursive: true });
		const put = (at: string, texts: Record<string, string>) => writeFileSync(join(at, 'fr.json'), JSON.stringify({ code: 'fr', name: 'Français', texts }));
		const get = () => JSON.parse(readFileSync(join(mine, 'fr.json'), 'utf8')).texts;
		put(theirs, { Heute: 'Aujourd’hui' });
		expect(adopt(root, out)).toEqual(['fr.json']);
		expect(get()).toEqual({ Heute: 'Aujourd’hui' });
		remember(root);
		put(mine, { Heute: 'Ce jour' });
		put(theirs, { Heute: 'Aujourd’hui', Morgen: 'Demain' });
		adopt(root, out);
		expect(get()).toEqual({ Heute: 'Ce jour', Morgen: 'Demain' });
	});
});

describe('Wörter aus Home Assistant', () => {
	it('findet das Verzeichnis der Sprachen im App-Modul', () => {
		const list = { fragments: ['config'], translations: { fr: { nativeName: 'Fran}çais'.replace('}', ''), hash: 'ab' } } };
		expect(languagesIn(`x={a:1},y=JSON.parse('${JSON.stringify(list)}');z={}`)).toEqual(list);
		expect([languagesIn('nichts'), languagesIn('{"fragments":[')]).toEqual([undefined, undefined]);
		expect([nearest('fr-CA', ['en', 'fr']), nearest('pt-BR', ['pt', 'pt-BR']), nearest('xx', ['en'])]).toEqual(['fr', 'pt-BR', undefined]);
	});
	it('nimmt nur, was auf Deutsch und Englisch gleich lautet', () => {
		const de = { a: 'Speichern', b: 'Art', c: 'Heute', d: 'heute', e: '{n} Geräte', f: 'Öffnen', g: 'Öffnen', h: 'Laden …' };
		const eng = { a: 'Save', b: 'Type', c: 'Today', d: 'today', e: '{n} devices', f: 'Open', g: 'Open', h: 'Loading' };
		const to = { a: 'Enregistrer', b: 'Type', c: 'Aujourd’hui', d: 'aujourd’hui', e: '{n} appareils', f: 'Open', g: 'Ouvrir', h: 'chargement' };
		const ours = { Speichern: 'Save', Art: 'Mode', Heute: 'Today', heute: 'today', '{n} Geräte': '{n} devices', Öffnen: 'Open', Laden: 'Loading …' };
		expect(matchWords(ours, de, eng, to)).toEqual({ Speichern: 'Enregistrer', Heute: 'Aujourd’hui', heute: 'aujourd’hui', Öffnen: 'Ouvrir', Laden: 'Chargement …' });
	});
	it('fragt nur bei Zuständen, die HorizonView nicht kennt', () => {
		const e = (state: string) => ({ entity_id: 'sensor.a', state, attributes: {} }) as any;
		expect(stateText(e('spin_dry'))).toBe('spin dry');
		fromHome.state = (x) => (x.state === 'spin_dry' ? 'Schleudern' : undefined);
		expect([stateText(e('spin_dry')), stateText(e('on')), stateText(e('rinse_hold'))]).toEqual(['Schleudern', 'An', 'rinse hold']);
		fromHome.state = undefined;
	});
});
