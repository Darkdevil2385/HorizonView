import type { HassEntity } from 'home-assistant-js-websocket';
import { expect, test } from 'vitest';
import { batteryOf } from '../src/cards/presence/logic';
import { planText } from '../src/cards/covers/plans';
import { roomInfo } from '../src/cards/room/logic';
import { canTilt, lookOf } from '../src/lib/entity/coverLook';
import type { EntityEntry } from '../src/lib/ha/ha.svelte';

const all: Record<string, HassEntity> = {};
const E = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => (all[entity_id] = { entity_id, state, attributes } as HassEntity);
const get = (id: string) => all[id];
const text = (show: string[], ids: string[], lights: string[] = [], watts?: number) => roomInfo(show, ids, lights, get, watts).map((x) => x.text);

E('light.a', 'on'); E('light.b', 'off');
E('binary_sensor.f', 'on', { device_class: 'window' }); E('binary_sensor.m', 'off', { device_class: 'motion' });
E('cover.a', 'open', { device_class: 'curtain', supported_features: 143 }); E('cover.b', 'closed'); E('cover.weg', 'unavailable', { device_class: 'garage' });
E('climate.a', 'heat', { temperature: 21.5 }); E('climate.off', 'off', { temperature: 20 });
E('media_player.a', 'playing', { media_title: 'Lied' }); E('lock.a', 'unlocked');

test('Raum meldet nur, was zutrifft, in der gewählten Reihenfolge', () => {
	expect(text(['open', 'lights', 'motion'], ['binary_sensor.f', 'binary_sensor.m'], ['light.a', 'light.b'])).toEqual(['1 offen', '1 Licht an']);
	expect(text(['lights', 'open', 'covers', 'climate', 'media', 'locks', 'power'], [])).toEqual([]);
	expect(text(['power'], [], [], 0)).toEqual(['0 W']);
});
test('Rollos im Raum zählen nur, wenn sie erreichbar sind', () => {
	expect(text(['covers'], ['cover.a', 'cover.b', 'cover.weg'])).toEqual(['1 von 2 Rollos offen']);
	expect(text(['covers'], ['cover.b'])).toEqual(['Rollo zu']);
	expect(text(['covers'], ['cover.weg'])).toEqual([]);
});
test('Klima, Musik und Schloss', () => {
	expect(text(['climate'], ['climate.a'])).toEqual(['Heizen 21,5°']);
	expect(text(['climate'], ['climate.off'])).toEqual(['Aus']);
	expect(text(['media'], ['media_player.a'])).toEqual(['Lied']);
	expect(roomInfo(['locks'], ['lock.a'], [], get)[0]).toMatchObject({ text: 'Entriegelt', warn: true });
});
test('Bild des Rollos nach Art, eigene Wahl geht vor', () => {
	expect([lookOf(all['cover.a']), lookOf(all['cover.b']), lookOf(all['cover.weg']), lookOf(all['cover.a'], 'gate')]).toEqual(['curtain', 'shutter', 'gate', 'gate']);
	expect([canTilt(all['cover.a']), canTilt(all['cover.b'])]).toEqual([true, false]);
	expect(planText({ enabled: true, open_time: '07:15', close_time: '21:30' })).toBe('auf 07:15 · zu 21:30');
	expect(planText({ enabled: false, open_time: '07:15', close_time: '21:30' })).toBe('');
});
test('Akku kommt vom Gerät des Trackers', () => {
	const who = E('person.a', 'home', { source: 'device_tracker.a' });
	E('sensor.a_akku', '80', { device_class: 'battery' }); E('sensor.fremd', '5', { device_class: 'battery' });
	const list = [['device_tracker.a', 'x'], ['sensor.fremd', 'y'], ['sensor.a_akku', 'x']].map(([entity_id, device_id]) => [entity_id, { entity_id, device_id }] as [string, EntityEntry]);
	expect(batteryOf(who, new Map(list), get)).toBe('sensor.a_akku');
	expect(batteryOf(who, new Map(list.slice(0, 2)), get)).toBeUndefined();
	// Ohne Gerät darf nicht irgendein Akku ohne Gerät herhalten
	expect(batteryOf(who, new Map([['device_tracker.a', { entity_id: 'device_tracker.a' }], ['sensor.fremd', { entity_id: 'sensor.fremd' }]]), get)).toBeUndefined();
});
