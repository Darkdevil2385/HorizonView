import { readFileSync } from 'node:fs';
import { MOON_NAMES } from '../src/cards/sun/astro';
import { ideas } from '../src/lib/week';
import { COMMON } from '../src/cards/timetable/lessons';
import { expect, it, vi } from 'vitest';
import { cards } from '../src/cards';
import { artworkQuery } from '../src/cards/media/artwork.svelte';
import { BUTTONS, PARTS, SETTINGS, VALUES } from '../src/cards/vacuum/robot.svelte';
import { WORDS } from '../src/cards/vacuum/words';
import { GROUPS } from '../src/lib/entity/climate';
import { GROUPS as ROOMS, SHAPES } from '../src/cards/floorplan/furniture';
import type { Field } from '../src/cards/types';
import { MOTIFS } from '../src/lib/particles/motifs';
import { SUBJECTS } from '../src/lib/particles/subject';
import { ENTER, LEAVE, MODES, THEMES } from '../src/lib/particles/types';
import en from '../src/lib/en';
import { hintFields } from '../src/lib/hints/fields';
import { SAFETY } from '../src/lib/hints/find';
import { glowFields, visibleFields } from '../src/lib/frame';
import { CARD_TIPS, TOPICS } from '../src/editor/help';
import { GUARD_KINDS, GUARD_TEXTS } from '../src/lib/guard/rules';
import { MENUS } from '../src/lib/menu/tree';
import { ITEMS, pageOf, PAGES } from '../src/editor/settings';
import { KINDS } from '../src/cards/maintenance/logic';
import { NOW_KINDS } from '../src/cards/now/logic';
import { WHY } from '../src/lib/entity/live';
import { SIGHTS } from '../src/cards/cameras/logic';
import { MOWER_WORDS } from '../src/cards/garden/mower';
import { MOWER_OPTIONS } from '../src/cards/garden/words';
import { SAY } from '../src/cards/air/logic';
import { LEVELS, NAMES } from '../src/cards/air/words';
import { KINDS as METERS, SPANS } from '../src/cards/usage/logic';
import { HEAT_WORDS } from '../src/cards/heating/logic';
import { MODE_WORDS, PHASES } from '../src/cards/wallbox/logic';
import { PRINT_TEXT } from '../src/cards/printer/logic';
import { TONE } from '../src/cards/media/tone';
import { freeFields, KINDS as PIECES, LOOKS, partFields } from '../src/cards/weather/parts';
import { SOURCES } from '../src/cards/radar/logic';
import { DO, IDEAS } from '../src/lib/flows';
import { headFields, quickFields } from '../src/lib/head';
import { allCardsFields, designFields, wallFields } from '../src/editor/designFields';
import { KINDS as STYLES } from '../src/lib/design';
import { DESIGNS } from '../src/lib/layout/designs';
import { SITUATIONS } from '../src/lib/particles/live';
import { whenFields } from '../src/lib/when';
import { flowFields } from '../src/shell/flowFields';
import { wordsIn } from './words';

// Beim Laden der Karten fragt das Aussehen den Browser
vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const ofFields = (fields: Field[]): string[] =>
	fields.flatMap((f: any) => [f.label, f.hint, f.item, ...(f.options ?? []).map((o: string[]) => o[1]), ...(f.fields ? ofFields(f.fields) : [])]).filter(Boolean);
/** Eigennamen und Zahlen bleiben */
const same = (s: string) => /^(Cupra|VW|Audi|Seat|Skoda|Mercedes|BMW|Tesla|HorizonView|AdGuard|YAML|[\d\W]*$)/.test(s);

