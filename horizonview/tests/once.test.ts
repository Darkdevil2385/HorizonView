import { globSync, readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import { expect, it } from 'vitest';
import { onceKeys } from '../scripts/once';
import { fromPrefs } from '../src/cards/energy/prefs';
import { clean } from '../src/lib/trouble/clean';
import { once } from '../src/lib/ui/once';

it('Doppelte Einträge fallen weg, sonst bleibt die Liste dieselbe', () => {
	const list = [{ id: 'a' }, { id: 'b' }];
	expect(once(list, (x) => x.id)).toBe(list);
	expect(once([...list, { id: 'a' }], (x) => x.id)).toEqual(list);
	expect(once(new Set([1, 2]), (x) => x)).toEqual([1, 2]);
	expect([once(undefined, String), once(null, String)]).toEqual([[], []]);
});

it('Jede Liste mit Schlüssel ist abgesichert, und das Ergebnis lässt sich lesen', () => {
	let n = 0;
	for (const file of globSync('src/**/*.svelte')) {
		const code = readFileSync(file, 'utf8');
		const out = onceKeys(code);
		n += out.split('__once(').length - 1;
		if (out !== code) expect(() => parse(out, { modern: true }), file).not.toThrow();
		// Fehler nennen Zeilen, die müssen stimmen
		expect(out.split('\n').length, file).toBe(code.split('\n').length);
	}
	expect(n).toBeGreaterThan(400);
	expect(onceKeys('{#each a as [k, n], i (k)}{n}{/each}')).toContain('{#each __once(a, ([k, n], i) => (k)) as [k, n], i (k)}');
	expect(onceKeys('{#each a as x, i (i)}{x}{/each}')).not.toContain('__once');
});

it('Zwei Zähler mit derselben Leistung im Energie-Dashboard ergeben einen Eintrag', () => {
	const home = { ids: [], state: (id: string) => (id ? { entity_id: id, state: '1', attributes: {} } : undefined), entry: () => undefined, device: () => undefined } as any;
	const c = fromPrefs({ energy_sources: [{ type: 'solar', stat_energy_from: 'sensor.s' }], device_consumption: [{ stat_consumption: 'sensor.heizen', stat_rate: 'sensor.klima_w', name: 'Heizen' }, { stat_consumption: 'sensor.kuehlen', stat_rate: 'sensor.klima_w', name: 'Kühlen' }, { stat_consumption: 'sensor.tv', stat_rate: 'sensor.tv_w', name: 'TV' }] }, home)!;
	expect(c.extras).toEqual([{ entity: 'sensor.klima_w' }, { entity: 'sensor.tv_w', name: 'TV' }]);
});

it('Fehler von Svelte behalten ihren Namen im Bericht', () => {
	expect(clean('https://svelte.dev/e/each_key_duplicate')).toBe('Svelte: each_key_duplicate');
});
