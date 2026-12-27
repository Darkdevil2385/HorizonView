/**
 * Bildschirm, Helligkeit und Ton des Geräts.
 * Sucht beim Start den Weg, der hier geht. Geht keiner, bleibt das Bild schwarz beziehungsweise wird von der App abgedunkelt.
 */
import { execFile, spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

/** Programm ohne Shell starten. `undefined`, wenn es fehlt oder scheitert. */
const execute = (cmd, args) =>
	new Promise((done) => {
		execFile(cmd, args, { timeout: 6000, env: { ...process.env, LC_ALL: 'C.UTF-8' } }, (error, out) => done(error ? undefined : String(out)));
	});
const MUTTER = ['org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig', 'PowerSaveMode'];

/** `test`: sagt, ob der Weg hier geht. `is`: true an, false aus, undefined unbekannt. */
const screens = {
	gnome: {
		test: async (run) => /^i [0-3]$/.test((await run('busctl', ['--user', 'get-property', ...MUTTER]))?.trim() ?? ''),
		set: async (run, on) => {
			// War der Schoner von GNOME schon an, läge er sonst schwarz über der App. Eine Sperre mit Passwort bleibt bestehen.
			if (on) await run('busctl', ['--user', 'call', 'org.gnome.ScreenSaver', '/org/gnome/ScreenSaver', 'org.gnome.ScreenSaver', 'SetActive', 'b', 'false']);
			return run('busctl', ['--user', 'set-property', ...MUTTER, 'i', on ? '0' : '3']);
		},
		is: async (run) => {
			const out = (await run('busctl', ['--user', 'get-property', ...MUTTER]))?.trim();
			return out ? out === 'i 0' : undefined;
		},
		idle: async (run) => {
			const out = /^t (\d+)/.exec((await run('busctl', ['--user', 'call', 'org.gnome.Mutter.IdleMonitor', '/org/gnome/Mutter/IdleMonitor/Core', 'org.gnome.Mutter.IdleMonitor', 'GetIdletime'])) ?? '')?.[1];
			return out ? Number(out) : undefined;
		}
	},
	wlopm: {
		test: async (run) => / (on|off)$/m.test((await run('wlopm', [])) ?? ''),
		set: (run, on) => run('wlopm', [on ? '--on' : '--off', '*']),
		is: async (run) => {
			const out = await run('wlopm', []);
			return out ? / on$/m.test(out) : undefined;
		}
	},
	kscreen: {
		test: async (run) => !/unknown|error|failed|^$/i.test((await run('kscreen-doctor', ['--dpms', 'show'])) ?? ''),
		set: (run, on) => run('kscreen-doctor', ['--dpms', on ? 'on' : 'off'])
	},
	xset: {
		test: async (run) => process.env.XDG_SESSION_TYPE !== 'wayland' && !process.env.WAYLAND_DISPLAY && /DPMS is/.test((await run('xset', ['q'])) ?? ''),
		// Eigene Zeiten von X aus, sonst schaltet es dazwischen
		start: async (run) => (await run('xset', ['+dpms']), await run('xset', ['dpms', '0', '0', '0']), await run('xset', ['s', 'off'])),
		set: (run, on) => run('xset', ['dpms', 'force', on ? 'on' : 'off']),
		is: async (run) => {
			const out = /Monitor is (\w+)/.exec((await run('xset', ['q'])) ?? '')?.[1];
			return out ? out === 'On' : undefined;
		}
	}
};

const LIGHTS = '/sys/class/backlight';
const lights = {
	logind: {
		test: async () => {
			try {
				return Boolean(readdirSync(LIGHTS)[0]);
			} catch {
				return false;
			}
		},
		set: (run, percent) => {
			const name = readdirSync(LIGHTS)[0];
			const max = Number(readFileSync(`${LIGHTS}/${name}/max_brightness`, 'utf8'));
			return run('busctl', ['call', 'org.freedesktop.login1', '/org/freedesktop/login1/session/auto', 'org.freedesktop.login1.Session', 'SetBrightness', 'ssu', 'backlight', name, String(Math.max(1, Math.round((max * percent) / 100)))]);
		}
	},
	ddcutil: {
		test: async (run) => /^VCP 10 C \d+ \d+/m.test((await run('ddcutil', ['getvcp', '10', '--brief'])) ?? ''),
		set: (run, percent) => run('ddcutil', ['setvcp', '10', String(percent)])
	}
};

/** Kurz und verständlich, solange es eindeutig ist: „HDMI“ statt „Internes Audio Digitales Stereo (HDMI)“ */
export function named(list) {
	const kind = ({ id }) => (/hdmi|displayport/i.test(id) ? 'HDMI' : /^bluez/.test(id) ? 'Bluetooth' : /\.usb-/.test(id) ? 'USB' : '');
	return list
		.filter((o) => o.id && !o.id.startsWith('auto_null'))
		.slice(0, 12)
		.map((o, _i, all) => ({ id: o.id, name: kind(o) && all.filter((x) => kind(x) === kind(o)).length === 1 ? kind(o) : (o.name || o.id).slice(0, 60) }));
}
/** Nummer und Name aus dem Abschnitt „Sinks“ von `wpctl status` */
const sinks = (out) => [...(/^Audio$[\s\S]*?Sinks:\n([\s\S]*?)Sources:/m.exec(out ?? '')?.[1] ?? '').matchAll(/(\d+)\. (.+?) +\[vol: /g)].map((m) => [m[1], m[2].trim()]);
/** `output`: welche Tonkarte gerade dran ist. HDMI verschwindet mit dem dunklen Bildschirm, dann springt eine andere ein. */
const percentOf = (text, factor) => (text === undefined ? undefined : Math.min(100, Math.round(Number(text) * factor)));
const sounds = {
	wpctl: {
		get: async (run) => {
			const [level, about, ids, names] = await Promise.all([run('wpctl', ['get-volume', '@DEFAULT_AUDIO_SINK@']), run('wpctl', ['inspect', '@DEFAULT_AUDIO_SINK@']), run('wpctl', ['status', '-n']), run('wpctl', ['status'])]);
			const nice = new Map(sinks(names));
			const out = /^Volume: ([\d.]+)( \[MUTED\])?/.exec(level ?? '');
			return out ? { volume: percentOf(out[1], 100), muted: Boolean(out[2]), output: /node\.name = "([^"]+)"/.exec(about ?? '')?.[1] ?? '', outputs: named(sinks(ids).map(([n, id]) => ({ id, name: nice.get(n) }))) } : undefined;
		},
		use: async (run, id) => {
			const found = sinks(await run('wpctl', ['status', '-n'])).find(([, name]) => name === id);
			return found && run('wpctl', ['set-default', found[0]]);
		},
		volume: (run, percent) => run('wpctl', ['set-volume', '@DEFAULT_AUDIO_SINK@', `${percent}%`]),
		mute: (run, muted) => run('wpctl', ['set-mute', '@DEFAULT_AUDIO_SINK@', muted ? '1' : '0'])
	},
	pactl: {
		get: async (run) => {
			const out = /(\d+)%/.exec((await run('pactl', ['get-sink-volume', '@DEFAULT_SINK@'])) ?? '')?.[1];
			if (!out) return;
			const [mute, name, all] = await Promise.all([run('pactl', ['get-sink-mute', '@DEFAULT_SINK@']), run('pactl', ['get-default-sink']), run('pactl', ['list', 'sinks'])]);
			const outputs = named([...(all ?? '').matchAll(/^\s*Name: (.+)\n\s*Description: (.+)$/gm)].map((m) => ({ id: m[1].trim(), name: m[2].trim() })));
			return { volume: percentOf(out, 1), muted: /yes|ja/i.test(mute ?? ''), output: name?.trim() ?? '', outputs };
		},
		use: (run, id) => run('pactl', ['set-default-sink', id]),
		volume: (run, percent) => run('pactl', ['set-sink-volume', '@DEFAULT_SINK@', `${percent}%`]),
		mute: (run, muted) => run('pactl', ['set-sink-mute', '@DEFAULT_SINK@', muted ? '1' : '0'])
	}
};

/** Nur für Tests: schreibt in eine Datei, statt etwas zu schalten */
export function pretend(file) {
	const state = { gnome: 'i 0', volume: { hdmi: '0.40', usb: '1.00' }, muted: false };
	let chosen = 'hdmi';
	const output = () => (state.gnome === 'i 0' ? chosen : 'usb');
	return async (cmd, args) => {
		const call = [cmd, ...args].join(' ');
		if (cmd === 'busctl' && call.includes('PowerSaveMode')) {
			if (call.includes('set-property')) state.gnome = args.slice(-2).join(' ');
			else return state.gnome;
		} else if (cmd === 'wpctl') {
			if (args[0] === 'status') {
				const line = (n, id, name) => ` │  ${output() === id ? '*' : ' '}  ${n}. ${args[1] ? id : name} [vol: ${state.volume[id]}]\n`;
				return `Audio\n ├─ Sinks:\n${line(56, 'usb', 'USB Audio')}${state.gnome === 'i 0' ? line(72, 'hdmi', 'Internes Audio (HDMI)') : ''} │  \n ├─ Sources:\n`;
			}
			if (args[0] === 'set-default') chosen = args[1] === '72' ? 'hdmi' : 'usb';
			else if (args[0] === 'inspect') return `  * node.name = "${output()}"\n`;
			else if (args[0] === 'get-volume') return `Volume: ${state.volume[output()]}${state.muted ? ' [MUTED]' : ''}\n`;
			else if (args[0] === 'set-volume') state.volume[output()] = (parseInt(args[2]) / 100).toFixed(2);
			else state.muted = args[2] === '1';
		} else if (call.endsWith('GetIdletime')) {
			try {
				return `t ${readFileSync(`${file}.idle`, 'utf8')}`;
			} catch {
				return undefined;
			}
		} else return undefined;
		writeFileSync(file, call + '\n', { flag: 'a' });
		return '';
	};
}

export class Device {
	#run;
	#screen;
	#light;
	#sound;
	#inhibitor;
	/** Was der Bildschirm sein soll. Ältere Aufträge brechen ab, wenn sich das ändert. */
	#want = true;
	constructor(run = execute, log = () => {}) {
		this.#run = run;
		this.log = log;
	}
	async find() {
		const first = async (list, ok) => {
			for (const [name, way] of Object.entries(list)) if (await ok(way)) return { name, ...way };
		};
		[this.#screen, this.#light, this.#sound] = await Promise.all([first(screens, (w) => w.test(this.#run)), first(lights, (w) => w.test(this.#run)), first(sounds, (w) => w.get(this.#run))]);
		await this.#screen?.start?.(this.#run);
		this.log(`Bildschirm: ${this.#screen?.name ?? 'nur schwarz'}, Helligkeit: ${this.#light?.name ?? 'Bild abdunkeln'}, Ton: ${this.#sound?.name ?? 'keiner'}`);
	}
	get ways() {
		return { screen: this.#screen?.name, light: this.#light?.name, sound: this.#sound?.name };
	}
	/** Schaltet und sieht nach, ob es gewirkt hat. Einschalten wird hartnäckig versucht. */
	async screen(on) {
		this.#want = on;
		if (!this.#screen) return false;
		for (let i = 0; i < (on ? 5 : 2) && this.#want === on; i++) {
			await this.#screen.set(this.#run, on);
			const now = await this.#screen.is?.(this.#run);
			if (now === undefined || now === on) return true;
			await new Promise((done) => setTimeout(done, 300));
		}
		if (this.#want === on) this.log(`Bildschirm ließ sich nicht ${on ? 'ein' : 'aus'}schalten`);
		return false;
	}
	/** Hat ihn jemand anders eingeschaltet, z. B. GNOME bei einer Berührung? */
	isOn() {
		return this.#screen?.is?.(this.#run);
	}
	/** Millisekunden seit der letzten Eingabe, falls das System es verrät */
	idle() {
		return this.#screen?.idle?.(this.#run);
	}
	/** `false`: Das Gerät kann es nicht, die App dunkelt selbst ab */
	async brightness(percent) {
		if (!this.#light) return false;
		return (await this.#light.set(this.#run, percent)) !== undefined;
	}
	sound() {
		return this.#sound?.get(this.#run);
	}
	async volume(percent) {
		await this.#sound?.volume(this.#run, percent);
		if (percent > 0) await this.#sound?.mute(this.#run, false);
	}
	/** Nimmt nur einen Ausgang, den es gerade gibt */
	async use(id) {
		if ((await this.sound())?.outputs.some((o) => o.id === id)) await this.#sound.use(this.#run, id);
	}
	async mute(muted) {
		await this.#sound?.mute(this.#run, muted);
	}
	/** GNOME soll nicht selbst abschalten, solange die App läuft. Endet die App, gilt wieder die alte Einstellung. */
	hold() {
		if (this.#screen?.name !== 'gnome' || this.#run !== execute) return;
		this.#inhibitor = spawn('gnome-session-inhibit', ['--app-id', 'horizonview-kiosk', '--reason', 'HorizonView schaltet den Bildschirm', '--inhibit', 'idle', '--inhibit-only'], { stdio: 'ignore' });
		this.#inhibitor.on('error', () => this.log('GNOME schaltet den Bildschirm weiter selbst ab'));
	}
	/** Beim Beenden nie einen dunklen Bildschirm hinterlassen */
	release() {
		this.#inhibitor?.kill();
		return this.#want ? undefined : this.screen(true);
	}
}