it('jeder Text im Code hat eine englische Fassung', () => {
	expect([...wordsIn('src')].filter((s) => !(s in en) && !same(s))).toEqual([]);
});
it('jede Karte und jedes Feld hat eine englische Fassung', () => {
	const all = cards.flatMap((c) => [c.name, c.help, c.group, ...ofFields(c.fields)]).concat(ofFields([...glowFields, ...visibleFields]), ofFields(hintFields), Object.values(SAFETY).map((x) => x[0]));
	expect([...new Set(all)].filter((s) => !(s in en) && !same(s))).toEqual([]);
});
it('Raumluft und Verbrauch haben eine englische Fassung', () => {
	const words = [...Object.values(SAY).flatMap(([title, why]) => [title, why]), ...Object.values(NAMES).map(([name]) => name), ...LEVELS, ...Object.values(METERS).map((k) => k.name), ...SPANS.map(([, label]) => label), 'Heute', 'Diese Woche', 'Dieser Monat', 'Dieses Jahr', 'Gestern', 'Tag davor', 'Vor einem Jahr', 'Woche davor', 'Monat davor', 'Vorjahr'];
	expect(words.filter((s) => !(s in en))).toEqual([]);
});
it('Teile der Wetterkarte haben eine englische Fassung', () => {
	const all = [...ofFields([...partFields, ...freeFields]), ...Object.values(PIECES).map((k) => k.name), ...LOOKS.map((l) => l.name)];
	expect([...new Set(all)].filter((s) => !(s in en) && !same(s))).toEqual([]);
});
it('Felder in den Einstellungen haben eine englische Fassung', () => {
	const code = ['src/editor/settings.ts', 'src/shell/Settings.svelte', 'src/editor/SaverPhotos.svelte', 'src/editor/ToDashboards.svelte'].map((f) => readFileSync(f, 'utf8')).join('');
	const all = [...code.matchAll(/\b(?:label|hint|item): '([^']+)'/g), ...code.matchAll(/\['\w*', '([^']+)'\]/g)].map((m) => m[1]);
	all.push(...PAGES.map((x) => x.name), pageOf('missing').name, ...ITEMS.map((x) => x.name));
	expect(all.length).toBeGreaterThan(60);
	expect([...new Set(all)].filter((s) => !(s in en) && !same(s) && !['Manrope', 'English'].includes(s))).toEqual([]);
});
it('Tippschutz hat eine englische Fassung', () => {
	expect([...GUARD_KINDS.map((x) => x[1]), ...GUARD_TEXTS].filter((s) => !(s in en))).toEqual([]);
});
it('Formen des Menüs haben eine englische Fassung', () => {
	expect(MENUS.map((m) => m.name).filter((s) => !(s in en))).toEqual([]);
});
it('Lichtpunkte haben überall eine englische Fassung', () => {
	const code = readFileSync('src/lib/particles/Studio.svelte', 'utf8');
	const all = [...code.matchAll(/\b(?:label|hint|placeholder): '([^']+)'/g), ...code.matchAll(/\['\w+', '([^']+)'\]/g), ...code.matchAll(/'(Farbe [^']+)'/g), ...code.matchAll(/^\t\t\w+: \['([^']+)'/gm), ...code.matchAll(/^\t\t\w+: \['[^']+', '[^']+', '([^']+)'/gm)].map((m) => m[1]).concat([...ENTER, ...LEAVE, ...MODES].map((x) => x[1]), THEMES.map((x) => x[0]), Object.values(MOTIFS).map((x) => x[0]), SUBJECTS.filter(Boolean));
	expect(all.length).toBeGreaterThan(60);
	expect([...new Set(all)].filter((s) => !(s in en) && !same(s))).toEqual([]);
});
it('Übertragen hat überall eine englische Fassung', () => {
	const code = readFileSync('src/editor/ToDashboards.svelte', 'utf8');
	const all = [...code.matchAll(/\['\w+', '([^']+)', '([^']*)'\]/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
	expect(all.length).toBeGreaterThan(5);
	expect(all.filter((s) => !(s in en))).toEqual([]);
});
it('Kopfzeile, Zeiten, Abläufe, Designs und Meldungen des Servers haben eine englische Fassung', () => {
	const errors = ['src/lib/flows.ts', 'src/lib/shutters.ts', 'src/lib/week.ts', 'src/lib/family/family.ts', 'src/lib/shared/shared.ts', 'server/api.ts', 'server/pin.ts'].flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?:error: |HttpError\(\d+, )'([^']+)'/g)].map((m) => m[1]));
	const user = [...readFileSync('src/editor/CardEditor.svelte', 'utf8').matchAll(/(?:label|hint): '([^']+)'/g)].map((m) => m[1]);
	const states = [...readFileSync('src/lib/ha/format.ts', 'utf8').split('const STATES')[1].split('};')[0].matchAll(/: '([^']+)'/g)].map((m) => m[1]);
	const all = [...ofFields([...headFields, ...quickFields, ...whenFields, ...flowFields(), ...designFields, ...allCardsFields, ...wallFields]), ...STYLES.map((x) => x[1]), 'Wie alle Karten', ...errors, ...user, ...states, ...[...KINDS, ...NOW_KINDS].map((x) => x[1]), ...Object.values(PRINT_TEXT), ...Object.values(SOURCES).map((x) => x.name), ...Object.values(DO).map((x) => x.name), ...IDEAS.flatMap((x) => [x.name, x.help]), ...DESIGNS.map((x) => x.name), ...MOON_NAMES, ...COMMON, ...['Anziehen', 'Frühstücken', 'Zähne putzen', 'Brotdose einpacken', 'Schuhe und Jacke'], ...(['climate', 'switch'] as const).flatMap((k) => ideas(k).map((x) => x.name)), ...[...readFileSync('src/shell/Board.svelte', 'utf8').matchAll(/\['\w*', '([^']+)'\]/g)].map((m) => m[1]), ...TONE.map((x) => x[1]), ...Object.values(SITUATIONS).map((x) => x[0])];
	expect(errors.length).toBeGreaterThan(30);
	expect([...new Set(all)].filter((s) => !(s in en) && !same(s))).toEqual([]);
});
it('jede Hilfe hat eine englische Fassung', () => {
	const all = [...TOPICS.flatMap((x) => [x.title, ...x.text]), ...Object.values(CARD_TIPS).flat(), 'Seiten öffnen', 'Einstellungen öffnen'];
	expect(all.filter((s) => !(s in en))).toEqual([]);
});
it('Auswahl, die vom Gerät abhängt, hat eine englische Fassung', () => {
	const all = [...[...SETTINGS, ...VALUES, ...BUTTONS, ...PARTS].map((x) => x[1]), ...GROUPS.map((g) => g.name), ...Object.values(WORDS), ...SIGHTS.map((x) => x[2]), ...Object.values(WHY), ...MOWER_WORDS, ...Object.values(MOWER_OPTIONS), ...HEAT_WORDS, ...MODE_WORDS, ...Object.values(PHASES).map((x) => x[0]), 'Prozessor', 'Arbeitsspeicher'];
	expect(all.filter((s) => !(s in en))).toEqual([]);
});
it('Zeilen in den Fenstern der Geräte haben eine englische Fassung', () => {
	const code = ['garden/More', 'garden/index', 'wallbox/Card', 'wallbox/More', 'heating/More', 'heating/Card'].map((f) => readFileSync(`src/cards/${f}.${f.endsWith('index') ? 'ts' : 'svelte'}`, 'utf8')).join('');
	const all = [...code.matchAll(/\['[\w:-]+', '([^':]+)'[\],]/g), ...code.matchAll(/\['\w+', 'mdi:[\w-]+', '([^']+)'/g), ...code.matchAll(/\['mdi:[\w-]+', '([^']+)'\]/g)].map((m) => m[1]).filter((s) => /[A-ZÄÖÜ]/.test(s));
	expect(all.length).toBeGreaterThan(40);
	expect(all.filter((s) => !(s in en))).toEqual([]);
});
it('Platzhalter stehen in beiden Fassungen', () => {
	// `{value}` schreibt man auf Englisch selbst in ein Textfeld, der Raumplaner versteht beides
	const marks = (s: string) => (s.replaceAll('{value}', '{wert}').match(/\{\w+\}/g) ?? []).sort().join();
	expect(Object.entries(en).filter(([de, text]) => marks(de) !== marks(text))).toEqual([]);
});
it('sucht bei Konsolen nach Spielen', () => {
	expect(artworkQuery({ media_title: 'Astro Bot' }, 'media_player.ps5_wohnzimmer')).toEqual({ title: 'Astro Bot', kind: 'game' });
	expect(artworkQuery({ media_title: 'Dark', media_content_type: 'tvshow' }, 'media_player.tv')?.kind).toBe('tv');
});
it('Raumplaner: Möbel, Werkzeuge und Felder haben eine englische Fassung', () => {
	// Die Felder stehen in der Zeichenfläche selbst und lassen sich nicht einlesen
	const text = ['Studio', 'Palette', 'Devices'].map((f) => readFileSync(`src/cards/floorplan/${f}.svelte`, 'utf8')).join('\n');
	const found = [...text.matchAll(/(?:label|hint): '([^']+)'|\['[\w-]*', '([^']+)'\]|\['([A-ZÄÖÜ][^']+)', '?(?:mdi:|\[)|\}, '([A-ZÄÖÜ][^']+)', 'mdi:|'mdi:[\w-]+', '([A-ZÄÖÜ][^']+)'/g)].map((m) => m.slice(1).find(Boolean)!);
	const all = [...found, ...ROOMS, ...Object.values(SHAPES).map((x) => x.name)];
	expect(all.length).toBeGreaterThan(110);
	expect([...new Set(all)].filter((x) => !(x in en) && !same(x))).toEqual([]);
});
