import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SharedState } from '../server/shared';
import { Store } from '../server/store';
import { birthdayName, easter, feast, FEASTS, fromEvents, inOrder, nextOf, untilParts, type DayItem } from '../src/cards/countdown/dates';
import { MASKS, qr, wifiText } from '../src/cards/guest/qr';
import { findRunning } from '../src/cards/now/logic';
import { ink, PAPER, tiltOf } from '../src/cards/notes/paper';
import { haRow, ownRow, presetsOf, spanOf } from '../src/cards/timer/rows';
import { apply, MAX_NOTES, MAX_TIMERS, notesOf, STAY, tidy, timeText, type Shared } from '../src/lib/shared/shared';

const MIN = 60_000;
const none: Shared = { timers: [], notes: [] };
const ok = (s: Shared | { error: string }) => {
	if ('error' in s) throw new Error(s.error);
	return s;
};
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('Timer', () => {
	const start = (ms = 5 * MIN) => ok(apply(none, { do: 'start', name: '  Tee  ', ms }, 1000, 'a'));
	it('läuft, hält an, läuft weiter und verlängert sich', () => {
		let s = start();
		expect(s.timers[0]).toMatchObject({ id: 'a', name: 'Tee', total: 5 * MIN, end: 1000 + 5 * MIN });
		s = ok(apply(s, { do: 'pause', id: 'a' }, 1000 + MIN, ''));
		expect([s.timers[0].left, s.timers[0].end]).toEqual([4 * MIN, undefined]);
		s = ok(apply(s, { do: 'more', id: 'a', ms: 3 * MIN }, 9e6, ''));
		expect([s.timers[0].left, s.timers[0].total]).toEqual([7 * MIN, 7 * MIN]);
		s = ok(apply(s, { do: 'resume', id: 'a' }, 9e6, ''));
		expect(s.timers[0].end).toBe(9e6 + 7 * MIN);
		expect(ok(apply(s, { do: 'stop', id: 'a' }, 9e6, '')).timers).toEqual([]);
	});
	it('+1 Minute nach dem Ablauf zählt ab jetzt', () => {
		const s = ok(apply(start(), { do: 'more', id: 'a', ms: MIN }, 1000 + 8 * MIN, ''));
		expect(s.timers[0].end).toBe(1000 + 9 * MIN);
	});
	it('abgelaufene verschwinden nach einer Weile, angehaltene bleiben', () => {
		const s = start(MIN);
		expect(tidy(s, 1000 + MIN + STAY - 1).timers).toHaveLength(1);
		expect(tidy(s, 1000 + MIN + STAY).timers).toHaveLength(0);
		expect(tidy(ok(apply(s, { do: 'pause', id: 'a' }, 2000, '')), 1e12).timers).toHaveLength(1);
	});
	it('lehnt Unsinn ab', () => {
		for (const bad of [null, {}, { do: 'start', ms: 0 }, { do: 'start', ms: 'x' }, { do: 'start', ms: 1e12 }, { do: 'more', id: 'a', ms: NaN }]) expect(apply(start(), bad, 0, 'b')).toHaveProperty('error');
		let s = none;
		for (let i = 0; i < MAX_TIMERS; i++) s = ok(apply(s, { do: 'start', ms: MIN }, 0, String(i)));
		expect(apply(s, { do: 'start', ms: MIN }, 0, 'z')).toHaveProperty('error');
		const t = ok(apply(none, { do: 'start', ms: MIN, name: 5, icon: '"><x', color: 'red', notify: 'light.turn_on' }, 0, 'a')).timers[0];
		expect([t.name, t.icon, t.color, t.notify]).toEqual(['', undefined, undefined, undefined]);
	});
	it('zeigt Zeiten und Timer aus Home Assistant', () => {
		expect([0, 1, 7000, 750_000, 3_909_000].map(timeText)).toEqual(['0:00', '0:01', '0:07', '12:30', '1:05:09']);
		expect(['0:07:00', '1 day, 2:00:00', undefined].map(spanOf)).toEqual([7 * MIN, 26 * 60 * MIN, 0]);
		const e = (state: string, attributes: object) => ({ entity_id: 'timer.a', state, attributes: { duration: '0:10:00', ...attributes } }) as any;
		expect(haRow('timer.a', e('active', { finishes_at: new Date(5 * MIN).toISOString() }), MIN)).toMatchObject({ state: 'run', left: 4 * MIN, total: 10 * MIN });
		expect(haRow('timer.a', e('paused', { remaining: '0:03:00' }), 0)).toMatchObject({ state: 'pause', left: 3 * MIN });
		expect(haRow('timer.a', undefined, 0)).toMatchObject({ state: 'idle', left: 0 });
		expect(ownRow(start().timers[0], 1000 + 5 * MIN).state).toBe('done');
		expect(presetsOf({ presets: [{ minutes: 0 }, { seconds: 30 }, { name: 'leer' }] })).toHaveLength(1);
	});
});

