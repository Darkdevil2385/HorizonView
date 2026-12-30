import { describe, expect, it } from 'vitest';
import { applianceState, minutesLeft, optionName, running } from '../src/cards/appliance/logic';
import { active, groundFor, tapAction } from '../src/cards/buttons/logic';
import { stateText } from '../src/lib/ha/format';
import { ruleColor } from '../src/lib/rules';
import { calendarsOf, monthDays, onDay, ownerOf, toEvents } from '../src/cards/calendar/events';
import { balance, selfShare } from '../src/cards/energy/logic';
import { activeSource, appOf } from '../src/cards/media/apps';
import { atHome, distanceKm, travelMinutes } from '../src/cards/presence/logic';
import { cheapestWindow, sensorSlots } from '../src/cards/price/logic';
import { detectVehicle } from '../src/cards/vehicle/profiles';
import { defaultTypes, nextPickups, whenText } from '../src/cards/waste/logic';
import { card, column, dashboard, findCard, move, moveToView, removeCard, row, slug, view } from '../src/lib/layout/tree';

const e = (id: string, state: string, attributes = {}): any => ({ entity_id: id, state, attributes });
const get = (...list: any[]) => (id?: string) => list.find((x) => x.entity_id === id);

describe('Knöpfe', () => {
	const rules = [{ below: 0.2, color: 'grün' }, { below: 0.39, color: 'gelb' }, { above: 0.389, color: 'rot' }];
	it('nimmt die erste passende Regel', () => {
		const color = (v: string) => ruleColor(rules, get(e('sensor.p', v)), 'sensor.p');
		expect(['0.1', '0.3', '0.5', 'unavailable'].map(color)).toEqual(['grün', 'gelb', 'rot', undefined]);
	});
	it('schaltet Lampen und zeigt bei Sensoren Details', () => {
		expect(tapAction({ entity: 'light.a' }).type).toBe('toggle');
		expect(tapAction({ entity: 'sensor.a' }).type).toBe('details');
		expect(tapAction({}).type).toBe('none');
	});
	it('leuchtet bei der offenen App', () => {
		const tv = e('media_player.tv', 'on', { app_id: 'com.netflix.ninja' });
		expect(active({ app: 'com.netflix.ninja', player: 'media_player.tv' }, get(tv))).toBe(true);
		expect(active({ app: 'de.sky.online', player: 'media_player.tv' }, get(tv))).toBe(false);
	});
});

describe('Energie', () => {
	it('berechnet den Verbrauch, wenn kein Sensor da ist', () => {
		expect(balance({ solar: 2000, battery: 500, gridIn: 0, gridOut: 300 }).home).toBe(1200);
	});
	it('dreht das Vorzeichen des Akkus', () => {
		expect(balance({ battery: 500 }, true).battery).toBe(-500);
	});
	it('liest Einspeisung aus einem Sensor mit Vorzeichen', () => {
		expect(balance({ gridIn: -400 }).grid).toBe(-400);
	});
	it('kennt den eigenen Anteil', () => {
		expect(selfShare({ home: 1000, grid: 250 })).toBe(75);
		expect(selfShare({ home: 1000, grid: -500 })).toBe(100);
		expect(selfShare({ home: 0, grid: 0 })).toBeUndefined();
	});
});

