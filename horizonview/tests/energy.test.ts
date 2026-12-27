import { describe, expect, it, vi } from 'vitest';
import { cut, rank, reach, ringOf, yearly } from '../src/cards/costs/logic';
import type { Home } from '../src/cards/device';
import { baseLoad, colorFor, consumerIcon, DEVICE_COLORS, findConsumers, gridShare, kwhOf, mixPrice, parentOf } from '../src/cards/energy/consumers';
import { amounts } from '../src/cards/energy/consumers.svelte';
import { graphOf, place, related, sharesOf, type House, type Look, type Part } from '../src/cards/split/flows';
import { ha } from '../src/lib/ha/ha.svelte';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

/** Geräte mit Entitäten: [Kennung, Einheit, Plattform] */
type D = Record<string, { name: string; list: [id: string, unit?: string, platform?: string][] }>;
function home(devices: D, loose: [string, string][] = []): Home {
	const all = [...Object.entries(devices).flatMap(([device_id, d]) => d.list.map(([id, unit, platform]) => ({ id, unit, platform, device_id }))), ...loose.map(([id, unit]) => ({ id, unit, platform: 'template', device_id: null }))];
	return {
		ids: all.map((x) => x.id),
		entry: (id) => {
			const x = all.find((o) => o.id === id);
			return x && { entity_id: id, device_id: x.device_id, platform: x.platform ?? 'shelly' };
		},
		state: (id) => {
			const x = all.find((o) => o.id === id);
			return x && ({ entity_id: id, state: '1', attributes: { unit_of_measurement: x.unit, state_class: x.unit?.endsWith('Wh') ? 'total_increasing' : 'measurement' } } as any);
		},
		device: (id) => devices[id] && { id, name: devices[id].name }
	};
}

describe('Verbraucher finden', () => {
	it('fasst Heizen und Kühlen zusammen und nimmt den Zähler fürs ganze Jahr', () => {
		const list = ['taglicher', 'wochentlicher', 'monatlicher', 'jahrlicher'].flatMap((s) => ['heizung', 'kuhlung'].map((k): [string, string, string] => [`sensor.klima_${s}_stromverbrauch_${k}`, 'kWh', 'daikin_onecta']));
		expect(findConsumers(home({ a: { name: 'Klima oben', list } }))).toEqual([{ entity: 'sensor.klima_jahrlicher_stromverbrauch_heizung', more: ['sensor.klima_jahrlicher_stromverbrauch_kuhlung'] }]);
	});
	it('eine Steckdose mit vielen Werten ist ein Gerät', () => {
		const list: [string, string][] = [['sensor.tv_energy_yesterday', 'kWh'], ['sensor.tv_energy_today', 'kWh'], ['sensor.tv_energy_total', 'kWh'], ['sensor.tv_power', 'W'], ['sensor.tv_apparent_power', 'VA'], ['sensor.tv_energy_returned', 'kWh']];
		expect(findConsumers(home({ a: { name: 'TV', list } }))).toEqual([{ entity: 'sensor.tv_energy_total', power: 'sensor.tv_power' }]);
	});
	it('lässt Haus, Solar, Akku, Anbieter und Rollos weg, die Wallbox daneben bleibt', () => {
		const found = findConsumers(
			home(
				{
					box: { name: 'Box', list: [['sensor.x_site_data_energy_consumption_total_day', 'kWh'], ['sensor.x_power_consumption_total', 'W']] },
					inv: { name: 'Wechselrichter', list: [['sensor.x_energy', 'kWh']] }, bat: { name: 'Speicher', list: [['sensor.x_battery_energy_charge_day', 'kWh']] },
					tib: { name: 'Home', list: [['sensor.home_leistung', 'W', 'tibber']] }, roll: { name: 'Rollo', list: [['sensor.rollo_energie', 'kWh'], ['cover.rollo']] },
					wall: { name: 'Wallbox', list: [['sensor.x_wallbox_energy_connector_1_charged_total', 'kWh'], ['sensor.x_wallbox_energy_connector_1_charged_total_raw', 'kWh'], ['sensor.x_wallbox_power_connector_1_charging', 'W'], ['sensor.x_wallbox_power_connector_1_offered', 'W']] },
					mess: { name: 'Stromsensor', list: [['sensor.x_powersensor_power_ac_phase_a', 'W'], ['sensor.x_ac_total', 'W']] }, em: { name: 'Zähler 3', list: [['sensor.em_phase_a_power', 'W']] },
					nur: { name: 'Lampe', list: [['sensor.lampe_leistung', 'W']] }
				},
				[['sensor.solar_erzeugung_heute', 'kWh'], ['sensor.pool_energie', 'kWh'], ['sensor.pool_leistung', 'W']]
			),
			undefined,
			['sensor.x_power_consumption_total']
		);
		expect(found).toEqual([{ entity: 'sensor.x_wallbox_energy_connector_1_charged_total', power: 'sensor.x_wallbox_power_connector_1_charging' }, { entity: 'sensor.lampe_leistung' }, { entity: 'sensor.pool_energie' }]);
	});
	it('das Energie-Dashboard geht vor, samt Verschachtelung', () => {
		const h = home({ a: { name: 'A', list: [['sensor.a_energy', 'kWh'], ['sensor.a_power', 'W']] }, b: { name: 'B', list: [['sensor.b_energy', 'kWh']] } });
		expect(findConsumers(h, { device_consumption: [{ stat_consumption: 'sensor.a_energy', name: 'Büro' }, { stat_consumption: 'ext:pc', included_in_stat: 'sensor.a_energy' }] })).toEqual([{ entity: 'sensor.a_energy', power: 'sensor.a_power', name: 'Büro' }, { entity: 'ext:pc', inside: 'sensor.a_energy' }]);
	});
	it('Symbol und Farbe', () => {
		expect([consumerIcon('Waschmaschine'), consumerIcon('DaikinAP22179'), consumerIcon('Dose 3')]).toEqual(['mdi:washing-machine', 'mdi:air-conditioner', 'mdi:power-socket-de']);
		expect([colorFor({}, 9), colorFor({ color: '#fff' }, 0)]).toEqual([DEVICE_COLORS[1], '#fff']);
	});
	it('„Hängt hinter“ ohne Kreis und nur, wenn das andere da ist', () => {
		const [a, b, c] = [{ entity: 'a', inside: ['x', 'b'] }, { entity: 'b' }, { entity: 'c', inside: 'weg' }];
		expect([parentOf(a, [a, b, c]), parentOf(c, [a, b, c])]).toEqual([b, undefined]);
		const loop = { entity: 'b', inside: 'a' };
		expect(parentOf(a, [a, loop])).toBeUndefined();
	});
});

