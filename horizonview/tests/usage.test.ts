import type { HassEntity } from 'home-assistant-js-websocket';
import { expect, it } from 'vitest';
import { costOf, findMeters, periodOf, pieces, shown, unitFor, viewOf, yearBefore, type Sums } from '../src/cards/usage/logic';

const T = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();
const now = T(2026, 12, 27, 12);
/** Jeden Tag gleich viel, im Vorjahr doppelt so viel */
const daily = (from: number): Sums => {
	const out: Sums = new Map();
	for (let d = new Date(from); d.getTime() <= now; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.set(d.getTime(), d.getTime() === T(2026, 12, 27) ? 0.5 : d.getFullYear() === 2026 ? 1 : 2);
	return out;
};

it('kennt Woche, Monat und Jahr samt Zeitumstellung', () => {
	expect(periodOf('week', now)).toEqual([T(2026, 12, 21), T(2026, 12, 28)]);
	expect(periodOf('month', now, 1)).toEqual([T(2026, 11, 1), T(2026, 12, 1)]);
	expect(periodOf('year', now, 1)).toEqual([T(2025, 1, 1), T(2026, 1, 1)]);
	const [a, b] = periodOf('day', T(2026, 10, 25, 9));
	expect(pieces('day', a, b).length).toBe((b - a) / 3_600_000);
	expect(pieces('month', T(2026, 10, 1), T(2026, 11, 1)).length).toBe(31);
	expect(new Date(yearBefore('day', T(2026, 12, 27))[0]).getDay()).toBe(new Date(now).getDay());
});
it('vergleicht einen laufenden Monat nur bis zum gleichen Tag', () => {
	const v = viewOf(daily(T(2024, 1, 1)), new Map(), 'month', now, 0);
	expect(v).toMatchObject({ total: 26.5, before: 53, against: 'year', running: true });
	expect(v.expected).toBeCloseTo(26.5 + (62 - 53) * 0.5, 5);
	expect(v.bars.length).toBe(31);
	expect(v.bars.at(-1)).toMatchObject({ future: true, value: undefined, before: 2 });
});
it('nimmt ohne Vorjahr den Zeitraum davor und sagt nichts, wenn auch der fehlt', () => {
	expect(viewOf(daily(T(2026, 10, 1)), new Map(), 'month', now, 0)).toMatchObject({ against: 'before', before: 26.5 });
	expect(viewOf(daily(T(2026, 11, 10)), new Map(), 'month', now, 0)).toMatchObject({ against: undefined, before: undefined });
	expect(viewOf(daily(T(2026, 11, 1)), new Map(), 'month', now, 0, 'year').before).toBeUndefined();
	// Ein halbes Jahr lässt sich nicht aufs Jahr hochrechnen, das hängt an der Heizung
	expect(viewOf(daily(T(2026, 6, 1)), new Map(), 'year', now, 0).expected).toBeUndefined();
});
it('vergleicht ein Jahr nach Datum und abgeschlossene Zeiträume ganz', () => {
	const days = daily(T(2024, 1, 1));
	expect(viewOf(days, new Map(), 'year', now, 0).before).toBeCloseTo(360 * 2 + 1, 5);
	expect(viewOf(days, new Map(), 'month', now, 1)).toMatchObject({ total: 30, before: 60, running: false, expected: undefined });
	expect(viewOf(new Map(), new Map(), 'month', now, 0).total).toBeUndefined();
});
it('zeigt den Tag in Stunden', () => {
	const hours: Sums = new Map();
	for (let h = 0; h < 36; h++) hours.set(T(2026, 12, 26) + h * 3_600_000, h < 24 ? 2 : 1);
	expect(viewOf(daily(T(2024, 1, 1)), hours, 'day', now, 0)).toMatchObject({ total: 12, before: 24, against: 'before' });
});
it('rechnet Kosten mit Grundgebühr, Gas über den Brennwert', () => {
	const [a, b] = periodOf('month', now, 1);
	expect(costOf({ kind: 'power', price: 30, base: 12 }, 100, 'kWh', a, b)).toBeCloseTo(42, 5);
	expect(costOf({ kind: 'gas', price: 10, factor: 11 }, 10, 'm³', a, b)).toBeCloseTo(11, 5);
	expect(costOf({ kind: 'gas', price: 10, factor: 11 }, 10, 'kWh', a, b)).toBeCloseTo(1, 5);
	expect(costOf({ kind: 'water', cubic: 5 }, 3, 'm³', a, b)).toBe(15);
	expect(costOf({ kind: 'power', base: 12 }, 0, 'kWh', T(2026, 1, 1), T(2027, 1, 1))).toBeCloseTo(144, 5);
	expect(costOf({ kind: 'water' }, 3, 'm³', a, b)).toBeUndefined();
});
it('zeigt wenig Wasser in Litern', () => {
	expect(shown(0.34, 'm³', 'water')).toEqual({ value: 340, unit: 'L', digits: 0 });
	expect(shown(0.34, 'm³', 'gas').unit).toBe('m³');
	expect([unitFor('L'), unitFor('Wh'), unitFor('gal')]).toEqual(['m³', 'kWh', 'gal']);
});
it('findet Hauszähler, aber keine Steckdosen', () => {
	const S = (id: string, cls: string, state_class = 'total_increasing') => ({ entity_id: `sensor.${id}`, state: '1', attributes: { friendly_name: id, device_class: cls, state_class } }) as unknown as HassEntity;
	const all = [S('waschmaschine_energie', 'energy'), S('solar_gesamt', 'energy'), S('stromzaehler_bezug', 'energy'), S('bezug_heute', 'energy'), S('wasseruhr', 'water'), S('gas_heute', 'gas'), S('durchfluss', 'water', 'measurement')];
	const found = (prefs?: any, list = all) => findMeters(list, () => undefined, prefs).map((m) => [m.kind, m.entity.slice(7)]);
	expect(found()).toEqual([['power', 'stromzaehler_bezug'], ['water', 'wasseruhr'], ['gas', 'gas_heute']]);
	expect(found({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.bezug_heute' }] })[0]).toEqual(['power', 'bezug_heute']);
	expect(found(undefined, [S('kaffee_energie', 'energy')])).toEqual([]);
});