describe('Kalender und Müll', () => {
	const events = toEvents({
		'calendar.a': { events: [{ start: '2026-12-24', end: '2026-12-25', summary: 'Papier' }, { start: '2026-12-24T18:00:00', end: '2026-12-24T20:00:00', summary: 'Essen' }] },
		'calendar.b': { events: [{ start: '2026-12-24T18:00:00', end: '2026-12-24T20:00:00', summary: 'Essen' }] }
	});
	it('zeigt denselben Termin aus zwei Kalendern einmal', () => {
		expect(events.map((x) => x.summary)).toEqual(['Papier', 'Essen']);
	});
	it('die Person gibt die Farbe, nicht der Familienkalender', () => {
		const at = (...summary: string[]) => ({ events: summary.map((s) => ({ start: '2026-12-24', end: '2026-12-25', summary: s })) });
		// Home Assistant antwortet in beliebiger Reihenfolge
		const got = toEvents({ 'calendar.familie': at('Zahnarzt', 'Urlaub', 'Müll', 'Sport'), 'calendar.ben': at('Sport', 'Urlaub'), 'calendar.anna': at('Zahnarzt', 'Urlaub') });
		const owners = (calendars: any[]) => Object.fromEntries(got.map((x) => [x.summary, ownerOf(x, calendarsOf({ calendars })).split('.')[1]]));
		const want = { Zahnarzt: 'anna', Urlaub: 'familie', Müll: 'familie', Sport: 'ben' };
		const [f, a, b] = ['familie', 'anna', 'ben'].map((x) => ({ entity: `calendar.${x}` }));
		expect(owners([f, a, b])).toEqual(want);
		expect(owners([b, { ...a, color: '#00bcd4' }, { ...f, color: '#ff0000' }])).toEqual(want);
		const other = got.map((x) => ({ ...x, calendars: x.calendars.map((c) => c.replace('familie', 'zuhause')) }));
		const set = calendarsOf({ calendars: [{ entity: 'calendar.zuhause' }, { ...a, color: '#00bcd4' }, { ...b, color: '#e91e63' }] });
		expect(other.map((x) => ownerOf(x, set))).toEqual(got.map((x) => `calendar.${want[x.summary as 'Müll'].replace('familie', 'zuhause')}`));
	});
	it('ohne eigene Farbe keine, die einer gewählten ähnelt', () => {
		const colors = (...list: (string | undefined)[]) => calendarsOf({ calendars: list.map((color, i) => ({ entity: `calendar.k${i}`, color })) }).map((c) => c.color);
		expect(colors(undefined, undefined)).toEqual(['#e874b4', '#6aa8ff']);
		expect(colors(undefined, '#00bcd4', '#e91e63')[0]).not.toBe('#e874b4');
	});
	it('zählt ganztägige Termine nur an ihrem Tag', () => {
		expect([23, 24, 25].map((d) => onDay(events[0], new Date(2026, 11, d)))).toEqual([false, true, false]);
	});
	it('beginnt den Monat am Montag', () => {
		const days = monthDays(2026, 11);
		expect(days[0]).toEqual(new Date(2026, 10, 30));
		expect(days.length % 7).toBe(0);
	});
	it('wertet die Abholung nach der Uhrzeit als erledigt', () => {
		const types = [{ name: 'Papier' }];
		expect(nextPickups(events, types, '10:00', new Date(2026, 11, 24, 9))[0].days).toBe(0);
		expect(nextPickups(events, types, '10:00', new Date(2026, 11, 24, 10))[0].days).toBeUndefined();
	});
	it('nennt bei der Abholung die Tage und nach Wunsch den Wochentag', () => {
		const now = new Date(2026, 11, 30, 9);
		const all = (weekday?: string | number) => [0, 1, 2, 3, 6, 7, 23].map((d) => whenText(new Date(2026, 11, 30 + d), now, weekday));
		const days = ['Heute', 'Morgen', 'in 2 Tagen', 'in 3 Tagen', 'in 6 Tagen', 'in 7 Tagen', 'in 23 Tagen'];
		for (const off of [undefined, '', 0, 'x']) expect(all(off)).toEqual(days);
		expect(all('3')).toEqual(['Heute', 'Morgen', 'Freitag', 'Samstag', ...days.slice(4)]);
		expect(all(6)).toEqual(['Heute', 'Morgen', 'Freitag', 'Samstag', 'Dienstag', ...days.slice(5)]);
		expect(all('all').slice(4)).toEqual(['Dienstag', expect.stringContaining('6. Jan'), expect.stringContaining('22. Jan')]);
	});
});

describe('Geräte', () => {
	it('liest Restzeiten in jeder Schreibweise', () => {
		expect(minutesLeft(e('a', '1:20'))).toBe(80);
		expect(minutesLeft(e('a', '5400', { unit_of_measurement: 's' }))).toBe(90);
		expect(minutesLeft(e('a', '2026-01-01T12:30:00Z'), Date.parse('2026-01-01T12:00:00Z'))).toBe(30);
		expect(minutesLeft(e('a', 'unavailable'))).toBeUndefined();
	});
	it('übersetzt Zustände und Programme', () => {
		expect([applianceState('actionrequired'), running('run'), running('ready')]).toEqual(['Aktion nötig', true, false]);
		expect(optionName('laundry_care_washer_enum_type_temperature_g_c_40')).toBe('40 °C');
		expect(optionName('Kurz 15')).toBe('Kurz 15');
	});
	it('erkennt das Auto an seinem Schloss', () => {
		const ids = ['lock.audi_a3_door_lock', 'sensor.audi_a3_mileage', 'binary_sensor.cupra_leon_door_lock_status', 'sensor.cupra_leon_odometer_in_kilometers'];
		expect(detectVehicle(ids, 'audi')).toMatchObject({ lock: 'lock.audi_a3_door_lock', odometer: 'sensor.audi_a3_mileage' });
		expect(detectVehicle(ids, 'weconnect').lock).toBe('binary_sensor.cupra_leon_door_lock_status');
	});
	it('bevorzugt die laufende Quelle', () => {
		expect(activeSource([{ entity: 'a', state: 'on' }, { entity: 'b', state: 'playing' }])).toMatchObject({ entity: 'b' });
		expect(appOf({ app_id: 'com.netflix.ninja' })?.name).toBe('Netflix');
		expect(appOf({ app_name: 'com.irgend.was' })).toBeUndefined();
	});
	it('rechnet Entfernung und Fahrzeit', () => {
		const home = e('zone.home', '0', { latitude: 52.52, longitude: 13.405, radius: 100 });
		const near = e('p', 'not_home', { latitude: 52.5201, longitude: 13.405 });
		const far = e('p', 'not_home', { latitude: 52.62, longitude: 13.405 });
		expect(atHome(home, near)).toBe(true);
		expect(distanceKm(home, far)).toBeCloseTo(11.1, 1);
		expect(travelMinutes(e('s', '0.5', { unit_of_measurement: 'h' }), 11)).toBe(30);
		expect(travelMinutes(undefined, 25, 50)).toBe(30);
	});
	it('findet die günstigsten Stunden', () => {
		const start = Date.parse('2026-01-01T00:00:00Z');
		const raw_today = [30, 20, 10, 12, 40].map((p, i) => ({ start: new Date(start + i * 3_600_000).toISOString(), value: p / 100 }));
		const best = cheapestWindow(sensorSlots({ attributes: { raw_today, unit_of_measurement: '€/kWh' } }), 2, start)!;
		expect([best.start - start, best.average]).toEqual([2 * 3_600_000, 11]);
	});
});

