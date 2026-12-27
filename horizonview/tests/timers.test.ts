import { describe, expect, it } from 'vitest';
import { quickPresets } from '../src/cards/timer/rows';
import { nextTimer } from '../src/lib/shared/shared';
import {
	buildAutomation,
	checkTimer,
	describeTimer,
	isTimerId,
	nextEvent,
	readAutomation,
	type Timer
} from '../src/lib/timers';

const plug = 'switch.balkon_steckdose';
const once: Timer = {
	entity_id: plug,
	mode: 'once',
	on: '18:00',
	on_date: '2026-12-24',
	off: '18:00',
	off_date: '2026-12-26'
};
const night: Timer = {
	entity_id: plug,
	mode: 'repeat',
	on: '17:00',
	off: '01:00',
	weekdays: ['fri', 'sun'],
	from: '2026-12-01',
	to: '2027-01-06'
};

describe('Eingaben prüfen', () => {
	it.each([
		['fremder Gerätetyp', { ...once, entity_id: 'lock.haustuer' }],
		['Template in der Entität', { ...once, entity_id: "switch.a'}}" }],
		['keine Uhrzeit', { entity_id: plug, mode: 'repeat' }],
		['Uhrzeit 24:00', { ...night, on: '24:00' }],
		['Datum fehlt', { ...once, on_date: undefined }],
		['30. Februar', { ...once, on_date: '2026-02-30' }],
		['Template im Datum', { ...night, from: "2026-12-01' }}" }],
		['Aus vor An', { ...once, off_date: '2026-12-24' }],
		['An und Aus gleich', { ...night, off: '17:00' }],
		['Zeitraum verdreht', { ...night, to: '2026-11-01' }],
		['gar nichts', null]
	])('lehnt ab: %s', (_, raw) => {
		expect(checkTimer(raw)).toHaveProperty('error');
	});

	it('übernimmt nur bekannte Felder, alle sieben Tage heißt täglich', () => {
		const result = checkTimer({
			...night,
			weekdays: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
			extra: 1
		});
		expect(result).toEqual({ timer: { ...night, weekdays: undefined } });
	});

	it('kennt nur eigene Automationen', () => {
		expect(isTimerId('horizon_timer_1797372211')).toBe(true);
		expect(isTimerId('rollo_balkon_auf')).toBe(false);
		expect(isTimerId('horizon_timer_1/../x')).toBe(false);
	});
});

describe('Automation', () => {
	it('prüft bei einmalig das volle Datum, sonst käme es jedes Jahr wieder', () => {
		const choose = buildAutomation(once, 'Steckdose').actions[0].choose;
		expect(JSON.stringify(choose[0])).toContain("== '2026-12-24'");
		expect(JSON.stringify(choose[1])).toContain("== '2026-12-26'");
	});

	it('zählt Ausschalten nach Mitternacht zum Vortag', () => {
		const [on, off] = buildAutomation(night, 'Steckdose').actions[0].choose;
		expect(on.conditions[1]).toEqual({ condition: 'time', weekday: ['fri', 'sun'] });
		expect(off.conditions[1]).toEqual({ condition: 'time', weekday: ['mon', 'sat'] });
		expect(off.conditions[2].value_template).toContain('timedelta(days=1)');
		expect(on.conditions[2].value_template).not.toContain('timedelta');
	});

	it('lässt sich zurücklesen und erkennt Änderungen aus HA', () => {
		const config = JSON.parse(JSON.stringify(buildAutomation(night, 'Steckdose')));
		expect(readAutomation(config)).toEqual({ timer: night, edited: false });
		config.triggers[0].at = '18:00:00';
		expect(readAutomation(config)?.edited).toBe(true);
		expect(readAutomation({ triggers: [] })).toBeUndefined();
	});
});

describe('Nächste Schaltung', () => {
	it('einmalig: erst an, dann aus, dann abgelaufen', () => {
		expect(nextEvent(once, new Date(2026, 11, 16))?.action).toBe('on');
		const off = nextEvent(once, new Date(2026, 11, 25));
		expect(off).toEqual({ at: new Date(2026, 11, 26, 18), action: 'off' });
		expect(nextEvent(once, new Date(2026, 11, 27))).toBeUndefined();
	});

	it('über Mitternacht: Samstag 00:30 geht sie um 01:00 aus', () => {
		expect(nextEvent(night, new Date(2026, 11, 19, 0, 30))).toEqual({
			at: new Date(2026, 11, 19, 1),
			action: 'off'
		});
	});

	it('springt zum nächsten passenden Wochentag und zum Beginn des Zeitraums', () => {
		// Mittwoch → Freitag
		expect(nextEvent(night, new Date(2026, 11, 16, 12))?.at).toEqual(new Date(2026, 11, 18, 17));
		// Zeitraum beginnt am Dienstag, 1. Dezember
		expect(nextEvent(night, new Date(2026, 9, 1))?.at).toEqual(new Date(2026, 11, 4, 17));
	});

	it('endet mit dem Zeitraum', () => {
		expect(nextEvent(night, new Date(2027, 0, 7, 12))).toBeUndefined();
	});
});

it('beschreibt Zeitpläne lesbar', () => {
	expect(describeTimer(once)).toBe('24. Dez. 2026, 18:00 an · 26. Dez. 2026, 18:00 aus');
	expect(describeTimer(night)).toBe('Fr, So · 17:00 an, 01:00 aus · ab 1. Dez. 2026 bis 6. Jan. 2027');
	expect(describeTimer({ entity_id: plug, mode: 'repeat', off: '22:00' })).toBe(
		'Täglich · 22:00 aus'
	);
});

describe('Timer in der Kopfzeile', () => {
	it('zeigt, was zuerst abläuft, sonst einen angehaltenen', () => {
		const run = (id: string, end: number) => ({ id, name: id, total: 1000, end });
		const still = { id: 'p', name: 'p', total: 9000, left: 500 };
		expect(nextTimer([], 0)).toBeUndefined();
		expect(nextTimer([still, run('spät', 9000), run('bald', 4000)], 1000)).toEqual({ name: 'bald', left: 3000, still: false, more: 2 });
		expect(nextTimer([still], 1000)).toEqual({ name: 'p', left: 500, still: true, more: 0 });
		expect(nextTimer([run('um', 500)], 1000)?.left).toBe(0);
	});
	it('hat ohne eigene Auswahl übliche Zeiten, leere Einträge zählen nicht', () => {
		expect(quickPresets({}).map((p) => p.minutes)).toEqual([1, 3, 5, 10, 15, 20, 30, 45, 60]);
		expect(quickPresets({ presets: [{ minutes: 0 }] })).toHaveLength(9);
		expect(quickPresets({ presets: [{ name: 'Tee', minutes: 4 }, {}] })).toEqual([{ name: 'Tee', minutes: 4 }]);
	});
});
