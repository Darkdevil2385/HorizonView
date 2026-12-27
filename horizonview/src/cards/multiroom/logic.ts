import type { HassEntity } from 'home-assistant-js-websocket';

const GROUPING = 524288;
export const groups = (e: HassEntity | undefined) => Boolean(Number(e?.attributes.supported_features) & GROUPING);
export const members = (e: HassEntity | undefined): string[] => (Array.isArray(e?.attributes.group_members) ? e.attributes.group_members : []);
export const plays = (e: HassEntity | undefined) => e?.state === 'playing' || e?.state === 'buffering';
/** Wer den Ton vorgibt: gewählt, sonst wer gerade spielt, sonst der erste. In einer Gruppe steht der Anführer vorn. */
export function leaderOf(list: HassEntity[], chosen?: string): HassEntity | undefined {
	const e = list.find((x) => x.entity_id === chosen) ?? list.find((x) => plays(x) && members(x)[0] === x.entity_id) ?? list.find(plays) ?? list.find((x) => x.state === 'paused') ?? list[0];
	const head = members(e)[0];
	return (head && list.find((x) => x.entity_id === head)) || e;
}
/** Zusammen spielen geht nur unter Lautsprechern desselben Systems */
export const joins = (a: HassEntity | undefined, b: HassEntity | undefined, platform: (id: string) => string | undefined) =>
	Boolean(a && b && a !== b && groups(a) && groups(b) && platform(a.entity_id) === platform(b.entity_id));
/** Alle zusammen lauter: jeder bleibt so viel lauter oder leiser als die anderen wie vorher */
export function together(levels: { id: string; level: number }[], target: number): { id: string; level: number }[] {
	const now = Math.max(...levels.map((l) => l.level), 0);
	return levels.map((l) => ({ id: l.id, level: Math.round(Math.min(1, Math.max(0, now ? (l.level * target) / now : target)) * 100) / 100 }));
}
