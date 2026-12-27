import { describe, expect, it } from 'vitest';
import { hasTriggered, inTimeRange, popupSeconds } from '../src/lib/panel';

const at = (hours: number, minutes = 0) => new Date(2026, 11, 15, hours, minutes);

describe('Auslöser aus Home Assistant', () => {
	it.each([
		['input_button.a', '2026-01-01', '2026-01-02', true, 'Taster gedrückt'],
		['input_button.a', 'unknown', '2026-01-02', true, 'erster Druck überhaupt'],
		['input_button.a', 'unavailable', '2026-01-02', false, 'HA startet neu'],
		['input_button.a', '2026-01-02', 'unavailable', false, 'HA fällt aus'],
		['binary_sensor.a', 'off', 'on', true, 'Klingel'],
		['binary_sensor.a', 'on', 'off', false, 'Klingel wieder aus'],
		['binary_sensor.a', 'on', 'on', false, 'nur ein Attribut geändert'],
		['binary_sensor.a', 'unknown', 'on', false, 'Sensor kommt zurück']
	])('%s: %s → %s = %s (%s)', (entity, before, after, expected) => {
		expect(hasTriggered(entity, { state: before }, { state: after })).toBe(expected);
	});

	it('beachtet den gewünschten Zustand und unbekannte Entitäten', () => {
		expect(hasTriggered('sensor.a', { state: 'leer' }, { state: 'person' }, { is: 'person' })).toBe(true);
		expect(hasTriggered('sensor.a', undefined, { state: 'on' })).toBe(false);
	});
});

it('Zeitbereich geht auch über Mitternacht', () => {
	expect(inTimeRange(at(23), '20:00', '07:00')).toBe(true);
	expect(inTimeRange(at(6, 59), '20:00', '07:00')).toBe(true);
	expect(inTimeRange(at(7), '20:00', '07:00')).toBe(false);
	expect(inTimeRange(at(12), '10:00', '13:00')).toBe(true);
	expect(inTimeRange(at(1), 'Unsinn', '07:00')).toBe(false);
});

it('begrenzt die Anzeigezeit', () => {
	expect([1, undefined, 9999].map(popupSeconds)).toEqual([5, 20, 600]);
});
