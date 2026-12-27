import { expect, it, vi } from 'vitest';
import { cardDef } from '../src/cards';
import { anchorAt, applyLook, applyMine, applyStandard, isFree, KINDS, largest, LOOKS, lookOf, partFields, place, resize, smallest, snap, widen, type Part } from '../src/cards/weather/parts';
import { VALUES } from '../src/cards/weather/values';
import { lookKeys, transferLook } from '../src/lib/layout/transfer';
import { findMissing } from '../src/lib/missing';
import { column, dashboard, row, view } from '../src/lib/layout/tree';
import type { Config } from '../src/lib/types';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

it('jede Vorlage besteht aus bekannten Teilen, die auf der Karte liegen', () => {
	for (const l of LOOKS)
		for (const p of l.free.parts) {
			expect(KINDS[p.kind], `${l.id} ${p.kind}`).toBeTruthy();
			expect(place(p.x, p.y)).toEqual({ x: p.x, y: p.y });
			expect(resize(p, p.size)).toBe(p.size);
			if (KINDS[p.kind].wide) {
				const left = p.x - (p.align === 'center' ? p.w! / 2 : p.align === 'right' ? p.w! : 0);
				expect([left >= 0, left + p.w! <= 100], `${l.id} ${p.kind}`).toEqual([true, true]);
			}
			for (const v of [...(p.values ?? []), ...(p.key ? [p.key] : [])]) expect(VALUES.map((x) => x.key)).toContain(v);
		}
	expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
});
it('Vorlage wählen, ändern, wechseln und die eigene Anordnung zurückholen', () => {
	const c: Config = { entity: 'weather.a', clock: false };
	applyLook(c, 'horizon');
	expect([isFree(c), lookOf(c), c.sky, c.clock]).toEqual([true, 'horizon', 'live', false]);
	// Die Vorlage selbst bleibt unberührt
	c.free.parts[0].x = 60;
	expect([LOOKS[0].free.parts[0].x, lookOf(c)]).toEqual([3, undefined]);
	c.free.font = 'hand';
	applyLook(c, 'tile');
	expect([lookOf(c), c.free.font, c.free.mine.parts[0].x, c.free.mine.font]).toEqual(['tile', undefined, 60, 'hand']);
	applyLook(c, 'week');
	expect(c.free.mine.parts[0].x).toBe(60);
	applyMine(c);
	expect([c.free.parts[0].x, c.free.font, lookOf(c)]).toEqual([60, 'hand', undefined]);
});
it('„Standard“ stellt die Karte wieder her und vergisst die eigene Anordnung nicht', () => {
	const c: Config = { entity: 'weather.a' };
	applyLook(c, 'huge');
	c.free.parts[0].size = 200;
	applyStandard(c);
	expect([isFree(c), c.sky, c.free.mine.parts[0].size]).toEqual([false, undefined, 200]);
	applyMine(c);
	expect([isFree(c), c.free.parts[0].size]).toEqual([true, 200]);
	// Ein selbst gewählter Himmel bleibt
	const own: Config = { entity: 'weather.a', sky: 'still' };
	applyLook(own, 'horizon');
	applyStandard(own);
	expect(own.sky).toBe('still');
});
it('Größe und Platz bleiben in Grenzen', () => {
	const temp = { kind: 'temp', x: 0, y: 0, size: 80 } as Part;
	const line = { kind: 'line', x: 0, y: 0, size: 1 } as Part;
	expect([place(-20, 133.333), place(33.333, 50)]).toEqual([{ x: 0, y: 100 }, { x: 33.3, y: 50 }]);
	expect([resize(temp, 9999), resize(temp, -5), resize(line, 0), widen(200), widen(2)]).toEqual([largest(temp), smallest(temp), 1, 100, 10]);
});
it('rastet an der nächsten Linie ein', () => {
	expect(snap([10, 20, 30], [4, 50, 96, 21], 1.5)).toEqual({ by: 1, line: 21 });
	expect(snap([49, 60], [50, 60.4], 1.5)?.line).toBe(60.4);
	expect(snap([10, 20, 30], [50], 1.5)).toBeUndefined();
});
it('Halt wechseln lässt das Teil stehen', () => {
	expect([anchorAt(undefined, 20, 30), anchorAt('center', 20, 30), anchorAt('right', 20, 30)]).toEqual([20, 35, 50]);
});
it('je Teil erscheint kein Feld doppelt', () => {
	for (const kind of Object.keys(KINDS))
		for (const extra of [{}, { look: 'grid' }, { names: true }]) {
			const keys = partFields.filter((f) => !f.when || f.when({ kind, ...extra })).map((f) => f.key);
			expect(new Set(keys).size, kind).toBe(keys.length);
		}
});
it('alte Karten bleiben fest angeordnet, frei gestaltete zeigen nur passende Felder', () => {
	const def = cardDef('weather')!;
	const keys = (c: Config) => def.fields.filter((f) => !f.when || f.when(c)).map((f) => f.key);
	expect(keys({ entity: 'weather.a' })).toEqual(expect.arrayContaining(['forecast', 'days', 'symbol', 'clock', 'values']));
	const c: Config = { entity: 'weather.a' };
	applyLook(c, 'horizon');
	expect(keys(c)).toEqual(['entity', 'free', 'sky', 'dim']);
});
it('Gestaltung lässt sich auf eine andere Wetterkarte übertragen, Sensoren werden geprüft', () => {
	const from = { id: 'a', type: 'weather', config: { entity: 'weather.a' } as Config };
	applyLook(from.config, 'tile');
	from.config.free.parts.push({ kind: 'sensor', x: 5, y: 5, size: 12, entity: 'sensor.weg' });
	const to = { id: 'b', type: 'weather', config: { entity: 'weather.b' } as Config };
	const d = dashboard('d', 'D', [view('S', 'x', [row([column([from, to])])])]);
	const keys = lookKeys(cardDef('weather')!.fields);
	expect(keys).toContain('free');
	transferLook(d, d.views[0].rows[0].columns[0].cards[0], ['b'], { keys });
	const copy = d.views[0].rows[0].columns[0].cards[1].config;
	expect([copy.entity, copy.free.parts.length, copy.sky]).toEqual(['weather.b', LOOKS[1].free.parts.length + 1, 'live']);
	expect(findMissing(d, (id) => id.startsWith('weather.')).map((m) => m.id)).toEqual(['sensor.weg']);
});
