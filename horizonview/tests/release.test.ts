import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { readMedia } from '../server/media.ts';
import { sameImage } from '../src/cards/media/idle';
import { issueUrl } from '../src/lib/project';
// @ts-expect-error reines Skript ohne Typen
import { leaks } from '../scripts/release.mjs';
// @ts-expect-error reines Skript ohne Typen
import { broken, guide } from '../scripts/guide-text.mjs';
import { PAGES } from '../src/editor/settings';
import en from '../src/lib/en';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const root = join(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'hv-release-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('Weitergabe', () => {
	it('findet Schlüssel, private Bilder, Namen und .env', () => {
		mkdirSync(join(dir, 'app/media'), { recursive: true });
		writeFileSync(join(dir, 'app/server.mjs'), 'const k = "geheimer-schluessel";');
		writeFileSync(join(dir, 'app/keys.json'), '{}');
		writeFileSync(join(dir, 'app/media/film.webp'), 'x');
		writeFileSync(join(dir, '.env'), 'A=1');
		writeFileSync(join(dir, 'gut.ts'), '// Annahme und Hannah sind nicht gemeint');
		writeFileSync(join(dir, 'schlecht.ts'), "name: 'anna'");
		const found = leaks(dir, { keys: ['geheimer-schluessel'], words: ['Anna'], pictures: ['film.webp'] }).sort();
		expect(found).toEqual(['.env: Schlüsseldatei', 'app/keys.json: Schlüsseldatei', 'app/media/film.webp: privates Bild', 'app/server.mjs: Schlüssel', 'schlecht.ts: „Anna“']);
	});
	it('erkennt ein privates Bild auch unter anderem Namen', () => {
		const at = join(dir, 'umbenannt');
		mkdirSync(at);
		writeFileSync(join(at, 'sit-abc.webp'), 'eigene Katze');
		writeFileSync(join(at, 'andere.webp'), 'andere Katze');
		expect(leaks(at, { bytes: [Buffer.from('eigene Katze')] })).toEqual(['sit-abc.webp: privates Bild']);
	});
	it('im Quelltext stehen keine Zugangsschlüssel', () => {
		const files = (at: string): string[] => readdirSync(at, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(at, e.name)) : [join(at, e.name)]));
		const hits = ['server', 'src'].flatMap((d) => files(join(root, d))).filter((f) => /['"`][0-9a-f]{32}['"`]|eyJ[\w-]{20,}\./.test(readFileSync(f, 'utf8')));
		expect(hits).toEqual([]);
	});
	it('ein Hintergrundbild darf je Paket ein anderes Format haben', async () => {
		const [own, built] = [join(dir, 'eigene'), join(dir, 'paket')];
		mkdirSync(own);
		mkdirSync(built);
		writeFileSync(join(built, 'background.png'), 'bild');
		const f = { own, built, share: join(dir, 'fehlt') } as Parameters<typeof readMedia>[0];
		expect(await readMedia(f, 'background.webp')).toMatchObject({ type: 'image/png' });
		expect(await readMedia(f, 'anderes.webp')).toBeUndefined();
		expect(sameImage('background.webp', 'background.png')).toBe(true);
		expect(sameImage('background.webp', 'berge.png')).toBe(false);
		expect(sameImage('/local/a.png', 'a.png')).toBe(false);
	});
	it('der Leitfaden ist in beiden Sprachen vollständig und kein Verweis geht ins Leere', async () => {
		const out = join(dir, 'docs');
		await guide(root, out, 'https://example.org/x');
		mkdirSync(join(dir, 'horizonview-kiosk'));
		mkdirSync(join(dir, 'addon-horizonview'), { recursive: true });
		writeFileSync(join(dir, 'addon-horizonview/DOCS.md'), '# HorizonView – English manual');
		for (const name of ['README.md', 'README.de.md', 'horizonview-kiosk/README.md']) writeFileSync(join(dir, name), '## English');
		const [de, eng] = ['de', 'en'].map((lang) => readdirSync(join(out, lang)).sort());
		expect(eng).toEqual(de);
		expect(broken(out, ['de', 'en'].flatMap((lang) => de.map((name) => `${lang}/${name}`)))).toEqual([]);
		const pictures = (lang: string, name: string) => [...readFileSync(join(out, lang, name), 'utf8').matchAll(/images\/(\w+)\/([\w-]+)/g)].map((m) => [m[1], m[2]]);
		for (const name of de) {
			expect(pictures('en', name).map((x) => x[1])).toEqual(pictures('de', name).map((x) => x[1]));
			for (const lang of ['de', 'en']) expect(pictures(lang, name).filter(([l]) => l !== lang && l !== 'fx')).toEqual([]);
		}
		for (const [lang, say] of [['de', (x: string) => x], ['en', (x: string) => en[x] ?? x]] as const) {
			const text = readFileSync(join(out, lang, 'settings.md'), 'utf8');
			expect(PAGES.filter((p) => !text.includes(`### ${say(p.name)}\n`)).map((p) => p.name)).toEqual([]);
			const all = de.map((name) => readFileSync(join(out, lang, name), 'utf8')).join('');
			expect([lang, 'fx'].flatMap((d) => readdirSync(join(out, 'images', d))).filter((file) => !all.includes(`/${file}`))).toEqual([]);
		}
	});
	it('die Meldeseite öffnet bei GitHub das passende Formular, sonst nur die Adresse', () => {
		expect(issueUrl('geraet', 'https://github.com/name/projekt')).toBe('https://github.com/name/projekt/issues/new?template=geraet.yml');
		expect(issueUrl('fehler', 'https://example.org/hilfe')).toBe('https://example.org/hilfe');
		expect(issueUrl('fehler', '')).toBe('');
	});
});
