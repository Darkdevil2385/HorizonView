import type { HassEntity } from 'home-assistant-js-websocket';
import { expect, it, vi } from 'vitest';
import { findTopics, FOR, CARD_TIPS, TOPICS } from '../src/editor/help';
import { cards } from '../src/cards';
import { isVisible } from '../src/lib/frame';
import { hasTriggered } from '../src/lib/panel';
import { matches } from '../src/lib/rules';
import { kindOf, isOpen, ruleText, statesOf, wordFor } from '../src/lib/states';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
const e = (entity_id: string, state: string, attributes: object = {}) => ({ entity_id, state, attributes }) as HassEntity;
const get = (...list: HassEntity[]) => (id?: string) => list.find((x) => x.entity_id === id);

it('erkennt Zahl, Zustand, Zeitpunkt und Taster', () => {
	expect([
		e('sensor.t', 'unavailable', { unit_of_measurement: '°C' }), e('sensor.n', '3'), e('sensor.s', 'run'), e('select.p', '30', { options: ['30', '40'] }),
		e('sensor.ende', '2026-01-01T10:00:00Z', { device_class: 'timestamp' }), e('input_button.k', 'unknown'), e('light.a', 'on')
	].map((x) => kindOf(x))).toEqual(['number', 'number', 'state', 'state', 'time', 'press', 'state']);
	expect(isOpen(e('sensor.s', 'run'))).toBe(true);
	expect(isOpen(e('sensor.s', 'run', { options: ['run'] }))).toBe(false);
});
it('nennt die möglichen Zustände', () => {
	expect(statesOf(e('lock.a', 'open'))).toEqual(['locked', 'unlocked', 'jammed', 'open']);
	expect(statesOf(e('climate.a', 'unavailable', { hvac_modes: ['off', 'heat'] }))).toEqual(['off', 'heat']);
	expect(statesOf(e('person.a', 'Arbeit'), '', ['Arbeit', 'Schule'])).toEqual(['home', 'not_home', 'Arbeit', 'Schule']);
	expect(statesOf(e('sensor.w', 'run'), '', [], ['ready', 'unknown', 'run'])).toEqual(['ready', 'run']);
	expect(statesOf(undefined, 'light.weg')).toEqual(['on', 'off']);
	expect([wordFor('on', e('binary_sensor.f', 'off', { device_class: 'window' })), wordFor('rainy', e('weather.a', 'sunny'))]).toEqual(['Offen', 'Regen']);
});
it('schreibt Bedingungen in Worten', () => {
	const temp = e('sensor.t', '20', { unit_of_measurement: '°C' });
	expect([ruleText({ above: 20 }, temp), ruleText({ above: '0,5', below: 3 }, temp), ruleText({ above: 1, below: 3, not: true }, temp), ruleText({ is: ['home', 'not_home'] }, e('person.a', 'home')), ruleText({}, temp)])
		.toEqual(['über 20 °C', '0,5 bis 3 °C', 'nicht 1 bis 3 °C', 'Zuhause oder Unterwegs', '']);
});
it('Listen, alte Texte mit Komma und Null zählen richtig', () => {
	const at = (state: string) => get(e('sensor.a', state));
	expect(matches({ entity: 'sensor.a', is: ['Eco 40, 60'] }, at('Eco 40, 60'))).toBe(true);
	expect(matches({ entity: 'sensor.a', is: 'off, on' }, at('on'))).toBe(true);
	expect(matches({ entity: 'sensor.a', is: '1' }, at('1.0'))).toBe(true);
	expect(matches({ entity: 'sensor.a', above: '0,5' }, at('0.6'))).toBe(true);
	expect(matches({ entity: 'sensor.a', is: [] }, at('0.6'))).toBe(false);
	const card = (frame: object) => ({ id: 'a', type: 'text', config: {}, frame }) as any;
	expect(isVisible(card({ visible: [{ entity: 'sensor.a', above: 0 }] }), at('5'), false)).toBe(true);
	expect(isVisible(card({ visible: [{ entity: 'sensor.a', above: 0 }] }), at('-5'), false)).toBe(false);
});
it('alle Bedingungen oder eine', () => {
	const now = get(e('light.a', 'on'), e('light.b', 'off'));
	const visible = [{ entity: 'light.a' }, { entity: 'light.b' }];
	const card = (match?: 'any') => ({ id: 'a', type: 'text', config: {}, frame: { visible, match } }) as any;
	expect([isVisible(card(), now, false), isVisible(card('any'), now, false)]).toEqual([false, true]);
});
it('Kamera-Fenster: nur der Wechsel in die Bedingung löst aus', () => {
	const go = (a: string, b: string, rule: object) => hasTriggered('sensor.a', { state: a }, { state: b }, rule);
	expect([go('5', '30', { above: 20 }), go('30', '31', { above: 20 }), go('home', 'not_home', { is: ['home'], not: true }), go('person', 'auto', { is: ['person', 'auto'] }), go('on', 'off', { not: true })]).toEqual([true, false, true, false, true]);
});
it('Hilfe: Themen gibt es, Suche findet sie', () => {
	const ids = TOPICS.map((x) => x.id);
	expect(new Set(ids).size).toBe(ids.length);
	expect(Object.values(FOR).flat().filter((id) => !ids.includes(id))).toEqual([]);
	expect(Object.keys(CARD_TIPS).filter((type) => !cards.some((c) => c.type === type))).toEqual([]);
	expect(findTopics('groesse')).toEqual([]);
	expect(findTopics('ruckelt')[0].id).toBe('slow');
	expect(findTopics('Räume')[0].id).toBe('rooms');
});