describe('Rechnen', () => {
	it('kWh aus Zähler oder Leistung, ohne Aussetzer', () => {
		expect([kwhOf({ start: 0, change: 1.5 }, 1), kwhOf({ start: 0, change: -900 }, 1), kwhOf({ start: 0, change: 99_999 }, 24), kwhOf({ start: 0, mean: 120 }, 24), kwhOf({ start: 0 }, 1)]).toEqual([1.5, 0, 0, 2.88, undefined]);
	});
	it('eigener Strom kostet nichts oder die Vergütung', () => {
		expect([mixPrice(30, 0.5, undefined), mixPrice(30, 0.5, 'free'), mixPrice(30, 0.5, 'feed', 8), mixPrice(30, undefined, 'free'), mixPrice(undefined, 0.5, 'free')]).toEqual([30, 15, 19, 30, undefined]);
		expect([gridShare({ home: 10, gridIn: 4 }), gridShare({ home: 5, gridIn: 9 }), gridShare({ home: 0, gridIn: 1 }), gridShare(undefined)]).toEqual([0.4, 1, undefined, undefined]);
	});
	it('Dauerverbrauch erst nach einem Tag', () => {
		expect(baseLoad(Array.from({ length: 100 }, (_, i) => ({ start: i, mean: i < 80 ? 4 : 900 })))).toBe(4);
		expect(baseLoad([{ start: 0, mean: 4 }])).toBeUndefined();
		expect(yearly(10, 30)).toBeCloseTo(26.28);
	});
	it('jede Stunde mit ihrem Preis, heute aus den fünf Minuten', async () => {
		const today = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
		const yesterday = new Date(new Date(today).setDate(new Date(today).getDate() - 1)).getTime();
		const asked: any[] = [];
		vi.spyOn(ha, 'send').mockImplementation(async (m: any) => {
			asked.push(m.period);
			if (m.period === '5minute') return { 'sensor.w': [{ start: today, change: 0.5 }], 'sensor.p': [{ start: today, mean: 0.4 }] } as any;
			return { 'sensor.w': [{ start: yesterday, change: 1 }, { start: yesterday + 3_600_000, change: 2 }], 'sensor.p': [{ start: yesterday, mean: 0.1 }, { start: yesterday + 3_600_000, mean: 0.5 }] } as any;
		});
		vi.spyOn(ha, 'get').mockImplementation((id) => (id === 'sensor.p' ? ({ entity_id: id, state: '0.2', attributes: { unit_of_measurement: '€/kWh' } } as any) : undefined));
		const got = (await amounts([{ entity: 'sensor.w' }], { priceNow: 'sensor.p' }, yesterday, today + 86_400_000, yesterday)).get('sensor.w')!;
		expect(asked.sort()).toEqual(['5minute', 'hour']);
		expect([...got.days]).toEqual([[yesterday, 3], [today, 0.5]]);
		expect([...got.cost.values()].map((v) => Math.round(v * 100) / 100)).toEqual([0.1, 1, 0.2]);
	});
});

