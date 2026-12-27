/**
 * Wochenplan für Heizung, Licht und Schalter: an welchen Tagen von wann bis wann.
 * Je Gerät eine normale Automation in Home Assistant, darum schaltet er auch ohne offenes Dashboard.
 * Der gezeichnete Plan steht zusätzlich in `variables`, damit HorizonView ihn wieder lesen kann.
 */
import { WEEKDAYS } from './timers.ts';

/** Zeiten in Minuten ab Mitternacht, `to` höchstens 1440. Tag 0 ist Montag. */
export interface Block {
	day: number;
	from: number;
	to: number;
	/** Heizung: Grad. Licht: Helligkeit in Prozent, ohne Angabe nur einschalten. */
	level?: number;
}
export interface WeekPlan {
	entity_id: string;
	blocks: Block[];
	/** Heizung zwischen den Zeiten: Grad oder aus */
	rest?: number | 'off';
	/** Betriebsart beim Einschalten, nur wenn die Heizung dazwischen aus ist */
	mode?: string;
}
export type Kind = 'climate' | 'light' | 'switch';
export const FULL = 1440;
const WEEK = 7 * FULL;
const ENTITY = /^(climate|light|switch|input_boolean|fan|humidifier)\.[a-z0-9_]{1,200}$/;
const PREFIX = 'horizon_week_';
const REST = 17;

export const canWeek = (id: unknown): id is string => typeof id === 'string' && ENTITY.test(id);
export const kindOf = (id: string): Kind => (id.startsWith('climate.') ? 'climate' : id.startsWith('light.') ? 'light' : 'switch');
/** Aus dem Gerät abgeleitet, so gibt es je Gerät höchstens einen Plan */
export const weekId = (entity: string) => PREFIX + entity.replace('.', '_');
export const isWeekId = (id: unknown): id is string => typeof id === 'string' && /^horizon_week_(climate|light|switch|input_boolean|fan|humidifier)_[a-z0-9_]{1,200}$/.test(id);

const pad = (n: number) => String(n).padStart(2, '0');
export const clockText = (minute: number) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
/** Uhrzeit aus einem Eingabefeld. Als Ende heißt 00:00 Mitternacht. */
export function minuteOf(text: string, end = false): number | undefined {
	const m = /^([01]\d|2[0-3]):([0-5]\d)/.exec(text);
	if (!m) return undefined;
	const n = Number(m[1]) * 60 + Number(m[2]);
	return end && !n ? FULL : n;
}
export const inOrder = (blocks: Block[]) => [...blocks].sort((a, b) => a.day - b.day || a.from - b.from);
const whole = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const degrees = (n: unknown) => (typeof n === 'number' && n >= 4 && n <= 95 ? Math.round(n * 10) / 10 : undefined);

/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
export function checkWeek(raw: unknown): { plan: WeekPlan } | { error: string } {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	if (!canWeek(r.entity_id)) return { error: 'Für dieses Gerät gibt es keinen Wochenplan' };
	const list = Array.isArray(r.blocks) ? (r.blocks as Record<string, unknown>[]) : [];
	if (!list.length) return { error: 'Zeichne mindestens eine Zeit ein' };
	if (list.length > 120) return { error: 'Das sind zu viele Zeiten' };
	const kind = kindOf(r.entity_id);
	const blocks: Block[] = [];
	for (const b of list) {
		if (!b || !whole(b.day, 0, 6) || !whole(b.from, 0, FULL - 1) || !whole(b.to, 1, FULL) || (b.to as number) <= (b.from as number)) return { error: 'Ungültige Uhrzeit' };
		const block: Block = { day: b.day as number, from: b.from as number, to: b.to as number };
		if (kind === 'climate') {
			block.level = degrees(b.level);
			if (block.level === undefined) return { error: 'Bei einer Zeit fehlt die Temperatur' };
		} else if (kind === 'light' && whole(b.level, 1, 100)) block.level = b.level as number;
		blocks.push(block);
	}
	const plan: WeekPlan = { entity_id: r.entity_id, blocks: inOrder(blocks) };
	if (plan.blocks.some((b, i) => i && plan.blocks[i - 1].day === b.day && plan.blocks[i - 1].to > b.from)) return { error: 'Zwei Zeiten überschneiden sich' };
	if (kind === 'climate') {
		plan.rest = r.rest === 'off' ? 'off' : (degrees(r.rest) ?? REST);
		if (plan.rest === 'off') plan.mode = typeof r.mode === 'string' && /^[a-z_]{1,20}$/.test(r.mode) && r.mode !== 'off' ? r.mode : 'heat';
	}
	if (!stepsOf(plan).length) return { error: 'Der Plan würde nie schalten' };
	return { plan };
}

