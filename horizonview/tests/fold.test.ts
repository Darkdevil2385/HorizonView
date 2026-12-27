import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Row } from '../src/lib/types';

const row = (fold?: Row['fold'], title: string | undefined = 'Klima', id = 'r1'): Row => ({ id, title, fold, columns: [] });
const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
/** Wie nach dem Neuladen der Seite */
async function fresh() {
	vi.resetModules();
	return (await import('../src/lib/fold.svelte')).folds;
}

describe('Bereiche auf- und zuklappen', () => {
	beforeEach(() => store.clear());
	it('ohne Einstellung oder ohne Überschrift immer offen', async () => {
		const f = await fresh();
		expect([f.open(row(), true), f.open(row('shut', ''), true), f.can(row('shut', ''))]).toEqual([true, true, false]);
	});
	it('fängt so an wie eingestellt', async () => {
		const f = await fresh();
		const at = (fold: Row['fold']) => [f.open(row(fold), false), f.open(row(fold), true)];
		expect([at('open'), at('shut'), at('phone')]).toEqual([[true, true], [false, false], [true, false]]);
	});
	it('merkt sich den Tipp auch nach dem Neuladen, bis die Einstellung sich ändert', async () => {
		(await fresh()).flip(row('shut'), false);
		const f = await fresh();
		expect([f.open(row('shut'), false), f.open(row('shut', 'Licht', 'r2'), false)]).toEqual([true, false]);
		f.flip(row('shut'), false);
		expect(f.open(row('shut'), false)).toBe(false);
		f.forget('r1');
		expect(f.open(row('open'), false)).toBe(true);
	});
	it('kaputter Speicher stört nicht', async () => {
		store.set('horizonview-fold', '{');
		expect((await fresh()).open(row('open'), false)).toBe(true);
		store.set('horizonview-fold', 'null');
		expect((await fresh()).open(row('open'), false)).toBe(true);
	});
});