it('„Gerade wichtig“ zeigt eigene Timer', () => {
	const timers = [{ id: 'a', name: 'Tee', left: 90_000, total: 240_000 }, { id: 'b', name: 'Kuchen', left: 600_000, total: 1_200_000, paused: true }, { id: 'c', name: '', left: 0, total: 60_000 }];
	const list = findRunning({ all: [], entry: () => undefined, now: 0, timers });
	expect(list.map((x) => [x.title, x.text, x.percent, x.buttons[0].stop])).toEqual([['Tee', 'noch 2 Min', 62.5, 'a'], ['Kuchen', 'Pause · noch 10 Min', 50, 'b'], ['Timer', 'Abgelaufen', 100, 'c']]);
	expect(findRunning({ all: [], entry: () => undefined, now: 0, timers }, { only: ['media'] })).toEqual([]);
});

describe('Zettel', () => {
	it('anlegen, ändern, anheften, Frist und löschen', () => {
		let s = ok(apply(none, { do: 'note', text: ' Hallo\r\nWelt ', by: 'Sam', days: 2, board: ' Küche ' }, 0, 'a'));
		expect(s.notes[0]).toMatchObject({ text: 'Hallo\nWelt', by: 'Sam', board: 'Küche', until: 2 * 86_400_000 });
		s = ok(apply(s, { do: 'note', text: 'Neu', by: 'Alex', board: '' }, 5, 'b'));
		// Beim Ändern bleiben Verfasser, Pinnwand und Frist
		s = ok(apply(s, { do: 'note', id: 'a', text: 'Anders', by: 'Alex', board: 'x', pin: true }, 9, 'c'));
		expect(s.notes.find((n) => n.id === 'a')).toMatchObject({ text: 'Anders', by: 'Sam', board: 'Küche', at: 0, pin: true, until: 2 * 86_400_000 });
		expect(notesOf(s.notes, 'Küche').map((n) => n.id)).toEqual(['a']);
		expect(notesOf(s.notes, '').map((n) => n.id)).toEqual(['b']);
		expect(tidy(s, 3 * 86_400_000).notes.map((n) => n.id)).toEqual(['b']);
		expect(ok(apply(s, { do: 'note', id: 'a', text: 'x', days: 0 }, 9, 'c')).notes.find((n) => n.id === 'a')!.until).toBeUndefined();
		expect(ok(apply(s, { do: 'unnote', id: 'b' }, 9, '')).notes.map((n) => n.id)).toEqual(['a']);
		expect(apply(s, { do: 'note', id: 'weg', text: 'x' }, 9, 'c')).toHaveProperty('error');
		expect(apply(s, { do: 'note', text: '  ' }, 9, 'c')).toHaveProperty('error');
		expect(apply({ timers: [], notes: Array.from({ length: MAX_NOTES }, (_, i) => ({ id: String(i), board: '', text: 'x', at: 0 })) }, { do: 'note', text: 'x' }, 9, 'c')).toHaveProperty('error');
	});
	it('angeheftete zuerst, dann die neuesten, auf hellem Papier dunkle Schrift', () => {
		const n = (id: string, at: number, pin?: boolean) => ({ id, board: '', text: id, at, pin });
		expect(notesOf([n('a', 1), n('b', 3), n('c', 2, true)], '').map((x) => x.id)).toEqual(['c', 'b', 'a']);
		expect(PAPER.map(ink).every((c) => c === '#262215')).toBe(true);
		expect(ink('#101828')).toBe('#ffffff');
		for (const id of ['a', 'mf3k2x9', '']) expect(Math.abs(tiltOf(id))).toBeLessThanOrEqual(1.6);
	});
});

