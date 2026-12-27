import { describe, expect, it, vi } from 'vitest';
import { cards } from '../src/cards';
import { iso } from '../src/cards/calendar/events';
import { dishIcon, daysOf, favourites, shopping, slotsOf } from '../src/cards/meals/plan';
import { countdown } from '../src/cards/routine/countdown';
import { bringOf, HOURS, isoWeek, joined, lessonsOf, nextHour, schoolDay, subjectLook, turnOf } from '../src/cards/timetable/lessons';
import type { Meal, Tick } from '../src/lib/family/family';
import { kidOptions, kidsOf } from '../src/lib/family/kids';
import { listOf, pointsPerDay, taskIcon, todosOf } from '../src/lib/family/tasks';
import type { Config } from '../src/lib/types';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const kids = kidsOf({ kids: [{ name: 'Mia' }, { name: 'Ben' }, { name: 'Mia' }, {}] });
const MONDAY = new Date(2026, 11, 28, 15);
const at = (day: number, h = 15, m = 0) => new Date(2026, 11, 28 + day, h, m);
const todo = (items: Config[], now = MONDAY, ticks: Tick[] = []) => todosOf(items, kids, ticks, 'L', now, (x) => x.points ?? 0);
const names = (items: Config[], now = MONDAY, ticks: Tick[] = []) => todo(items, now, ticks).map((r) => r.tasks.map((x) => (x.done ? `(${x.name})` : x.name)));
const tick = (who: string, task: string, day: string, points = 0): Tick => ({ list: 'L', who, task, day, points, at: MONDAY.getTime() });

describe('Kinder', () => {
	it('jedes nur einmal, ohne Namen gar nicht, mit fester Farbe', () => {
		expect(kids.map((k) => k.key)).toEqual(['Mia', 'Ben']);
		const all = [{ name: 'Mia' }, { name: 'Ben' }];
		expect(kidsOf({ kids: [all[1]], siblings: all })).toEqual([kids[1]]);
		expect(kidOptions({}, { kids: all })).toEqual([['Mia', 'Mia'], ['Ben', 'Ben']]);
	});
	it('Name der Liste: eigener, sonst die Überschrift', () => {
		expect([listOf({ board: 'A', title: 'B' }, 'c'), listOf({ title: ' B ' }, 'c'), listOf({}, 'c')]).toEqual(['A', 'B', 'c']);
	});
});

describe('Aufgaben', () => {
	it('nach Tag und Kind', () => {
		const items = [{ name: 'Alle' }, { name: 'Nur Ben', who: ['Ben'] }, { name: 'Dienstag', days: ['1'] }, { name: 'Alter Name', who: ['Max'] }, { name: ' ' }, { name: 'Alle' }];
		expect(names(items)).toEqual([['Alle', 'Alter Name'], ['Alle', 'Nur Ben', 'Alter Name']]);
		expect(names(items, at(1))[0]).toEqual(['Alle', 'Dienstag', 'Alter Name']);
	});
	it('reihum wechselt täglich oder jede Woche, auch über Neujahr', () => {
		const who = (turn: string, day: number) => names([{ name: 'x', turn }], at(day)).findIndex((r) => r.length);
		expect([0, 1, 2, 3, 4, 5].map((d) => who('day', d)).join('')).toMatch(/^(01){3}$|^(10){3}$/);
		const weeks = [0, 6, 7, 13, 14].map((d) => who('week', d));
		expect([weeks[0] === weeks[1], weeks[1] !== weeks[2], weeks[2] === weeks[3], weeks[4] === weeks[0]]).toEqual([true, true, true, true]);
	});
	it('wer zuerst kommt: Bei den anderen verschwindet die Aufgabe', () => {
		const items = [{ name: 'Katze', turn: 'one' }];
		expect(names(items)).toEqual([['Katze'], ['Katze']]);
		expect(names(items, MONDAY, [tick('Ben', 'Katze', '2026-12-28')])).toEqual([[], ['(Katze)']]);
		expect(names(items, at(1), [tick('Ben', 'Katze', '2026-12-28')])).toEqual([['Katze'], ['Katze']]);
	});
	it('einmal pro Woche bleibt bis Sonntag abgehakt', () => {
		const items = [{ name: 'Bad', every: 'week' }];
		const done = [tick('Mia', 'Bad', '2026-12-28')];
		expect([names(items, at(6), done)[0], names(items, at(7), done)[0]]).toEqual([['(Bad)'], ['Bad']]);
		expect(todo(items, at(3))[0].tasks[0].day).toBe('2026-12-28');
	});
	it('Punkte je Tag und Symbole', () => {
		expect(pointsPerDay([tick('Mia', 'a', 'x', 3), tick('Mia', 'b', 'x', 4), tick('Ben', 'a', 'x', 9)], 'Mia', at(1)).map((d) => d.points)).toEqual([0, 0, 0, 0, 0, 7, 0]);
		expect([taskIcon({ name: 'Zähne putzen' }), taskIcon({ name: 'xyz' }), taskIcon({ name: 'x', icon: 'mdi:cat' })]).toEqual(['mdi:toothbrush', 'mdi:star-circle', 'mdi:cat']);
	});
});