export interface Step {
	at: number;
	/** Tag der Woche, 0 ist Montag */
	day: number;
	on: boolean;
	level?: number;
}
/** Was der Plan wann schaltet. Grenzen zwischen gleichen Zeiten, auch über Mitternacht, schalten nichts. */
export function stepsOf(plan: WeekPlan): Step[] {
	const list = plan.blocks.map((b) => ({ level: b.level, start: b.day * FULL + b.from, end: (b.day * FULL + b.to) % WEEK }));
	const steps: Step[] = [];
	const add = (at: number, on: boolean, level?: number) => steps.push({ at: at % FULL, day: Math.floor(at / FULL), on, ...(level === undefined ? {} : { level }) });
	for (const x of list) {
		const before = list.find((y) => y.end === x.start);
		if (!before || before.level !== x.level) add(x.start, true, x.level);
		if (!list.some((y) => y.start === x.end)) add(x.end, false);
	}
	return steps.sort((a, b) => a.day - b.day || a.at - b.at);
}

function sequence(plan: WeekPlan, s: Step): object[] {
	const target = { entity_id: plan.entity_id };
	const kind = kindOf(plan.entity_id);
	if (kind === 'climate') {
		const warm = (temperature: number) => ({ action: 'climate.set_temperature', target, data: { temperature } });
		const mode = (hvac_mode: string) => ({ action: 'climate.set_hvac_mode', target, data: { hvac_mode } });
		if (plan.rest !== 'off') return [warm(s.on ? s.level! : (plan.rest as number))];
		return s.on ? [mode(plan.mode!), warm(s.level!)] : [mode('off')];
	}
	if (s.on && s.level !== undefined) return [{ action: 'light.turn_on', target, data: { brightness_pct: s.level } }];
	return [{ action: `homeassistant.turn_${s.on ? 'on' : 'off'}`, target }];
}

/** Automation für Home Assistant. `plan` muss durch `checkWeek` gelaufen sein. */
export function buildWeek(plan: WeekPlan, name: string) {
	const groups = new Map<string, { step: Step; days: number[] }>();
	for (const s of [...stepsOf(plan)].sort((a, b) => a.at - b.at || a.day - b.day)) {
		const key = `${s.at} ${s.on} ${s.level}`;
		const known = groups.get(key);
		if (known) known.days.push(s.day);
		else groups.set(key, { step: s, days: [s.day] });
	}
	const all = [...groups.values()];
	// Wer die Heizung im Sommer ausschaltet, will sie nicht morgens wieder an haben
	const awake = kindOf(plan.entity_id) === 'climate' && plan.rest !== 'off' ? [{ condition: 'not', conditions: [{ condition: 'state', entity_id: plan.entity_id, state: 'off' }] }] : [];
	return {
		alias: `Wochenplan ${name}`,
		description: 'Von HorizonView angelegt. Änderungen bitte dort machen.',
		variables: { horizon_week: plan },
		triggers: [...new Set(all.map((g) => g.step.at))].map((at) => ({ trigger: 'time', at: `${clockText(at)}:00`, id: clockText(at) })),
		conditions: awake,
		actions: [
			{
				choose: all.map(({ step, days }) => ({
					conditions: [{ condition: 'trigger', id: clockText(step.at) }, ...(days.length < 7 ? [{ condition: 'time', weekday: days.map((d) => WEEKDAYS[d]) }] : [])],
					sequence: sequence(plan, step)
				}))
			}
		],
		mode: 'queued'
	};
}

const stable = (v: unknown): string => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${k}:${stable((v as any)[k])}`).join()}}` : (JSON.stringify(v) ?? 'null'));
/** `edited`: in Home Assistant von Hand verändert */
export function readWeek(config: any): { plan: WeekPlan; edited: boolean } | undefined {
	const checked = checkWeek(config?.variables?.horizon_week);
	if ('error' in checked) return undefined;
	const parts = (c: any) => stable([c.triggers ?? [], c.conditions ?? [], c.actions ?? []]);
	return { plan: checked.plan, edited: parts(config) !== parts(buildWeek(checked.plan, '')) };
}

