import { describe, expect, it } from 'vitest';
import { BRANDS, commandCall, crossOf, extraKeys, groupsOf, keyCall, ownKey, targetOf, type Key } from '../src/cards/media/remotes';
import { toneOf } from '../src/cards/media/tone';
import type { EntityEntry } from '../src/lib/ha/ha.svelte';

type Row = [id: string, platform?: string, device?: string];
/** Haus aus Einträgen. Ohne Integration steht die Entität nicht in der Geräteliste. */
const house = (...rows: Row[]) => {
	const entries = rows.filter((r) => r[1]).map(([entity_id, platform, device_id = 'd']): EntityEntry => ({ entity_id, platform, device_id }));
	const entry = (id: string) => entries.find((e) => e.entity_id === id);
	return { entry, mates: (id: string) => (entry(id) ? entries.filter((e) => e.device_id === entry(id)!.device_id) : []), has: (id: string) => rows.some((r) => r[0] === id) };
};
const tv = (attributes = {}) => ({ entity_id: 'media_player.tv', attributes });
const adb = { entity_id: 'media_player.stick', attributes: { adb_response: null } };

describe('Fernbedienung finden', () => {
	it.each([['samsungtv', 'samsung'], ['apple_tv', 'apple'], ['braviatv', 'sony'], ['philips_js', 'philips'], ['panasonic_viera', 'panasonic'], ['roku', 'roku'], ['vizio', 'vizio'], ['androidtv_remote', 'android']])('%s: am selben Gerät, auch mit anderem Namen', (platform, brand) => {
		expect(targetOf(tv(), undefined, {}, house(['media_player.tv', platform], ['remote.wohnzimmer_2', platform]))).toEqual({ brand, id: 'remote.wohnzimmer_2' });
	});
	it.each([['webostv', 'lg'], ['kodi', 'kodi'], ['skyq', 'sky'], ['androidtv', 'adb']])('%s: Befehl geht an den Player', (platform, brand) => {
		expect(targetOf(tv(), undefined, {}, house(['media_player.tv', platform]))).toEqual({ brand, id: 'media_player.tv' });
	});
	it('Fernseher, der auch als Cast bekannt ist', () => {
		expect(targetOf(tv(), undefined, {}, house(['media_player.tv', 'cast'], ['media_player.lg', 'webostv']))).toEqual({ brand: 'lg', id: 'media_player.lg' });
		expect(targetOf(tv(), undefined, {}, house(['media_player.tv', 'cast'], ['remote.anderer', 'samsungtv', 'x']))).toBeUndefined();
	});
	it('ohne Geräteliste wie bisher: Android TV Remote, sonst ADB', () => {
		expect(targetOf(tv({ assumed_state: true }), adb, {}, house(['media_player.tv'], ['remote.tv']))).toEqual({ brand: 'android', id: 'remote.tv' });
		expect(targetOf(tv({ assumed_state: true }), adb, {}, house(['media_player.tv']))).toEqual({ brand: 'adb', id: 'media_player.stick' });
		expect(targetOf(tv(), undefined, {}, house(['media_player.tv'], ['remote.tv']))).toBeUndefined();
	});
	it('selbst gewählt geht vor', () => {
		const home = house(['media_player.tv', 'samsungtv'], ['remote.tv', 'samsungtv'], ['remote.harmony', 'harmony', 'h'], ['remote.apfel', 'apple_tv', 'a']);
		expect(targetOf(tv(), adb, { remote: 'remote.harmony' }, home)).toEqual({ brand: 'other', id: 'remote.harmony' });
		expect(targetOf(tv(), adb, { remote: 'remote.apfel' }, home)).toEqual({ brand: 'apple', id: 'remote.apfel' });
		expect(targetOf(tv(), adb, { remote: 'remote.harmony', brand: 'sony' }, home)?.brand).toBe('sony');
		expect(targetOf(tv(), adb, { brand: 'adb' }, home)).toEqual({ brand: 'adb', id: 'media_player.stick' });
	});
});
describe('Tasten', () => {
	it('schickt je Marke den richtigen Befehl', () => {
		const call = (brand: string, key: Key) => keyCall({ brand, id: 'x.y' }, key);
		expect(call('android', 'ok')).toEqual(['remote.send_command', { command: 'DPAD_CENTER' }, 'x.y']);
		expect(call('adb', 'ok')).toEqual(['androidtv.adb_command', { command: 'input keyevent 23' }, 'x.y']);
		expect(call('adb', '9')).toEqual(['androidtv.adb_command', { command: 'input keyevent 16' }, 'x.y']);
		expect(call('apple', 'back')).toEqual(['remote.send_command', { command: 'menu' }, 'x.y']);
		expect(call('samsung', 'blue')).toEqual(['remote.send_command', { command: 'KEY_CYAN' }, 'x.y']);
		expect(call('lg', 'ok')).toEqual(['webostv.button', { button: 'ENTER' }, 'x.y']);
		expect(call('kodi', 'up')).toEqual(['kodi.call_method', { method: 'Input.Up' }, 'x.y']);
		expect(call('sky', 'back')).toEqual(['media_player.play_media', { media_content_type: 'skyq', media_content_id: 'backup' }, 'x.y']);
		expect([call('apple', 'red'), call('other', 'ok'), keyCall(undefined, 'ok')]).toEqual([undefined, undefined, undefined]);
	});
	it('jede Marke hat Kreuz, Zurück und Startseite', () => {
		for (const [id, b] of Object.entries(BRANDS)) if (id !== 'other') for (const key of ['up', 'down', 'left', 'right', 'ok', 'back', 'home'] as Key[]) expect(b.keys[key], `${id} ${key}`).toBeTruthy();
	});
	it('das Kreuz füllt Lücken, der Rest steht in Gruppen', () => {
		const has = (brand: string) => (key: Key) => Boolean(BRANDS[brand].keys[key]);
		expect(crossOf(has('android'))).toEqual(['back', 'up', 'home', 'left', 'ok', 'right', 'menu', 'down', 'stop']);
		expect(crossOf(has('lg'))[8]).toBe('exit');
		expect(crossOf(has('kodi'))[8]).toBeUndefined();
		expect(groupsOf(has('apple')).map((g) => g.id)).toEqual(['more', 'channels']);
		for (const brand of Object.keys(BRANDS)) {
			const all = [...crossOf(has(brand)), ...groupsOf(has(brand)).flatMap((g) => g.keys)].filter(Boolean);
			expect(new Set(all).size).toBe(all.length);
			expect(all.length).toBe(Object.keys(BRANDS[brand].keys).filter((k) => !['rewind', 'forward'].includes(k)).length);
		}
	});
	it('eigene Tasten: ersetzen, dazunehmen, mehrere Befehle', () => {
		const own = [{ key: 'ok', command: 'Select', device: 'TV' }, { name: 'Netflix', command: 'KEY_NETFLIX' }, { name: 'leer' }, { key: 'up' }];
		expect([ownKey(own, 'ok')?.command, ownKey(own, 'up'), extraKeys(own).map((o) => o.name)]).toEqual(['Select', undefined, ['Netflix']]);
		const to = { brand: 'other', id: 'remote.h' };
		expect(commandCall(to, 'Select', 'TV')).toEqual(['remote.send_command', { command: 'Select', device: 'TV' }, 'remote.h']);
		expect(commandCall(to, 'Menu, Down ,')?.[1]).toEqual({ command: ['Menu', 'Down'] });
		expect(commandCall({ brand: 'android', id: 'remote.h' }, 'text:Hallo, du')?.[1]).toEqual({ command: 'text:Hallo, du' });
	});
});
it('Klang bei Sonos: am festen Schlüssel, in fester Reihenfolge', () => {
	const e = (entity_id: string, translation_key?: string, more = {}): EntityEntry => ({ entity_id, translation_key, ...more });
	const mates = [e('number.k_hohen', 'treble'), e('number.k_bass', 'bass'), e('switch.k_a', undefined, { unique_id: 'RINCON_1-night_mode' }), e('switch.k_licht', 'status_light'), e('number.k_s', 'music_surround_level'), e('switch.k_l', 'loudness', { hidden_by: 'user' }), e('sensor.k_bass', 'bass')];
	expect(toneOf(mates)).toEqual([{ id: 'switch.k_a', label: 'Nachtmodus' }, { id: 'number.k_bass', label: 'Bass' }, { id: 'number.k_hohen', label: 'Höhen' }, { id: 'number.k_s', label: 'Surround bei Musik' }]);
});
