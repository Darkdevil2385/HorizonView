import { describe, expect, it } from 'vitest';
import { isSpoken, spokenCalls, spokenTimer, takeNews, type SpokenItem } from '../src/lib/shared/spoken';

const LIST = 'timer_list.kueche';
const item = (x: Partial<SpokenItem> = {}): SpokenItem => ({ timer_id: 'a', name: null, status: 'active', total_duration: 300, created_duration: 300, paused_remaining: null, finishes_at: '2026-12-29T18:05:00+00:00', ended_at: null, ...x });
const named = (s: number) => `Timer ${s} s`;

describe('Gesprochene Timer', () => {
	it('liest Name, Ende und Rest', () => {
		expect(spokenTimer(LIST, item(), named)).toEqual({ id: `${LIST}|a`, name: 'Timer 300 s', icon: 'mdi:account-voice', total: 300_000, end: Date.parse('2026-12-29T18:05:00Z'), spoken: true });
		const still = spokenTimer(LIST, item({ name: ' Pizza ', status: 'paused', finishes_at: null, paused_remaining: 61.5, total_duration: 360 }), named);
		expect(still).toMatchObject({ name: 'Pizza', left: 61_500, total: 360_000 });
		expect(still.end).toBeUndefined();
		expect(spokenTimer(LIST, item({ status: 'finished', finishes_at: null, ended_at: '2026-12-29T18:01:00Z' }), named).end).toBe(Date.parse('2026-12-29T18:01:00Z'));
	});

	it('übernimmt Liste und Änderungen', () => {
		let items = takeNews([], { type: 'timers', timers: [item(), item({ timer_id: 'weg', status: 'cancelled' })] });
		expect(items.map((x) => x.timer_id)).toEqual(['a']);
		items = takeNews(items, { type: 'change', event_type: 'created', timer: item({ timer_id: 'b' }) });
		items = takeNews(items, { type: 'change', event_type: 'paused', timer: item({ status: 'paused' }) });
		expect(items.map((x) => [x.timer_id, x.status])).toEqual([['a', 'paused'], ['b', 'active']]);
		items = takeNews(items, { type: 'change', event_type: 'cancelled', timer: item({ status: 'cancelled' }) });
		items = takeNews(items, { type: 'change', event_type: 'removed', timer: item({ timer_id: 'b' }) });
		expect(items).toEqual([]);
	});

	it('schickt Änderungen an Home Assistant', () => {
		const id = `${LIST}|a`;
		const run = [item({ name: 'Pizza' })];
		const over = [item({ name: 'Pizza', status: 'finished' })];
		expect(spokenCalls({ do: 'pause', id }, run)).toEqual([['timer_list.pause_timer', { timer_id: 'a' }]]);
		expect(spokenCalls({ do: 'resume', id }, run)).toEqual([['timer_list.unpause_timer', { timer_id: 'a' }]]);
		expect(spokenCalls({ do: 'stop', id }, run)).toEqual([['timer_list.cancel_timer', { timer_id: 'a' }]]);
		expect(spokenCalls({ do: 'more', id, ms: 60_000 }, run)).toEqual([['timer_list.add_time', { timer_id: 'a', duration: { seconds: 60 } }]]);
		expect(spokenCalls({ do: 'stop', id }, over)).toEqual([['timer_list.remove_timer', { timer_id: 'a' }]]);
		expect(spokenCalls({ do: 'more', id, ms: 60_000 }, over)).toEqual([['timer_list.create_timer', { name: 'Pizza', duration: { seconds: 60 } }], ['timer_list.remove_timer', { timer_id: 'a' }]]);
		expect(spokenCalls({ do: 'stop', id: `${LIST}|fremd` }, run)).toEqual([]);
	});

	it('unterscheidet sie von eigenen', () => {
		expect(isSpoken(`${LIST}|a`)).toBe(true);
		expect(isSpoken('mjrabc12')).toBe(false);
	});
});
