import type { HassEntity } from 'home-assistant-js-websocket';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
import { hasCurve, quickOf, shapeOf, warmer } from '../src/cards/buttons/shape';
import { levelOf, setLevel } from '../src/lib/entity/level';
import { lightsOn, openLocks } from '../src/lib/head';
import { glide, glideTo } from '../src/lib/ui/glide';
import { sparkOf } from '../src/lib/ui/curve';

const E = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes }) as unknown as HassEntity;

describe('Schieber-Knopf', () => {
	it('kennt den Bereich jedes Geräts', () => {
		const at = (e: HassEntity) => {
			const l = levelOf(e);
			return l && [l.value, l.min, l.max, l.step];
		};
		expect(at(E('light.a', 'on', { supported_color_modes: ['brightness'], brightness: 128 }))).toEqual([50, 0, 100, 1]);
		expect(at(E('light.a', 'off', { supported_color_modes: ['brightness'] }))).toEqual([0, 0, 100, 1]);
		expect(at(E('cover.a', 'open', { supported_features: 15, current_position: 40 }))).toEqual([40, 0, 100, 5]);
		expect(at(E('fan.a', 'on', { supported_features: 1, percentage: 66, percentage_step: 33.3 }))).toEqual([66, 0, 100, 33.3]);
		expect(at(E('media_player.a', 'playing', { supported_features: 4, volume_level: 0.34 }))).toEqual([34, 0, 100, 1]);
		expect(at(E('input_number.a', '3.5', { min: 1, max: 5, step: 0.5 }))).toEqual([3.5, 1, 5, 0.5]);
	});
	it('ohne stufenlosen Wert bleibt es ein Knopf', () => {
		const none = [E('light.a', 'on', { supported_color_modes: ['onoff'] }), E('light.a', 'unavailable', { supported_color_modes: ['brightness'] }), E('switch.a', 'on'), E('cover.a', 'open', { supported_features: 3 }), E('media_player.a', 'off', { supported_features: 4, volume_level: 0.3 }), E('number.a', 'unknown', { min: 0, max: 5 })];
		expect(none.map(levelOf)).toEqual(none.map(() => undefined));
	});
	it('Tore und Türen lassen sich nicht aus Versehen aufwischen', () => {
		for (const device_class of ['garage', 'gate', 'door']) expect(levelOf(E('cover.a', 'closed', { supported_features: 15, current_position: 0, device_class }))).toBeUndefined();
	});
	it('ruft den passenden Dienst auf', () => {
		expect([setLevel('light.a', 40), setLevel('light.a', 0), setLevel('cover.a', 25), setLevel('fan.a', 50), setLevel('media_player.a', 30), setLevel('input_number.a', 2.5)]).toEqual([
			['light.turn_on', { brightness_pct: 40 }],
			['light.turn_off', {}],
			['cover.set_cover_position', { position: 25 }],
			['fan.set_percentage', { percentage: 50 }],
			['media_player.volume_set', { volume_level: 0.3 }],
			['input_number.set_value', { value: 2.5 }]
		]);
	});
	it('zählt den Weg des Fingers in ganzen Schritten und bleibt in den Grenzen', () => {
		const range = { value: 40, min: 0, max: 100, step: 5 };
		expect([glideTo(range, 0.11), glideTo(range, -0.9), glideTo(range, 3), glideTo({ value: 0.1, min: 0, max: 1, step: 0.1 }, 0.2)]).toEqual([50, 0, 100, 0.3]);
	});
});

