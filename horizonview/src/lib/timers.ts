/**
 * Zeitpläne für Steckdosen und andere Schalter.
 * Jeder Zeitplan ist eine normale Automation in Home Assistant. So schaltet er auch,
 * wenn kein Dashboard offen ist. Die Eingaben liegen zusätzlich in `variables`,
 * damit HorizonView sie wieder lesen kann. Kennung und Variable heißen wie im alten Horizon,
 * so erscheinen dort angelegte Zeitpläne auch hier.
 */

import { locale, t } from './i18n.ts';

export const TIMER_ID_PREFIX = 'horizon_timer_';

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const WEEKDAY_LABEL: Record<Weekday, string> = {
	mon: 'Mo',
	tue: 'Di',
	wed: 'Mi',
	thu: 'Do',
	fri: 'Fr',
	sat: 'Sa',
	sun: 'So'
};

export interface Timer {
	entity_id: string;
	mode: 'once' | 'repeat';
	/** Uhrzeiten als HH:MM. Eine davon darf fehlen. */
	on?: string;
	off?: string;
	/** Nur einmalig: JJJJ-MM-TT */
	on_date?: string;
	off_date?: string;
	/** Nur wiederholt: leer = jeden Tag */
	weekdays?: Weekday[];
	/** Nur wiederholt: optionaler Zeitraum, beide Tage eingeschlossen */
	from?: string;
	to?: string;
}

export interface TimerEvent {
	at: Date;
	action: 'on' | 'off';
}

const ENTITY = /^(switch|light|input_boolean|fan)\.[a-z0-9_]+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^horizon_timer_\d{1,20}$/;

export function isTimerId(id: unknown): id is string {
	return typeof id === 'string' && ID.test(id);
}

export function canSchedule(entityId: unknown): entityId is string {
	return typeof entityId === 'string' && ENTITY.test(entityId);
}

