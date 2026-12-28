import { expect, it, vi } from 'vitest';
import { findHints, type HintConfig, type Home } from '../src/lib/hints/find';
import { step, take, watchedCameras, type Sighting } from '../src/lib/hints/cameras';

vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
const now = new Date(2026, 11, 28, 15, 0);
const M = 60_000;
const at = (minutes: number) => now.getTime() - minutes * M;
const see = (kind: Sighting['kind'], start: number, last = start, more: Partial<Sighting> = {}): Sighting => ({ kind, start: at(start), last: at(last), on: false, camera: 'camera.hof', name: 'Hof', ...more });
const run = (sights: Sighting[], c: HintConfig = {}, more: Partial<Home> = {}) => findHints({ all: [], entry: () => undefined, now, done: [], sights, ...more }, { camera: true, ...c });

it('meldet Kameras nur auf Wunsch', () => {
	expect(run([see('person', 5)], { camera: undefined })).toEqual([]);
	const [h] = run([see('person', 5)]);
	expect([h.title, h.text, h.level, h.button!.action]).toEqual(['Person erkannt', 'Hof · 14:55', 'warn', { type: 'details', entity: 'camera.hof' }]);
});
it('verschwindet nach der eingestellten Zeit, solange nichts mehr zu sehen ist', () => {
	expect(run([see('person', 50, 31)])).toEqual([]);
	expect(run([see('person', 50, 29)]).length).toBe(1);
	expect(run([see('person', 50, 50, { on: true })]).length).toBe(1);
	expect(run([see('person', 50, 31)], { cameraMinutes: 60 }).length).toBe(1);
});
it('meldet nur Gewünschtes, Bewegung nur ohne Person', () => {
	const all = [see('person', 5), see('motion', 5), see('vehicle', 9)];
	expect(run(all).map((h) => h.title)).toEqual(['Person erkannt']);
	expect(run(all, { cameraSees: ['person', 'motion', 'vehicle'] }).map((h) => h.title)).toEqual(['Person erkannt', 'Fahrzeug erkannt']);
	expect(run(all, { cameraSees: ['motion'] }).map((h) => h.title)).toEqual(['Bewegung erkannt']);
	expect(run(all, { hide: ['camera.hof'] })).toEqual([]);
});
it('ein Haken gilt bis zur nächsten Erkennung', () => {
	const [h] = run([see('person', 5)]);
	expect(h.id).toMatch(/^[a-z]+:[\w.:-]{1,200}$/);
	const done = [{ id: h.id, stamp: h.stamp, at: 0 }];
	expect(run([see('person', 5)], {}, { done })).toEqual([]);
	expect(run([see('person', 1)], {}, { done }).length).toBe(1);
});
it('kurzes Flackern ist dieselbe Person, nach einer Minute eine neue', () => {
	let s = step(undefined, true, 0, 'person');
	s = step(s, false, 10_000, 'person');
	s = step(s, true, 40_000, 'person');
	expect(s).toEqual({ kind: 'person', start: 0, last: 40_000, on: true });
	s = step(s, false, 50_000, 'person');
	expect(step(s, true, 120_000, 'person')!.start).toBe(120_000);
	// Nach einem Neustart sind alle Sensoren „gerade“ aus gegangen
	expect(step(undefined, false, 5, 'person')).toBeUndefined();
});
it('Ereignisse melden einen Zeitpunkt und sagen selbst, was es war', () => {
	const e = (state: string, event_type?: string) => ({ entity_id: 'event.tuer', state, attributes: { event_type }, last_changed: now.toISOString() }) as any;
	const s = take(undefined, 'motion', e(now.toISOString(), 'camera_person'))!;
	expect([s.kind, s.on, s.start]).toEqual(['person', false, now.getTime()]);
	expect(take(s, 'motion', e('unavailable'))).toBe(s);
	expect(take(undefined, 'bell', e('unknown'))).toBeUndefined();
});
it('findet Kameras am Gerät, je Gerät eine, und nimmt Namen und Sensoren aus der Karte', () => {
	const entry = (entity_id: string, device_id: string, unique_id: string) => [entity_id, { entity_id, device_id, unique_id, platform: 'unifiprotect' }] as [string, any];
	const registry = new Map([entry('camera.hof_low', 'a', '1_low'), entry('camera.hof_high', 'a', '1_high'), entry('binary_sensor.hof_mensch', 'a', '1_smart_obj_person'), entry('camera.karte', 'r', 'map'), entry('camera.tor', 'b', '2'), entry('binary_sensor.tor_bewegung', 'b', '2_motion')]);
	const devices = new Map([['a', { id: 'a', name: 'Hof' }], ['b', { id: 'b', name: 'Tor' }]]) as any;
	const ids = ['camera.hof_low', 'camera.hof_high', 'camera.karte', 'camera.tor'];
	const list = (cards: any[] = [], only: string[] = []) => watchedCameras(cards, ids, () => undefined, registry, devices, only).map((w) => [w.camera, w.name, w.parts]);
	expect(list()).toEqual([['camera.hof_low', 'Hof', [['person', 'binary_sensor.hof_mensch']]], ['camera.tor', 'Tor', [['motion', 'binary_sensor.tor_bewegung']]]]);
	expect(list([{ cameras: [{ entity: 'camera.hof_high', name: 'Garten', bell: 'event.klingel' }] }], ['camera.hof_low'])).toEqual([['camera.hof_high', 'Garten', [['bell', 'event.klingel'], ['person', 'binary_sensor.hof_mensch']]]]);
});