export const dayOf = (d: Date) => (d.getDay() + 6) % 7;
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
/** Die Zeit, in der wir gerade sind */
export const current = (plan: WeekPlan, now: Date) => plan.blocks.find((b) => b.day === dayOf(now) && b.from <= minutes(now) && b.to > minutes(now));
export function nextStep(plan: WeekPlan, now: Date): (Step & { when: Date }) | undefined {
	return stepsOf(plan)
		.map((s) => {
			const on = (ahead: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, 0, s.at);
			const ahead = (s.day - dayOf(now) + 7) % 7;
			return { ...s, when: on(ahead) > now ? on(ahead) : on(ahead + 7) };
		})
		.sort((a, b) => a.when.getTime() - b.when.getTime())[0];
}

/* ---- Zeichnen ---- */

/** Freie Stellen eines Tages, ohne den Block `skip` mitzuzählen */
export function gaps(blocks: Block[], day: number, skip?: Block): [from: number, to: number][] {
	const out: [number, number][] = [];
	let at = 0;
	for (const b of inOrder(blocks.filter((x) => x.day === day && x !== skip))) {
		if (b.from > at) out.push([at, b.from]);
		at = b.to;
	}
	if (at < FULL) out.push([at, FULL]);
	return out;
}
/** Verschieben: gleiche Länge, möglichst nah an der Wunschzeit und nie über eine andere Zeit */
export function moved(blocks: Block[], b: Block, from: number): number {
	const long = b.to - b.from;
	const spots = gaps(blocks, b.day, b).filter(([a, z]) => z - a >= long).map(([a, z]) => Math.min(z - long, Math.max(a, from)));
	return spots.sort((a, z) => Math.abs(a - from) - Math.abs(z - from))[0] ?? b.from;
}
/** Anfang oder Ende ziehen, höchstens bis zur Nachbarzeit */
export function resized(blocks: Block[], b: Block, edge: 'from' | 'to', to: number, least: number): number {
	const [a, z] = gaps(blocks, b.day, b).find(([x, y]) => x <= b.from && y >= b.to) ?? [b.from, b.to];
	return edge === 'from' ? Math.max(a, Math.min(to, b.to - least)) : Math.min(z, Math.max(to, b.from + least));
}
/** Neue Zeit in einer freien Stelle, von `a` bis `b` aufgezogen */
export function drawn(blocks: Block[], day: number, a: number, b: number): { from: number; to: number } | undefined {
	const spot = gaps(blocks, day).find(([x, y]) => a >= x && a < y);
	if (!spot) return undefined;
	const [from, to] = [Math.max(spot[0], Math.min(a, b)), Math.min(spot[1], Math.max(a, b))];
	return to > from ? { from, to } : undefined;
}
/** Einen Tag auf andere übertragen. Was dort stand, wird ersetzt. */
export const copyDay = (blocks: Block[], from: number, to: number[]): Block[] => {
	const days = to.filter((d) => d !== from);
	return inOrder([...blocks.filter((b) => !days.includes(b.day)), ...days.flatMap((day) => blocks.filter((b) => b.day === from).map((b) => ({ ...b, day })))]);
};

const WORK = [0, 1, 2, 3, 4];
const FREE = [5, 6];
const on = (days: number[], from: string, to: string, level?: number): Block[] => days.map((day) => ({ day, from: minuteOf(from)!, to: minuteOf(to, true)!, ...(level === undefined ? {} : { level }) }));
/** Fertige Pläne zum Anfangen */
export function ideas(kind: Kind): { id: string; name: string; blocks: Block[] }[] {
	if (kind === 'climate')
		return [
			{ id: 'work', name: 'Tagsüber weg', blocks: inOrder([...on(WORK, '06:00', '08:00', 21), ...on(WORK, '16:00', '22:00', 21), ...on(FREE, '08:00', '22:30', 21)]) },
			{ id: 'home', name: 'Meist zuhause', blocks: inOrder([...on(WORK, '06:30', '22:00', 21), ...on(FREE, '08:00', '22:30', 21)]) },
			{ id: 'bath', name: 'Bad morgens und abends', blocks: inOrder([...on(WORK, '05:45', '07:30', 23), ...on(FREE, '08:00', '10:30', 23), ...on([...WORK, ...FREE], '19:00', '21:30', 23)]) }
		];
	return [
		{ id: 'evening', name: 'Jeden Abend', blocks: on([...WORK, ...FREE], '17:00', '22:30') },
		{ id: 'work', name: 'Werktags morgens und abends', blocks: inOrder([...on(WORK, '06:00', '08:00'), ...on(WORK, '17:00', '22:00')]) },
		{ id: 'day', name: 'Tagsüber', blocks: on([...WORK, ...FREE], '08:00', '20:00') }
	];
}
