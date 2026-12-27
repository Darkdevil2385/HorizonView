import assert from 'node:assert/strict';
import test from 'node:test';
import { Device, named } from '../src/device.js';
import { cleanScreen, isNight, screenNow } from '../src/rules.js';

/** Gerät aus Antworten: Schlüssel ist der Anfang des Befehls */
function box(answers) {
	const calls = [];
	return { calls, run: async (cmd, args) => (calls.push([cmd, ...args].join(' ')), Object.entries(answers).find(([start]) => calls.at(-1).startsWith(start))?.[1]) };
}
test('GNOME mit wpctl', async () => {
	let mode = 'i 0';
	const calls = [];
	const d = new Device(async (cmd, args) => {
		calls.push([cmd, ...args].join(' '));
		if (cmd === 'wpctl') return 'Volume: 0.40 [MUTED]\n';
		if (cmd !== 'busctl') return undefined;
		if (args.includes('GetIdletime')) return 't 1234\n';
		if (args.includes('set-property')) return ((mode = args.slice(-2).join(' ')), '');
		return `${mode}\n`;
	});
	await d.find();
	assert.deepEqual(d.ways, { screen: 'gnome', light: undefined, sound: 'wpctl' });
	assert.equal(await d.screen(false), true);
	assert.equal(mode, 'i 3');
	assert.equal(await d.isOn(), false);
	assert.equal(await d.idle(), 1234);
	await d.release();
	assert.equal(mode, 'i 0', 'beim Beenden wieder an');
	assert.ok(calls.some((c) => c.endsWith('ScreenSaver SetActive b false')), 'Schoner von GNOME aufgehoben');
	assert.deepEqual(await d.sound(), { volume: 40, muted: true, output: '', outputs: [] });
	await d.volume(55);
	assert.ok(calls.includes('wpctl set-volume @DEFAULT_AUDIO_SINK@ 55%') && calls.includes('wpctl set-mute @DEFAULT_AUDIO_SINK@ 0'));
	assert.equal(await d.brightness(50), false);
});
test('Raspberry mit wlopm, Helligkeit über ddcutil, pactl', async () => {
	const b = box({ 'wlopm --': '', wlopm: 'HDMI-A-1 on\n', 'ddcutil getvcp': 'VCP 10 C 60 100\n', 'ddcutil setvcp': '', 'pactl get-sink-volume': 'Volume: front-left: 26214 /  40% / -23 dB', 'pactl get-sink-mute': 'Mute: no' });
	const d = new Device(b.run);
	await d.find();
	assert.deepEqual(d.ways, { screen: 'wlopm', light: 'ddcutil', sound: 'pactl' });
	assert.equal(await d.brightness(30), true);
	assert.ok(b.calls.includes('ddcutil setvcp 10 30'));
	assert.deepEqual(await d.sound(), { volume: 40, muted: false, output: '', outputs: [] });
});
test('Einschalten wird mehrfach versucht, ein neuer Auftrag hat Vorrang', async () => {
	const b = box({ 'wlopm --': '', wlopm: 'HDMI-A-1 off\n' });
	const d = new Device(b.run);
	await d.find();
	assert.equal(await d.screen(true), false);
	assert.equal(b.calls.filter((c) => c === 'wlopm --on *').length, 5);
	const [on] = await Promise.all([d.screen(true), d.screen(false)]);
	assert.equal(on, false);
	assert.equal(b.calls.filter((c) => c === 'wlopm --on *').length, 6);
});
test('Gerät ohne alles', async () => {
	const d = new Device(async () => undefined);
	await d.find();
	assert.deepEqual(d.ways, { screen: undefined, light: undefined, sound: undefined });
	assert.equal(await d.screen(false), false);
	assert.equal(await d.sound(), undefined);
	await d.volume(10);
});
test('Nacht über Mitternacht und Werte prüfen', () => {
	const at = (h, m = 0) => new Date(2026, 0, 1, h, m);
	const night = { on: true, from: '22:00', to: '06:30' };
	assert.deepEqual([21, 22, 0, 6, 7].map((h) => isNight(night, at(h))), [false, true, true, true, false]);
	assert.equal(isNight(night, at(6, 30)), false);
	assert.deepEqual([12, 13, 15].map((h) => isNight({ on: true, from: '13:00', to: '15:00' }, at(h))), [false, true, false]);
	assert.equal(isNight({ ...night, on: false }, at(23)), false);
	assert.equal(isNight({ on: true, from: '08:00', to: '08:00' }, at(8)), false);
	const s = cleanScreen({ off: 'x', brightness: 0, night: { on: true, from: '25:00', brightness: 33.4, off: 0 } });
	assert.deepEqual(s, { off: 5, brightness: 100, night: { on: true, from: '22:00', to: '06:00', off: 0, brightness: 33 } });
	assert.deepEqual(screenNow(s, at(23)), { off: 0, brightness: 33 });
	assert.deepEqual(screenNow(s, at(12)), { off: 5, brightness: 100 });
});
test('Tonausgänge: lesen, kurz benennen, umstellen', async () => {
	const status = (a, b) => `PipeWire\n └─ Clients:\n        33. WirePlumber [1.4.2]\n\nAudio\n ├─ Devices:\n │      48. karte [alsa]\n │  \n ├─ Sinks:\n │      56. ${a}   [vol: 1.00]\n │  *   72. ${b} [vol: 0.58]\n │  \n ├─ Sources:\n │  *   57. mikro [vol: 1.00]\n`;
	const [usb, hdmi] = ['alsa_output.usb-X_Audio-00.analog-stereo', 'alsa_output.pci-0000_00_1f.3.hdmi-stereo'];
	const b = box({ 'wpctl get-volume': 'Volume: 0.58\n', 'wpctl inspect': `  * node.name = "${hdmi}"\n`, 'wpctl status -n': status(usb, hdmi), 'wpctl status': status('USB Audio Analoges Stereo', 'Internes Audio (HDMI)'), 'wpctl set-default': '' });
	const d = new Device(b.run);
	await d.find();
	assert.deepEqual(await d.sound(), { volume: 58, muted: false, output: hdmi, outputs: [{ id: usb, name: 'USB' }, { id: hdmi, name: 'HDMI' }] });
	await d.use(usb);
	assert.ok(b.calls.includes('wpctl set-default 56'));
	await d.use('erfunden');
	assert.equal(b.calls.filter((c) => c.includes('set-default')).length, 1);
	// Zwei gleiche behalten ihren vollen Namen
	assert.deepEqual(named([{ id: 'a.hdmi-1', name: 'Links' }, { id: 'b.hdmi-2', name: 'Rechts' }, { id: 'auto_null', name: 'x' }]).map((o) => o.name), ['Links', 'Rechts']);
	const p = box({ 'pactl get-sink-volume': '/  40% /', 'pactl get-sink-mute': 'Mute: no', 'pactl get-default-sink': 'kopf\n', 'pactl list sinks': 'Sink #1\n\tState: IDLE\n\tName: kopf\n\tDescription: Kopfhörer\n', 'pactl set-default-sink': '' });
	const e = new Device(p.run);
	await e.find();
	assert.deepEqual((await e.sound()).outputs, [{ id: 'kopf', name: 'Kopfhörer' }]);
	await e.use('kopf');
	assert.ok(p.calls.includes('pactl set-default-sink kopf'));
});