describe('Server', () => {
	let dir = '';
	afterEach(() => (vi.useRealTimers(), rmSync(dir, { recursive: true, force: true })));
	/** Alles Geplante vergessen. `clearAllTimers` stellt auch die Uhr zurück. */
	const restart = (later = 0) => {
		const now = Date.now();
		vi.clearAllTimers();
		vi.setSystemTime(now + later);
	};
	it('merkt sich den Stand und schickt genau eine Nachricht, auch nach einem Neustart', async () => {
		dir = mkdtempSync(join(tmpdir(), 'hv-daily-'));
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		const sent: string[] = [];
		const make = () => new SharedState(new Store(dir), async (service, text) => void sent.push(`${service}: ${text}`));
		const first = make();
		await first.change({ do: 'start', name: 'Tee', ms: 4 * MIN, notify: 'notify.handy', message: 'Tee ist abgelaufen' });
		await first.change({ do: 'start', name: 'Still', ms: MIN });
		await vi.advanceTimersByTimeAsync(2 * MIN);
		expect(sent).toEqual([]);
		// Der alte Vorgang endet, ein neuer übernimmt
		restart();
		const next = make();
		await next.start();
		await vi.advanceTimersByTimeAsync(3 * MIN);
		await vi.waitFor(() => expect(sent).toEqual(['notify.handy: Tee ist abgelaufen']));
		expect((await next.get()).timers.find((x) => x.name === 'Tee')!.sent).toBe(true);
		await vi.advanceTimersByTimeAsync(5 * MIN);
		expect(sent).toHaveLength(1);
		expect(JSON.parse(readFileSync(join(dir, 'shared.json'), 'utf8')).timers).toHaveLength(2);
		await expect(next.change({ do: 'quatsch' })).rejects.toThrow('Ungültige Angabe');
	});
	it('keine Nachricht für angehaltene und längst abgelaufene Timer', async () => {
		dir = mkdtempSync(join(tmpdir(), 'hv-daily-'));
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		const tell = vi.fn(async () => {});
		const s = new SharedState(new Store(dir), tell);
		const { timers } = await s.change({ do: 'start', name: 'A', ms: MIN, notify: 'notify.handy' });
		await s.change({ do: 'pause', id: timers[0].id });
		await vi.advanceTimersByTimeAsync(5 * MIN);
		await s.change({ do: 'resume', id: timers[0].id });
		restart(10 * MIN);
		await new SharedState(new Store(dir), tell).start();
		await vi.advanceTimersByTimeAsync(MIN);
		expect(tell).not.toHaveBeenCalled();
	});
});