function isDate(value: unknown): value is string {
	if (typeof value !== 'string' || !DATE.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Prüft fremde Eingaben. Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
export function checkTimer(raw: unknown): { timer: Timer } | { error: string } {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	if (!canSchedule(r.entity_id))
		return { error: 'Dieses Gerät lässt sich nicht per Zeit schalten' };
	if (r.mode !== 'once' && r.mode !== 'repeat') return { error: 'Unbekannte Art von Zeitplan' };

	const on = r.on || undefined;
	const off = r.off || undefined;
	if (!on && !off) return { error: 'Mindestens eine Uhrzeit angeben' };
	for (const time of [on, off]) {
		if (time !== undefined && (typeof time !== 'string' || !TIME.test(time)))
			return { error: 'Ungültige Uhrzeit' };
	}
	const timer: Timer = { entity_id: r.entity_id, mode: r.mode };
	if (on) timer.on = on as string;
	if (off) timer.off = off as string;

	if (timer.mode === 'once') {
		if (on && !isDate(r.on_date)) return { error: 'Datum zum Einschalten fehlt' };
		if (off && !isDate(r.off_date)) return { error: 'Datum zum Ausschalten fehlt' };
		if (on) timer.on_date = r.on_date as string;
		if (off) timer.off_date = r.off_date as string;
		if (on && off && `${timer.off_date}T${off}` <= `${timer.on_date}T${on}`)
			return { error: 'Ausschalten muss nach dem Einschalten liegen' };
		return { timer };
	}

	if (on && on === off) return { error: 'Ein- und Ausschalten haben dieselbe Uhrzeit' };
	const days = Array.isArray(r.weekdays) ? r.weekdays : [];
	const weekdays = WEEKDAYS.filter((day) => days.includes(day));
	if (weekdays.length && weekdays.length < 7) timer.weekdays = weekdays;
	for (const key of ['from', 'to'] as const) {
		if (!r[key]) continue;
		if (!isDate(r[key])) return { error: 'Ungültiges Datum im Zeitraum' };
		timer[key] = r[key] as string;
	}
	if (timer.from && timer.to && timer.to < timer.from)
		return { error: 'Das Ende des Zeitraums liegt vor dem Anfang' };
	return { timer };
}

/** Ausschalten erst am nächsten Tag, z. B. 17:00 an und 01:00 aus */
function overnight(timer: Timer): boolean {
	return timer.mode === 'repeat' && Boolean(timer.on && timer.off && timer.off < timer.on);
}

function branch(timer: Timer, action: 'on' | 'off') {
	const conditions: Record<string, unknown>[] = [{ condition: 'trigger', id: action }];
	if (timer.mode === 'once') {
		const date = action === 'on' ? timer.on_date : timer.off_date;
		conditions.push({
			condition: 'template',
			value_template: `{{ now().date().isoformat() == '${date}' }}`
		});
	} else {
		// Nach Mitternacht gehört das Ausschalten noch zum Vortag
		const shift = action === 'off' && overnight(timer);
		if (timer.weekdays?.length) {
			conditions.push({
				condition: 'time',
				weekday: WEEKDAYS.filter((_, i) =>
					timer.weekdays!.includes(WEEKDAYS[shift ? (i + 6) % 7 : i])
				)
			});
		}
		if (timer.from || timer.to) {
			const day = shift
				? '(now() - timedelta(days=1)).date().isoformat()'
				: 'now().date().isoformat()';
			const parts = [
				timer.from && `${day} >= '${timer.from}'`,
				timer.to && `${day} <= '${timer.to}'`
			].filter(Boolean);
			conditions.push({ condition: 'template', value_template: `{{ ${parts.join(' and ')} }}` });
		}
	}
	return {
		conditions,
		sequence: [{ action: `homeassistant.turn_${action}`, target: { entity_id: timer.entity_id } }]
	};
}

/** Automation für die HA-Konfiguration. `timer` muss durch checkTimer gelaufen sein. */
export function buildAutomation(timer: Timer, name: string) {
	const used = (['on', 'off'] as const).filter((action) => timer[action]);
	return {
		alias: `Zeitplan ${name}`,
		description: 'Von HorizonView angelegt. Änderungen bitte dort machen.',
		variables: { horizon_timer: timer },
		triggers: used.map((action) => ({ trigger: 'time', at: `${timer[action]}:00`, id: action })),
		conditions: [],
		actions: [{ choose: used.map((action) => branch(timer, action)) }],
		// An und Aus können zur selben Uhrzeit an verschiedenen Tagen liegen,
		// „single“ würde dann einen der beiden Auslöser verwerfen.
		mode: 'queued'
	};
}

function stable(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
	if (value && typeof value === 'object') {
		const obj = value as Record<string, unknown>;
		return `{${Object.keys(obj)
			.sort()
			.map((key) => `${key}:${stable(obj[key])}`)
			.join(',')}}`;
	}
	return JSON.stringify(value) ?? 'null';
}

/** Liest einen Zeitplan zurück. `edited` = die Automation wurde in HA verändert. */
export function readAutomation(config: unknown): { timer: Timer; edited: boolean } | undefined {
	const c = (config ?? {}) as Record<string, any>;
	const checked = checkTimer(c.variables?.horizon_timer);
	if ('error' in checked) return undefined;
	const expected = buildAutomation(checked.timer, '');
	const edited =
		stable([c.triggers, c.actions, c.conditions ?? []]) !==
		stable([expected.triggers, expected.actions, expected.conditions]);
	return { timer: checked.timer, edited };
}

export function isoDate(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function at(date: string, time: string, addDays = 0): Date {
	const [y, m, d] = date.split('-').map(Number);
	const [hh, mm] = time.split(':').map(Number);
	return new Date(y, m - 1, d + addDays, hh, mm);
}

/** Nächste Schaltung nach `now`, oder undefined, wenn der Zeitplan abgelaufen ist */
export function nextEvent(timer: Timer, now: Date): TimerEvent | undefined {
	const events: TimerEvent[] = [];
	if (timer.mode === 'once') {
		if (timer.on && timer.on_date) events.push({ at: at(timer.on_date, timer.on), action: 'on' });
		if (timer.off && timer.off_date)
			events.push({ at: at(timer.off_date, timer.off), action: 'off' });
	} else {
		// Ab gestern, weil das Ausschalten nach Mitternacht noch zum Vortag zählt
		const yesterday = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
		const start = timer.from && timer.from > yesterday ? timer.from : yesterday;
		for (let i = 0; i < 9; i++) {
			const day = at(start, '00:00', i);
			const date = isoDate(day);
			if (timer.to && date > timer.to) break;
			if (timer.weekdays?.length && !timer.weekdays.includes(WEEKDAYS[(day.getDay() + 6) % 7]))
				continue;
			if (timer.on) events.push({ at: at(date, timer.on), action: 'on' });
			if (timer.off)
				events.push({ at: at(date, timer.off, overnight(timer) ? 1 : 0), action: 'off' });
		}
	}
	return events
		.filter((event) => event.at > now)
		.sort((a, b) => a.at.getTime() - b.at.getTime())[0];
}

/** „Mo–Fr · 17:00 an, 23:00 aus“ */
export function describeTimer(timer: Timer): string {
	const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
	const on = (text?: string) => text && t('{time} an', { time: text });
	const off = (text?: string) => text && t('{time} aus', { time: text });
	if (timer.mode === 'once')
		return [on(timer.on && `${day(timer.on_date!)}, ${timer.on}`), off(timer.off && `${day(timer.off_date!)}, ${timer.off}`)].filter(Boolean).join(' · ');
	const key = timer.weekdays?.join() ?? '';
	const days = !key ? t('Täglich') : key === 'mon,tue,wed,thu,fri' ? t('Mo–Fr') : key === 'sat,sun' ? t('Sa + So') : timer.weekdays!.map((d) => t(WEEKDAY_LABEL[d])).join(', ');
	const range = [timer.from && t('ab {date}', { date: day(timer.from) }), timer.to && t('bis {date}', { date: day(timer.to) })].filter(Boolean).join(' ');
	return [days, [on(timer.on), off(timer.off)].filter(Boolean).join(', '), range].filter(Boolean).join(' · ');
}

/** „Heute 17:00“, „Morgen 06:30“, „Do, 24. Dez. 17:00“ */
export function describeMoment(date: Date, now: Date): string {
	const time = date.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
	const today = isoDate(now);
	const tomorrow = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
	const day = isoDate(date);
	const label = day === today ? t('Heute') : day === tomorrow ? t('Morgen') : date.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
	return `${label} ${time}`;
}
