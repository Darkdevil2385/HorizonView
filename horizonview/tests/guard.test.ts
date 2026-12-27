import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { judge, reads, targets, type House } from '../src/lib/guard/rules';
import { Api } from './api';

const states: Record<string, { state: string; attributes: Record<string, any> }> = {
	'cover.tor': { state: 'closed', attributes: { device_class: 'garage' } },
	'cover.rollo': { state: 'closed', attributes: { device_class: 'shutter' } },
	'lock.tuer': { state: 'locked', attributes: {} },
	'switch.pumpe': { state: 'on', attributes: {} },
	'light.flur': { state: 'off', attributes: {} },
	'group.alles': { state: 'on', attributes: { entity_id: ['light.flur', 'group.tueren'] } },
	'group.tueren': { state: 'on', attributes: { entity_id: ['lock.tuer', 'group.alles'] } }
};
const house: House = { get: (id) => states[id], members: (areas, devices) => (areas.includes('garage') ? ['cover.tor', 'light.flur'] : devices.includes('dev1') ? ['lock.tuer'] : []) };
const level = (guard: Parameters<typeof judge>[0], service: string, target: Record<string, unknown> = {}, data: Record<string, unknown> = {}, pin = true) => judge(guard, service, data, target, house, pin)?.level;
const on = { on: true };

describe('Tippschutz', () => {
	it('fragt ohne weitere Wahl nur bei Tor, Schloss und Alarmanlage', () => {
		expect(level(on, 'cover.open_cover', { entity_id: 'cover.tor' })).toBe('ask');
		expect(level(on, 'cover.toggle', { entity_id: 'cover.tor' })).toBe('ask');
		expect(level(on, 'homeassistant.toggle', { entity_id: 'cover.tor' })).toBe('ask');
		expect(level(on, 'cover.set_cover_position', { entity_id: 'cover.tor' }, { position: 40 })).toBe('ask');
		expect(level(on, 'lock.unlock', { entity_id: ['lock.tuer'] })).toBe('ask');
		expect(level(on, 'lock.open', {}, { entity_id: 'lock.tuer' })).toBe('ask');
		expect(level(on, 'alarm_control_panel.alarm_disarm', { entity_id: 'alarm_control_panel.haus' })).toBe('ask');
		for (const [service, id] of [['cover.open_cover', 'cover.rollo'], ['light.turn_on', 'light.flur'], ['switch.turn_off', 'switch.pumpe']]) expect(level(on, service, { entity_id: id }), service).toBeUndefined();
	});
	it('lässt Schließen, Absperren und Anhalten durch, außer es ist anders gewünscht', () => {
		const calls: [string, string, Record<string, unknown>?][] = [['cover.close_cover', 'cover.tor'], ['cover.stop_cover', 'cover.tor'], ['cover.set_cover_position', 'cover.tor', { position: 0 }], ['lock.lock', 'lock.tuer'], ['alarm_control_panel.alarm_arm_away', 'alarm_control_panel.haus']];
		for (const [service, id, data] of calls) {
			expect(level(on, service, { entity_id: id }, data), service).toBeUndefined();
			expect(level({ on: true, both: true }, service, { entity_id: id }, data), service).toBe('ask');
		}
		// Eine Anlage mit eigenem Code fragt schon selbst
		expect(level(on, 'alarm_control_panel.alarm_disarm', { entity_id: 'alarm_control_panel.haus' }, { code: '1' })).toBeUndefined();
	});
	it('PIN geht vor Nachfragen, ein einzelnes Gerät vor seiner Art', () => {
		const guard = { on: true, pin: ['lock', 'switch'], askFor: ['switch.pumpe'], pinFor: ['light.flur'], free: ['cover.tor'] };
		expect(level(guard, 'lock.unlock', { entity_id: 'lock.tuer' })).toBe('pin');
		expect(level(guard, 'switch.turn_off', { entity_id: 'switch.pumpe' })).toBe('ask');
		expect(level(guard, 'light.turn_on', { entity_id: 'light.flur' })).toBe('pin');
		expect(level(guard, 'cover.open_cover', { entity_id: 'cover.tor' })).toBeUndefined();
		// Ohne festgelegte PIN bleibt die Nachfrage
		expect(level(guard, 'lock.unlock', { entity_id: 'lock.tuer' }, {}, false)).toBe('ask');
		expect(level({ on: true, ask: [] }, 'lock.unlock', { entity_id: 'lock.tuer' })).toBeUndefined();
	});
	it('findet Geräte in Gruppen, Bereichen, Szenen und Skripten', () => {
		expect(level(on, 'homeassistant.turn_on', { entity_id: 'group.alles' })).toBe('ask');
		expect(targets('homeassistant.turn_on', {}, { entity_id: 'group.alles' }, house)).toEqual(['group.alles', 'light.flur', 'group.tueren', 'lock.tuer']);
		expect(level(on, 'cover.open_cover', { area_id: 'garage' })).toBe('ask');
		expect(level(on, 'light.turn_on', { area_id: ['garage'] })).toBeUndefined();
		expect(level(on, 'lock.unlock', { device_id: 'dev1' })).toBe('ask');
		expect(level(on, 'scene.apply', {}, { entities: { 'lock.tuer': 'unlocked' } })).toBe('ask');
		expect(level({ on: true, askFor: ['script.gute_nacht'] }, 'script.gute_nacht')).toBe('ask');
		// Ohne Ziel zählt die Art der Aktion
		expect(level(on, 'cover.open_cover', { entity_id: 'all' })).toBeUndefined();
		expect(level(on, 'lock.unlock', { entity_id: 'all' })).toBe('ask');
	});
	it('nennt, was passiert, und lässt reines Lesen immer durch', () => {
		expect(judge(on, 'cover.toggle', {}, { entity_id: 'cover.tor' }, house, false)?.text).toBe('{name} öffnen?');
		expect(judge({ on: true, ask: ['switch'] }, 'homeassistant.toggle', {}, { entity_id: 'switch.pumpe' }, house, false)?.text).toBe('{name} ausschalten?');
		for (const s of ['calendar.get_events', 'homeassistant.update_entity', 'weather.get_forecasts', 'adguard_pro.refresh']) expect(reads(s)).toBe(true);
		for (const s of ['cover.open_cover', 'lock.unlock', 'script.get']) expect(reads(s)).toBe(false);
	});
	it('ist aus, bis ein Admin ihn einschaltet, und jeder Schaltbefehl läuft daran vorbei', () => {
		expect(readFileSync('src/lib/ha/ha.svelte.ts', 'utf8').match(/'call_service'/g)).toHaveLength(1);
		const code = readFileSync('src/lib/guard/guard.svelte.ts', 'utf8');
		expect(code).toContain('Boolean(this.config.on)');
		expect(code).toContain('ha.guard = guard.check');
	});
});