describe('Rangliste', () => {
	const now = new Date(2026, 11, 20, 12).getTime();
	const day = (d: number, m = 11) => new Date(2026, m, d).getTime();
	const amount = (kwh: number, cost: number, before: number) => ({ days: new Map([[day(1, 10), before], [day(5), kwh]]), hours: new Map(), cost: new Map([[day(5), cost], [day(5, 10), 99]]) });
	const items = [{ entity: 'a' }, { entity: 'b' }, { entity: 'c', inside: 'b' }, { entity: 'd' }];
	const got = new Map([['a', amount(1, 3, 2)], ['b', amount(9, 2, 9)], ['c', amount(4, 1, 4)]]);
	it('nach Kosten, Untergeordnetes zählt nur einmal', () => {
		const r = rank(items, got, 'month', now);
		expect(r.list.map((e) => e.item.entity)).toEqual(['a', 'b', 'c', 'd']);
		expect([r.cost, r.kwh, r.list[0].change, r.list[0].share, r.list[2].inside]).toEqual([5, 10, -50, 0.6, 'b']);
		expect([cut(r.list, 2).rest.length, cut(r.list, 9).shown.length, cut(r.list, 9, true).shown.length]).toEqual([1, 3, 4]);
	});
	it('Zeiträume und Genauigkeit', () => {
		expect(reach('month', now)).toEqual({ from: day(1, 10), to: new Date(2027, 0, 1).getTime(), fine: day(1) });
		expect([reach('day', now).fine, reach('year', now).fine]).toEqual([day(19), Infinity]);
	});
	it('Ring schließt sich', () => {
		const r = ringOf([{ key: 'a', value: 3, color: '' }, { key: 'x', value: 0, color: '' }, { key: 'b', value: 1, color: '' }]);
		expect(r.map((x) => [x.key, x.from, x.length])).toEqual([['a', 0, 74], ['b', 75, 24]]);
		expect(ringOf([{ key: 'a', value: 2, color: '' }])[0].length).toBe(100);
	});
});