describe('Aufbau', () => {
	const make = () => {
		const [a, b] = [card('text'), card('text')];
		return { a, b, dash: dashboard('x', 'X', [view('1', 'i', [row([column([a, b])])]), view('2', 'i')]) };
	};
	it('verschiebt eine Karte auf eine leere Seite', () => {
		const { a, dash } = make();
		moveToView(dash, a.id, dash.views[1].id);
		expect(findCard(dash, a.id)?.view.name).toBe('2');
		expect(dash.views[0].rows[0].columns[0].cards).toHaveLength(1);
	});
	it('entfernt nur die gemeinte Karte', () => {
		const { a, b, dash } = make();
		removeCard(dash, a.id);
		expect(findCard(dash, a.id)).toBeUndefined();
		expect(findCard(dash, b.id)).toBeDefined();
	});
	it('verschiebt nicht über den Rand', () => {
		const list = [1, 2, 3];
		move(list, 0, -1);
		move(list, 0, 2);
		expect(list).toEqual([2, 3, 1]);
	});
	it('macht Namen zu eindeutigen Kürzeln', () => {
		expect(slug('Küche oben')).toBe('kueche-oben');
		expect(slug('Web', ['web'])).toBe('web-2');
	});
});

it('zeigt lange Zeiten und Wallbox-Zustände verständlich', () => {
	const text = (state: string, unit?: string) => stateText({ entity_id: 'sensor.x', state, attributes: { unit_of_measurement: unit } } as never);
	expect([text('465788', 's'), text('9000', 's'), text('90', 's'), text('Charging'), text('Fast')]).toEqual(['5,4 Tage', '2 Std 30 Min', '90 s', 'Lädt', 'Fast']);
});

it('wählt den Grund passend zum Logo', () => {
	const px = (r: number, g: number, b: number, a = 255) => [r, g, b, a];
	expect(groundFor([...px(0, 0, 0), ...px(120, 90, 240), ...px(0, 0, 0, 0)])).toBe('light');
	expect(groundFor([...px(255, 255, 255), ...px(0, 0, 0, 0)])).toBe('dark');
	expect(groundFor([...px(26, 152, 255), ...px(0, 0, 0, 0)])).toBe('');
});

it('Müll: eine neue Tonne ohne Namen stört nicht und nimmt keinen fremden Termin', () => {
	const now = new Date(2026, 11, 24, 8, 0);
	const events = [{ summary: 'Biotonne', start: new Date(2026, 11, 26) }] as any;
	expect(nextPickups(events, [{} as any, { name: 'Bio' } as any], '10:00', now).map((x) => x.days)).toEqual([2, undefined]);
});

it('Tonnen: mehrere Wörter mit Komma, übliche Tonnen auch in anderen Sprachen', async () => {
	const now = new Date(2026, 11, 24, 9);
	const on = (summary: string, day: number) => ({ summary, start: new Date(2026, 11, day), end: new Date(2026, 11, day + 1), allDay: true }) as any;
	expect(nextPickups([on('Grünschnitt', 26)], [{ name: 'Garten', match: 'Laub, grün' }], '10:00', now)[0].days).toBe(2);
	expect(nextPickups([on('Grünschnitt', 26)], [{ name: 'Garten', match: ' , ' }], '10:00', now)[0].days).toBeUndefined();
	const { setLanguage } = await import('../src/lib/i18n');
	const { EN } = (await import('../src/lib/en')) as any;
	expect(defaultTypes().map((x) => [x.name, x.match])).toContainEqual(['Restmüll', 'Rest']);
	setLanguage('en', EN ?? { Restmüll: 'General waste' });
	try {
		expect(defaultTypes()[0].name).toBe('General waste');
		for (const word of ['Restmüll', 'Residual waste', 'General Waste Collection']) expect(nextPickups([on(word, 27)], defaultTypes(), '10:00', now)[0]).toMatchObject({ days: 3, type: { name: 'General waste' } });
	} finally {
		setLanguage('de');
	}
});
