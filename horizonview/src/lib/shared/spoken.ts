/** Timer, die einem Sprachgerät angesagt wurden. Sie liegen in Home Assistant in `timer_list.…`. */
import type { Change, Countdown } from './shared';

export interface SpokenItem {
	timer_id: string;
	name: string | null;
	status: 'active' | 'paused' | 'finished' | 'cancelled';
	/** Sekunden */
	total_duration: number;
	created_duration: number;
	paused_remaining: number | null;
	finishes_at: string | null;
	ended_at: string | null;
}
/** Zuerst kommt die ganze Liste, danach jede Änderung einzeln */
export type SpokenNews = { type: 'timers'; timers: SpokenItem[] } | { type: 'change'; event_type: string; timer: SpokenItem };

/** So lange bleibt ein abgelaufener stehen. Klingeln tut das Sprachgerät selbst. */
export const FADE = 60_000;
const SPLIT = '|';
export const isSpoken = (id: string) => id.startsWith('timer_list.') && id.includes(SPLIT);

export function takeNews(items: SpokenItem[], news: SpokenNews): SpokenItem[] {
	const live = (x: SpokenItem) => x.status !== 'cancelled';
	if (news.type === 'timers') return (news.timers ?? []).filter(live);
	const { timer } = news;
	const rest = items.filter((x) => x.timer_id !== timer.timer_id);
	if (news.event_type === 'removed' || !live(timer)) return rest;
	return rest.length === items.length ? [...items, timer] : items.map((x) => (x.timer_id === timer.timer_id ? timer : x));
}

/** `unnamed` benennt einen Timer ohne Namen nach seiner Dauer in Sekunden */
export function spokenTimer(list: string, x: SpokenItem, unnamed: (seconds: number) => string): Countdown {
	const total = Math.max(x.total_duration || 0, x.created_duration || 0) * 1000;
	const at = x.status === 'finished' ? x.ended_at : x.finishes_at;
	return {
		id: `${list}${SPLIT}${x.timer_id}`,
		name: x.name?.trim() || unnamed(x.created_duration),
		icon: 'mdi:account-voice',
		total,
		...(x.status === 'paused' ? { left: (x.paused_remaining ?? 0) * 1000 } : { end: Date.parse(at ?? '') || 0 }),
		spoken: true
	};
}

/** Was Home Assistant für eine Änderung tun soll */
export function spokenCalls(change: Change, items: SpokenItem[]): [service: string, data: Record<string, unknown>][] {
	if (!('id' in change) || !change.id) return [];
	const timer_id = change.id.slice(change.id.indexOf(SPLIT) + 1);
	const x = items.find((i) => i.timer_id === timer_id);
	if (!x) return [];
	const over = x.status === 'finished';
	const remove: [string, Record<string, unknown>] = ['timer_list.remove_timer', { timer_id }];
	const again = (seconds: number): [string, Record<string, unknown>][] => [['timer_list.create_timer', { ...(x.name ? { name: x.name } : {}), duration: { seconds } }], remove];
	switch (change.do) {
		case 'pause': return over ? [] : [['timer_list.pause_timer', { timer_id }]];
		case 'resume': return over ? [] : [['timer_list.unpause_timer', { timer_id }]];
		case 'stop': return [over ? remove : ['timer_list.cancel_timer', { timer_id }]];
		case 'again': return again(Math.round(x.created_duration));
		case 'more': return over ? again(Math.round(change.ms / 1000)) : [['timer_list.add_time', { timer_id, duration: { seconds: Math.round(change.ms / 1000) } }]];
	}
	return [];
}