describe('Tippen, halten, ziehen', () => {
	function stage(range = true) {
		const log: unknown[] = [];
		const on: Record<string, (e: any) => void> = {};
		const node = { addEventListener: (n: string, f: any) => (on[n] = f), removeEventListener() {}, setPointerCapture() {}, getBoundingClientRect: () => ({ width: 200 }) };
		vi.stubGlobal('window', globalThis);
		glide({ tap: () => log.push('tippen'), hold: () => log.push('halten'), range: () => (range ? { value: 50, min: 0, max: 100, step: 1 } : undefined), move: (v) => log.push(v ?? 'zurück'), set: (v) => log.push(`=${v}`) })(node as any);
		const send = (name: string, x = 0, y = 0) => on[name]({ clientX: x, clientY: y, isPrimary: true, button: 0, pointerId: 1, detail: 1, stopPropagation() {}, preventDefault() {} });
		return { log, send };
	}
	it('Tippen schaltet, ein kleines Zittern stört nicht', () => {
		const { log, send } = stage();
		send('pointerdown'), send('pointermove', 4, 3), send('pointerup'), send('click');
		expect(log).toEqual(['tippen']);
	});
	it('Ziehen stellt den Wert erst beim Loslassen und schaltet nicht', () => {
		const { log, send } = stage();
		send('pointerdown'), send('pointermove', 20), send('pointermove', 60), send('pointerup'), send('click');
		expect(log).toEqual([60, 80, '=80']);
	});
	it('nach oben gewischt rollt nur die Seite', () => {
		const { log, send } = stage();
		send('pointerdown'), send('pointermove', 5, 30), send('pointermove', 90, 40), send('pointercancel');
		expect(log).toEqual([]);
	});
	it('ein Abbruch stellt den alten Wert wieder her', () => {
		const { log, send } = stage();
		send('pointerdown'), send('pointermove', 40), send('pointercancel');
		expect(log).toEqual([70, 'zurück']);
	});
	it('Halten zeigt Einzelheiten, danach zählt das Tippen nicht', () => {
		vi.useFakeTimers();
		const { log, send } = stage();
		send('pointerdown');
		vi.advanceTimersByTime(600);
		send('pointerup'), send('click');
		vi.useRealTimers();
		expect(log).toEqual(['halten']);
	});
	it('ohne Regler ist Ziehen nichts', () => {
		const { log, send } = stage(false);
		send('pointerdown'), send('pointermove', 60), send('pointerup');
		expect(log).toEqual([]);
	});
});

describe('Formen', () => {
	it('der Knopf geht vor der Karte', () => {
		expect([shapeOf({}, { view: 'pill' }), shapeOf({ view: 'fill' }, { view: 'pill' }), shapeOf({ view: 'tile' }, { view: 'pill' }), shapeOf({ view: 'quatsch' }), shapeOf({})]).toEqual(['pill', 'fill', '', '', '']);
	});
	it('Pillen bekommen passende Tasten, aber nur wenn sie etwas bewirken', () => {
		expect([quickOf(E('climate.a', 'heat', { temperature: 21 })), quickOf(E('climate.a', 'off', { temperature: 21 })), quickOf(E('climate.a', 'heat_cool', { temperature: null })), quickOf(E('cover.a', 'open')), quickOf(E('media_player.a', 'playing')), quickOf(E('media_player.a', 'off')), quickOf(E('light.a', 'on')), quickOf(E('cover.a', 'unavailable'))]).toEqual(['climate', undefined, undefined, 'cover', 'media', undefined, undefined, undefined]);
	});
	it('Wunschtemperatur bleibt in den Grenzen des Geräts', () => {
		const e = E('climate.a', 'heat', { min_temp: 16, max_temp: 22, target_temp_step: 0.5 });
		expect([warmer(e, 21, 1), warmer(e, 22, 1), warmer(e, 16, -1)]).toEqual([21.5, 22, 16]);
	});
	it('Kurve nur bei Zahlen', () => {
		expect(['sensor.a', 'input_number.a', 'light.a', ''].map((entity) => hasCurve({ entity }))).toEqual([true, true, false, false]);
	});
	it('die Kurve reicht bis jetzt, auch wenn der letzte Wert älter ist', () => {
		expect(sparkOf([{ time: 0, value: 1 }, { time: 50, value: 3 }], 0, 100)!.line).toMatch(/100\.0 6\.0$/);
		expect(sparkOf([{ time: 40, value: 5 }], 0, 100)!.line).toMatch(/^M40\.0 50\.0/);
		expect(sparkOf([], 0, 100)).toBeUndefined();
	});
});

it('Status-Leiste zählt Lampen und offene Schlösser, ohne Gruppen und Ausgenommenes', () => {
	const all = [E('light.a', 'on'), E('light.b', 'off'), E('light.gruppe', 'on', { entity_id: ['light.a'] }), E('light.c', 'on'), E('switch.a', 'on', { device_class: 'outlet' }), E('lock.a', 'unlocked'), E('lock.b', 'locked'), E('lock.c', 'unavailable')];
	expect(lightsOn(all, () => undefined, ['light.c'])).toEqual(['light.a']);
	expect(openLocks(all, () => undefined)).toEqual(['lock.a']);
});