describe('Stromverteilung', () => {
	const look: Look = { names: { solar: 'S', grid: 'N', battery: 'A', home: 'H', charge: 'L', feed: 'E', rest: 'R', others: (n) => `${n} w`, unknown: '?' }, colors: { solar: 's', grid: 'g', battery: 'b', home: 'h' }, max: 8, least: 0.01 };
	const P = (key: string, value: number, more: Partial<Part> = {}): Part => ({ key, label: key, value, color: key, icon: '', ...more });
	const house: House = { solar: 10, gridIn: 4, gridOut: 3, batteryIn: 2, batteryOut: 1, home: 10 };
	/** Bei jedem Punkt fließt so viel hinein wie hinaus, außer ganz außen */
	const balanced = (g: ReturnType<typeof graphOf>) => {
		for (const p of g.points) {
			const [into, out] = (['to', 'from'] as const).map((s) => g.links.filter((l) => l[s] === p.key).reduce((a, l) => a + l.value, 0));
			if (into && out) expect(out, p.key).toBeCloseTo(into, 6);
			expect(Math.max(into, out), p.key).toBeCloseTo(p.value, 6);
		}
	};
	const value = (g: ReturnType<typeof graphOf>, key: string) => g.points.find((p) => p.key === key)?.value;
	it('Sonne lädt zuerst den Akku, speist dann ein, der Rest geht ins Haus', () => {
		expect(sharesOf(house)).toEqual({ home: { solar: 5, battery: 1, grid: 4 }, solarBattery: 2, gridBattery: 0, solarFeed: 3, batteryFeed: 0 });
		expect(sharesOf({ gridIn: 5, batteryIn: 2 })).toMatchObject({ home: { grid: 3 }, gridBattery: 2 });
	});
	it('geht auf, mit und ohne Räume', () => {
		const parts = [P('a', 3, { room: 'k' }), P('b', 2, { room: 'w' }), P('c', 1), P('d', 0.5, { room: 'k' })];
		for (const rooms of [undefined, new Map([['k', 'Küche'], ['w', 'Wohnen']])]) {
			const g = graphOf(house, parts, { ...look, rooms });
			balanced(g);
			expect([g.home, value(g, 'rest'), value(g, 'feed'), value(g, 'charge')]).toEqual([10, 3.5, 3, 2]);
			if (rooms) expect(value(g, 'room:k')).toBe(3.5);
		}
	});
	it('kleine Geräte zusammen, Summe bleibt', () => {
		const g = graphOf(house, [5, 1, 0.5, 0.3].map((v, i) => P(`p${i}`, v)), { ...look, max: 3 });
		balanced(g);
		expect(g.points.find((p) => p.key === 'others')).toMatchObject({ label: '2 w', value: 0.8, names: 'p2, p3' });
	});
	it('Steckdosenleiste zeigt nur, was sie selbst braucht', () => {
		const g = graphOf({}, [P('leiste', 3), P('tv', 2, { parent: 'leiste' }), P('pc', 1, { parent: 'fehlt' })], look);
		balanced(g);
		expect([g.home, value(g, 'leiste'), value(g, 'tv'), value(g, 'rest')]).toEqual([4, 1, 2, undefined]);
	});
	it('kleine Lücken verteilt, große sind eine andere Quelle, Geräte über dem Hauszähler sprengen nichts', () => {
		const small = graphOf({ gridIn: 9.5, home: 10 }, [], look);
		expect([small.links.find((l) => l.from === 'grid')!.value, value(small, 'unknown')]).toEqual([10, undefined]);
		const big = graphOf({ gridIn: 5, home: 10 }, [], look);
		balanced(big);
		expect(value(big, 'unknown')).toBe(5);
		expect(graphOf({ gridIn: 5, home: 5 }, [P('a', 6)], look).home).toBe(6);
	});
	it('ohne jeden Wert bleibt es leer', () => expect(graphOf({}, [P('a', 0)], look).points).toEqual([]));
	it('Anordnung: gleicher Maßstab, nichts überlappt oder ragt hinaus', () => {
		const g = graphOf(house, Array.from({ length: 8 }, (_, i) => P(`p${i}`, 4 / (i + 1) ** 2)), look);
		for (const [w, h] of [[320, 260], [900, 400]]) {
			const { points, bands } = place(g.points, g.links, w, h, 120);
			for (const c of [0, 1, 2]) {
				const list = points.filter((p) => p.column === c).sort((a, b) => a.y - b.y);
				expect(list[0].y).toBeGreaterThanOrEqual(-0.1);
				expect(Math.max(...list.map((p) => p.mid + p.slot / 2))).toBeLessThanOrEqual(h + 0.1);
				for (let i = 1; i < list.length; i++) expect(list[i].mid - list[i].slot / 2).toBeGreaterThan(list[i - 1].mid + list[i - 1].slot / 2);
			}
			const scale = bands.filter((b) => b.width > 1).map((b) => b.width / b.value);
			expect(Math.max(...scale)).toBeCloseTo(Math.min(...scale), 6);
		}
		expect(place(g.points, g.links, 0, 0, 100).points).toEqual([]);
	});
	it('hebt nur den eigenen Weg hervor', () => {
		const links = [{ from: 'solar', to: 'home' }, { from: 'home', to: 'a' }, { from: 'home', to: 'b' }];
		expect([...related('a', links)].sort()).toEqual(['a', 'home', 'solar']);
	});
});