it('Checkliste zählt bis zum Losgehen', () => {
	const c = { until: '07:40' };
	expect([at(0, 6, 54), at(0, 6, 55), at(0, 7, 31), at(0, 7, 38), at(0, 7, 45), at(0, 7, 55)].map((d) => countdown(c, d)).map((x) => x && [x.left, x.tone])).toEqual([undefined, [45, 'ok'], [9, 'soon'], [2, 'late'], [0, 'late'], undefined]);
	expect(countdown({}, MONDAY)).toBeUndefined();
	const hidden = cards.find((c) => c.type === 'routine')!.hidden!;
	expect(hidden({ hide: false, days: [] })).toBe(false);
});

describe('Essensplan', () => {
	const meal = (day: string, text: string, items?: string[]): Meal => ({ day, slot: 'dinner', text, items });
	const meals = [meal('2026-11-01', 'Pizza', ['Mehl']), meal('2026-11-08', 'pizza'), meal('2026-11-03', 'Suppe'), meal('2026-12-27', 'Curry', ['Reis', 'Huhn']), meal('2026-12-28', 'Risotto', ['reis', 'Pilze'])];
	it('Vorschläge: oft gekocht zuerst, gerade erst Gegessenes hinten, Zutaten vom letzten Mal', () => {
		const f = favourites(meals, 'dinner', '2026-12-28');
		expect(f.map((m) => m.text)).toEqual(['pizza', 'Suppe', 'Curry', 'Risotto']);
		expect(f[0].items).toEqual(['Mehl']);
		expect(favourites(meals, 'lunch', '2026-12-28')).toEqual([]);
	});
	it('Einkaufszettel nennt jede Zutat einmal', () => {
		expect(shopping(meals, ['2026-12-27', '2026-12-28'], ['dinner']).map((x) => x.item)).toEqual(['Reis', 'Huhn', 'Pilze']);
	});
	it('gezeigte Tage und Mahlzeiten', () => {
		expect(daysOf({ days: 2 }, at(2))).toEqual(['2026-12-30', '2026-12-31']);
		expect(daysOf({ start: 'week' }, at(6))).toHaveLength(7);
		expect(daysOf({ start: 'week' }, at(6))[0]).toBe('2026-12-28');
		expect([slotsOf({}), slotsOf({ slots: ['dinner', 'lunch', 'x'] })]).toEqual([['dinner'], ['lunch', 'dinner']]);
		expect([dishIcon('Spaghetti Bolognese'), dishIcon('Pizza'), dishIcon('???')]).toEqual(['mdi:pasta', 'mdi:pizza', 'mdi:silverware-variant']);
	});
});

describe('Stundenplan', () => {
	const mia = { name: 'Mia', a: [['Deutsch', 'Deutsch', '', 'Sport'], [], ['Mathe']], b: [['Kunst']] };
	const c = { kids: [mia], bring: [{ subject: 'sport', thing: 'Turnbeutel' }, { subject: 'Kunst', thing: 'Malkasten' }] };
	it('heute bis Schulschluss, dann der nächste Schultag', () => {
		const day = (now: Date, free?: (d: Date) => boolean) => {
			const d = schoolDay(c, mia, now, free);
			return d && iso(d.date);
		};
		// Montag, vierte Stunde bis 11:30
		expect([day(at(0, 11, 29)), day(at(0, 11, 30)), day(at(2, 9))]).toEqual(['2026-12-28', '2026-12-30', '2027-01-04']);
		expect(day(at(0, 9), (d) => iso(d) < '2027-01-06')).toBe('2027-01-06');
		expect(day(at(0, 9), () => true)).toBeUndefined();
		expect(schoolDay({ ...c, hours: [] }, mia, at(0))).toBeUndefined();
	});
	it('Doppelstunden, Freistunden und Mitbringen', () => {
		const l = lessonsOf(c, mia, at(0));
		expect(joined(l).map((x) => [x.subject, x.from, x.to, x.n, x.last])).toEqual([['Deutsch', '08:00', '09:35', 1, 2], ['Sport', '10:45', '11:30', 4, 4]]);
		expect(bringOf(c, l)).toEqual(['Turnbeutel']);
	});
	it('Kalenderwoche und Woche A und B', () => {
		expect([new Date(2026, 0, 1), new Date(2026, 11, 28), new Date(2027, 0, 3), new Date(2027, 0, 4), new Date(2024, 11, 30), new Date(2026, 5, 15, 23)].map(isoWeek)).toEqual([1, 53, 53, 1, 1, 25]);
		expect([turnOf({}, at(0)), turnOf({ ab: true }, at(0)), turnOf({ ab: true, first: 'even' }, at(0)), turnOf({ ab: true, first: 'even' }, new Date(2026, 5, 1 + 14))]).toEqual(['a', 'a', 'b', 'b']);
		expect(lessonsOf({ ...c, ab: true, first: 'even' }, mia, at(0)).map((x) => x.subject)).toEqual(['Kunst']);
	});
	it('neue Stunde schließt an, jedes Fach hat Farbe und Symbol', () => {
		expect([nextHour(HOURS), nextHour([])]).toEqual([{ from: '13:25', to: '14:10' }, HOURS[0]]);
		expect(subjectLook('Mathematik').icon).toBe('mdi:calculator-variant');
		expect(subjectLook('Quatschfach')).toEqual(subjectLook(' quatschfach '));
	});
});