describe('Countdown', () => {
	const now = new Date(2026, 11, 26, 20, 0);
	const next = (d: DayItem, keep = 0) => nextOf(d, 'x', now, keep);
	it('einmalig, jährlich, Geburtstag und seit', () => {
		expect(next({ date: '2027-01-02' })).toMatchObject({ days: 7, exact: false });
		expect([next({ date: '2026-12-25' }), next({ date: '2026-12-25' }, 1)?.days, next({ date: 'x' }), next({})]).toEqual([undefined, -1, undefined, undefined]);
		expect(next({ kind: 'birthday', date: '2017-12-26' })).toMatchObject({ days: 0, age: 9 });
		expect(next({ kind: 'birthday', date: '2017-12-25' })).toMatchObject({ days: 364, age: 10 });
		expect(next({ kind: 'birthday', date: '2017-12-25' }, 2)).toMatchObject({ days: -1, age: 9 });
		expect(next({ kind: 'birthday', date: '2017-12-25', age: false })?.age).toBeUndefined();
		expect(day(next({ kind: 'birthday', date: '2024-02-29' })!.date)).toBe('2027-03-01');
		expect(next({ kind: 'since', date: '2026-12-01' })?.days).toBe(25);
		expect(next({ date: '2027-01-05', from: '2026-12-16' })!.part).toBeCloseTo(0.54, 1);
	});
	it('Feste fallen auf den richtigen Tag', () => {
		expect([2024, 2025, 2026, 2027, 2038].map((y) => day(easter(y)))).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
		const at = (id: string, y: number) => day(FEASTS.find((f) => f[0] === id)![3](y));
		expect([at('mother', 2026), at('father', 2026), at('whitsun', 2026), at('carnival', 2026)]).toEqual(['2026-05-10', '2026-05-14', '2026-05-24', '2026-02-16']);
		expect([at('advent', 2026), at('advent', 2023), at('advent', 2022)]).toEqual(['2026-11-29', '2023-12-03', '2022-11-27']);
		expect([at('summertime', 2027), at('wintertime', 2026)]).toEqual(['2027-03-28', '2026-10-25']);
		expect([feast('christmas', now)?.days, feast('silvester', now)?.days, feast('quatsch', now)]).toEqual([363, 5, undefined]);
	});
	it('Geburtstage aus Kalendern', () => {
		expect(['Anna hat Geburtstag', 'Geburtstag von Tom', 'Kim – Geburtstag', "Sam's Birthday", '🎂 Mia', 'Geburtstag'].map(birthdayName)).toEqual(['Anna', 'Tom', 'Kim', 'Sam', 'Mia', 'Geburtstag']);
		const e = (summary: string, date: Date) => ({ id: summary, calendar: 'c', calendars: ['c'], summary, start: date, end: date, allDay: true });
		const list = fromEvents([e('Anna hat Geburtstag', new Date(2027, 0, 3)), e('Anna hat Geburtstag', new Date(2028, 0, 3)), e('Zahnarzt', new Date(2027, 0, 1)), e('Alt', new Date(2026, 11, 20))], '', now);
		expect(list.map((d) => [d.name, d.kind, d.days])).toEqual([['Anna', 'birthday', 8], ['Zahnarzt', '', 6]]);
		expect(inOrder(list).map((d) => d.name)).toEqual(['Zahnarzt', 'Anna']);
		expect(fromEvents([e('Anna hat Geburtstag', now), e('Zahnarzt', now)], 'geburtstag, hochzeit', now)).toHaveLength(1);
	});
	it('zählt Tage über die Zeitumstellung richtig', () => {
		expect(untilParts(new Date(2027, 2, 29, 20, 0), new Date(2027, 2, 27, 20, 0))).toEqual([2, 0, 0, 0]);
		expect(untilParts(new Date(2026, 11, 28, 6, 30), now)).toEqual([1, 10, 30, 0]);
		expect(untilParts(now, now)).toEqual([0, 0, 0, 0]);
	});
});