describe('PIN auf dem Server', () => {
	const dir = mkdtempSync(join(tmpdir(), 'hv-pin-'));
	let api: Api;
	beforeAll(async () => void (api = await Api.start(dir, 'http://127.0.0.1:1')));
	afterAll(() => (api.stop(), rmSync(dir, { recursive: true, force: true })));
	const pin = async () => (await (await api.call('boot', 'GET')).json()).pin;

	it('nur Admins legen sie fest, prüfen darf jeder', async () => {
		expect(await pin()).toBe(false);
		expect((await api.call('pin/check', 'PUT', { pin: '1234' })).status).toBe(404);
		for (const bad of ['123', '123456789', 'abcd', '12 34']) expect((await api.call('pin', 'PUT', { pin: bad })).status, bad).toBe(400);
		api.admin = false;
		expect((await api.call('pin', 'PUT', { pin: '4711' })).status).toBe(403);
		api.admin = true;
		expect(await (await api.call('pin', 'PUT', { pin: '4711' })).json()).toEqual({ pin: true });
		api.admin = false;
		expect((await api.call('pin/check', 'PUT', { pin: '4711' })).status).toBe(200);
		expect((await api.call('pin/check', 'PUT', { pin: '4712' })).status).toBe(403);
		api.admin = true;
		expect(await pin()).toBe(true);
	});
	it('steht nirgends im Klartext', async () => {
		expect(readFileSync(join(dir, 'data', 'pin.json'), 'utf8')).not.toContain('4711');
		expect(await (await api.call('boot', 'GET')).text()).not.toMatch(/4711|hash|salt/);
	});
	it('bremst Raten, auch wenn viele Versuche gleichzeitig kommen', async () => {
		await api.call('pin', 'PUT', { pin: '4711' });
		const all = await Promise.all(Array.from({ length: 12 }, () => api.call('pin/check', 'PUT', { pin: '0000' })));
		expect(all.filter((r) => r.status === 403).length).toBeLessThanOrEqual(5);
		expect((await api.call('pin/check', 'PUT', { pin: '4711' })).status).toBe(429);
		// Eine neue PIN fängt von vorn an, leer entfernt sie
		await api.call('pin', 'PUT', { pin: '0815' });
		expect((await api.call('pin/check', 'PUT', { pin: '0815' })).status).toBe(200);
		expect(await (await api.call('pin', 'PUT', { pin: '' })).json()).toEqual({ pin: false });
	});
});