describe('QR-Code', () => {
	/** Liest einen Code unabhängig vom Erzeuger: Format, Maske, Reihenfolge, Fehlerkorrektur, Text */
	function read(m: boolean[][]): string {
		const n = m.length;
		const version = (n - 17) / 4;
		const bit = (y: number, x: number) => Number(m[y][x]);
		// Formatangabe rund um die linke obere Ecke, höchstes Bit zuerst
		const spots = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
		const format = spots.reduce((v, [y, x]) => v * 2 + bit(y, x), 0) ^ 0b101010000010010;
		expect(format >> 13).toBe(0); // Fehlerkorrektur M
		const mask = (format >> 10) & 7;
		const second = [...Array.from({ length: 7 }, (_, i) => [n - 1 - i, 8]), ...Array.from({ length: 8 }, (_, i) => [8, n - 8 + i])].reduce((v, [y, x]) => v * 2 + bit(y, x), 0) ^ 0b101010000010010;
		expect(second).toBe(format);
		const centers = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]][version - 1];
		const used = (y: number, x: number) =>
			y === 6 || x === 6 || (y < 9 && (x < 9 || x > n - 9)) || (x < 9 && y > n - 9) || (version > 6 && ((y < 6 && x > n - 12) || (x < 6 && y > n - 12))) ||
			centers.some((a) => centers.some((b) => !(a === 6 && b === 6) && !(a === 6 && b === n - 7) && !(a === n - 7 && b === 6) && Math.abs(y - a) < 3 && Math.abs(x - b) < 3));
		const bits: number[] = [];
		let up = true;
		for (let x = n - 1; x > 0; x -= 2, up = !up) {
			if (x === 6) x = 5;
			for (let i = 0; i < n; i++) for (const c of [x, x - 1]) {
				const y = up ? n - 1 - i : i;
				if (!used(y, c)) bits.push(bit(y, c) ^ Number(MASKS[mask](y, c)));
			}
		}
		const words = Array.from({ length: bits.length >> 3 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
		const totals = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
		expect(words.length).toBe(totals[version - 1]);
		const [count, ec] = [[1, 10], [1, 16], [1, 26], [2, 18], [2, 24], [4, 16], [4, 18], [4, 22], [5, 22], [5, 26]][version - 1];
		const room = words.length - count * ec;
		const short = Math.floor(room / count);
		const long = room % count;
		const blocks: number[][] = Array.from({ length: count }, () => []);
		let k = 0;
		for (let i = 0; i <= short; i++) for (let b = 0; b < count; b++) if (i < short || b >= count - long) blocks[b].push(words[k++]);
		const data = blocks.flatMap((b) => b.slice());
		for (let i = 0; i < ec; i++) for (const b of blocks) b.push(words[k++]);
		// Ein gültiger Block hat an allen Nullstellen des Prüfpolynoms den Wert 0
		const times = (a: number, b: number) => {
			let out = 0;
			for (; b; b >>= 1, a = a & 128 ? ((a << 1) ^ 0x11d) & 255 : a << 1) if (b & 1) out ^= a;
			return out;
		};
		let root = 1;
		for (let i = 0; i < ec; i++, root = times(root, 2)) for (const b of blocks) expect(b.reduce((v, w) => times(v, root) ^ w, 0)).toBe(0);
		const all = data.map((w) => w.toString(2).padStart(8, '0')).join('');
		expect(all.slice(0, 4)).toBe('0100');
		const wide = version < 10 ? 8 : 16;
		const length = parseInt(all.slice(4, 4 + wide), 2);
		return new TextDecoder().decode(Uint8Array.from({ length }, (_, i) => parseInt(all.slice(4 + wide + i * 8, 12 + wide + i * 8), 2)));
	}
	it('lässt sich in jeder Größe wieder lesen', () => {
		const sizes = new Set<number>();
		for (const n of [1, 14, 15, 26, 27, 42, 43, 62, 63, 84, 85, 106, 107, 122, 123, 152, 153, 180, 181, 213]) {
			const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 7 + n) % 90))).join('');
			const code = qr(text)!;
			sizes.add(code.length);
			expect(read(code)).toBe(text);
		}
		expect(sizes.size).toBe(10);
		expect([qr('x'.repeat(214)), qr('')]).toEqual([undefined, undefined]);
		expect(read(qr('Gäste – Grüße 👋')!)).toBe('Gäste – Grüße 👋');
	});
	it('WLAN-Text mit Sonderzeichen', () => {
		expect(wifiText({ ssid: 'Haus;Gast', password: 'a:b"c\\d,e' })).toBe('WIFI:T:WPA;S:Haus\\;Gast;P:a\\:b\\"c\\\\d\\,e;;');
		expect(wifiText({ ssid: 'Offen', security: 'nopass', password: 'egal' })).toBe('WIFI:T:nopass;S:Offen;;');
		expect(wifiText({ ssid: 'X', password: 'y', hidden: true })).toBe('WIFI:T:WPA;S:X;P:y;H:true;;');
	});
});
