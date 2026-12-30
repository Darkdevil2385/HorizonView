import { app, BaseWindow, ipcMain, Menu, powerSaveBlocker, screen as displays, session, WebContentsView } from 'electron';
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { hostname, networkInterfaces, totalmem } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Config } from './config.js';
import { Device, pretend } from './device.js';
import { Link } from './link.js';
import { approve, install } from './update.js';
import { candidates, cleanScreen, Crashes, isText, judge, KEYS, mayListen, memoryAdvice, memoryLimit, ownOrigins, plain, returnTo, screenNow, waitFor } from './rules.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PRELOAD = join(HERE, 'preload.cjs');
const OVERLAY = pathToFileURL(join(HERE, 'pages', 'overlay.html')).href;
/** Nur für Tests: normales Fenster neben dem Bildschirm und kürzere Zeiten */
const TEST = process.env.HVK_TEST === '1';
const PACE = TEST ? 0.1 : 1;

app.setName('horizonview-kiosk');
if (process.env.HVK_DATA) app.setPath('userData', process.env.HVK_DATA);
const config = new Config(app.getPath('userData'));

// Musik und Klingelton dürfen ohne Antippen losgehen
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('overscroll-history-navigation', '0');
app.commandLine.appendSwitch('disable-pinch');
// Nach fünf Minuten im Dunkeln liefe die Uhr der Seite nur noch einmal je Minute. Der Küchentimer käme dann zu spät.
app.commandLine.appendSwitch('disable-features', [app.commandLine.getSwitchValue('disable-features'), 'IntensiveWakeUpThrottling'].filter(Boolean).join(','));
// Mit automatischer Anmeldung bleibt der Schlüsselbund zu, sonst stünde beim Start eine Passwortfrage da
app.commandLine.appendSwitch('password-store', 'basic');
// Der Assistent im Dashboard hört nur auf Knopfdruck zu. Über http gäbe Chromium das Mikrofon sonst nie frei.
const own = ownOrigins(config.data.url);
if (own.length) app.commandLine.appendSwitch('unsafely-treat-insecure-origin-as-secure', own.join(','));
Menu.setApplicationMenu(null);

const LOG = join(app.getPath('userData'), 'log.txt');
function log(...parts) {
	const line = `${new Date().toISOString()} ${parts.join(' ')}`;
	console.log(line);
	try {
		mkdirSync(dirname(LOG), { recursive: true });
		if (statSync(LOG, { throwIfNoEntry: false })?.size > 300_000) renameSync(LOG, `${LOG}.old`);
		appendFileSync(LOG, `${line}\n`);
	} catch {
		// Voller Datenträger: Das Dashboard ist wichtiger als das Protokoll
	}
}

/** @type {BaseWindow} */
let win;
/** Das Dashboard. Eigene Ansicht, damit sie im Dunkeln wirklich ruhen kann. @type {WebContentsView} */
let dash;
/** @type {WebContentsView} */
let over;
/** @type {WebContentsView | undefined} */
let extern;
/** Was über dem Dashboard liegt: '', 'setup', 'offline', 'menu', 'display', 'link' oder 'sleep' */
let layer = '';
let problem = {};
let attempt = 0;
let retry;
let slow;
let hang;
let lastInput = Date.now();
let failed = false;
let blanks = 0;
/** Selbst beendet, um Speicher freizugeben */
let expected = false;
let quitting = false;
const device = new Device(process.env.HVK_PRETEND ? pretend(process.env.HVK_PRETEND) : undefined, log);
const crashes = new Crashes(3, 60_000);

// ---------- Fenster ----------
const prefs = (role) => ({ preload: PRELOAD, additionalArguments: [`--hvk-role=${role}`, `--hvk-keyboard=${config.data.keyboard}`], contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false });
// Im Vollbild ist vom Rahmen nichts zu sehen. Auf dem Linux-Desktop gibt er die Titelleiste zum Verschieben.
/** Größe als Fenster: lässt auf jedem Bildschirm rundum Platz, sonst zöge GNOME es gleich wieder groß */
function windowSize() {
	const { width, height } = displays.getPrimaryDisplay().workAreaSize;
	return { width: Math.min(1280, Math.round(width * 0.75)), height: Math.min(760, Math.round(height * 0.75)) };
}
const frame = () => (TEST ? { width: 1000, height: 700, x: -4000, y: 0, frame: false, skipTaskbar: true, focusable: false } : { ...windowSize(), minWidth: 480, minHeight: 360, center: true, fullscreen: true, frame: true, icon: join(HERE, 'icon.png') });

let testFull = true;
const isFull = () => (TEST ? testFull : win.isFullScreen());
function full(on) {
	if (isFull() === on) return;
	if (TEST) {
		testFull = on;
		return log(on ? 'Vollbild' : 'Als Fenster');
	}
	if (on && win.isMinimized()) win.restore();
	win.setFullScreen(on);
}
function fit() {
	const { width, height } = win.getContentBounds();
	for (const view of [dash, over, extern]) view?.setBounds({ x: 0, y: 0, width, height });
}
function createWindow() {
	win = new BaseWindow({ ...frame(), show: false, backgroundColor: '#14161f', title: 'HorizonView', autoHideMenuBar: true });
	dash = new WebContentsView({ webPreferences: prefs('page') });
	dash.setBackgroundColor('#14161f');
	win.contentView.addChildView(dash);
	over = new WebContentsView({ webPreferences: prefs('local') });
	over.setBackgroundColor('#00000000');
	over.setVisible(false);
	win.contentView.addChildView(over);
	fit();
	win.on('resize', fit);
	// Wischen vom oberen Rand macht unter GNOME ein Fenster daraus
	let left = 0;
	let placing;
	win.on('leave-full-screen', () => {
		left = Date.now();
		log('Als Fenster');
		// Nach dem Vollbild ein Fenster, das man auch verschieben kann
		if (win.isMaximized()) win.unmaximize();
		fit();
		// Unter Wayland darf nur der Desktop Fenster setzen, und in die Mitte stellt er nur neue.
		// Unseres entstand im Vollbild und läge sonst mit der Titelleiste unter der Leiste von GNOME.
		clearTimeout(placing);
		placing = setTimeout(() => {
			if (quitting || win.isDestroyed() || win.isFullScreen() || win.isMinimized()) return;
			left = Date.now();
			const { width, height } = windowSize();
			win.hide();
			win.setSize(width, height);
			win.center();
			win.show();
			fit();
		}, 250);
	});
	// Der Knopf neben dem X soll das Dashboard ganz groß machen, ohne Leiste oben
	win.on('maximize', () => {
		if (TEST) return;
		const wanted = Date.now() - left > 1000;
		// Sonst bliebe es nach dem Vollbild maximiert, statt als Fenster in die Mitte zu kommen
		win.unmaximize();
		if (wanted) setTimeout(() => !win.isDestroyed() && full(true), 150);
	});
	win.on('enter-full-screen', () => (log('Vollbild'), fit()));
	win.once('closed', () => app.quit());
	void over.webContents.loadURL(OVERLAY);
	over.webContents.on('before-input-event', touched);
	over.webContents.on('will-navigate', (e) => e.preventDefault());
	over.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
	over.webContents.on('render-process-gone', () => setTimeout(() => !quitting && over.webContents.loadURL(OVERLAY), 500));
	watch(dash.webContents);
	for (const view of [dash, over]) dimmed(view.webContents);
	TEST ? win.showInactive() : win.show();
}

/** Schicht über dem Dashboard zeigen oder mit '' wegnehmen */
function show(next, more = {}) {
	layer = next;
	problem = more;
	over.setVisible(Boolean(next));
	over.webContents.send('state', state());
	(next ? over.webContents : dash.webContents).focus();
}
function state() {
	const ips = layer !== 'menu' ? [] : Object.values(networkInterfaces()).flat().filter((n) => n && !n.internal && n.family === 'IPv4').map((n) => n.address);
	return { layer, ...problem, url: config.data.url, shown: plain(config.data.url), keyboard: config.data.keyboard, screen: config.data.screen, sound, ways: device.ways, full: isFull(), link: { status: link.status, code: link.code }, version: app.getVersion(), ip: ips.join(', '), language: app.getLocale() };
}

// ---------- Laden und Selbstheilung ----------
function open(url = config.data.url) {
	clearTimeout(retry);
	clearTimeout(slow);
	failed = false;
	// Dauert es, soll niemand vor einem leeren Bild stehen
	slow = setTimeout(() => !layer && show('offline', { waiting: true }), 4000 * PACE);
	dash.webContents.loadURL(url).catch(() => {});
}
function loaded() {
	clearTimeout(slow);
	if (failed) return;
	attempt = 0;
	blanks = 0;
	if (layer === 'offline') show('');
	setTimeout(() => session.defaultSession.flushStorageData(), 5000);
}
function fail(reason, more = {}) {
	clearTimeout(slow);
	clearTimeout(retry);
	failed = true;
	const wait = waitFor(attempt++) * PACE;
	log('Seite nicht erreichbar:', reason, `– neuer Versuch in ${Math.round(wait / 1000)} s`);
	// Wer gerade im Menü oder in der Einrichtung ist, wird nicht unterbrochen
	if (!layer || layer === 'offline') show('offline', { reason, ...more });
	retry = setTimeout(async () => {
		// Erst leise fragen, dann laden: So flackert nichts
		if (await answers(config.data.url)) open(returnTo(dash.webContents.getURL(), config.data.url));
		else fail(reason, more);
	}, wait);
}
async function answers(url, from = session.defaultSession) {
	try {
		const res = await from.fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
		return res.status < 500;
	} catch {
		return false;
	}
}
function restart(why) {
	const wait = crashes.add() * PACE;
	log('Dashboard wird neu geladen:', why, `(in ${Math.round(wait / 100) / 10} s)`);
	clearTimeout(retry);
	retry = setTimeout(() => open(returnTo(dash.webContents.getURL(), config.data.url)), wait);
}

function watch(page) {
	page.on('did-fail-load', (_e, code, text, _url, main) => main && code !== -3 && fail(text || String(code)));
	page.on('did-navigate', (_e, url, status) => {
		// Während HorizonView neu startet, antwortet manchmal nur der Server davor
		if (status >= 500) fail(`HTTP ${status}`);
		else log('Offen:', plain(url));
	});
	page.on('did-finish-load', loaded);
	page.on('render-process-gone', (_e, details) => {
		if (quitting) return;
		if (expected) {
			expected = false;
			open(returnTo(page.getURL(), config.data.url));
		} else restart(`abgestürzt (${details.reason})`);
	});
	page.on('unresponsive', () => {
		clearTimeout(hang);
		hang = setTimeout(() => page.forcefullyCrashRenderer(), 20_000 * PACE);
	});
	page.on('responsive', () => clearTimeout(hang));
	page.on('will-navigate', (e) => {
		const verdict = judge(e.url, config.data.url);
		if (verdict === 'home') return;
		e.preventDefault();
		if (verdict === 'extern') openExtern(e.url);
	});
	page.setWindowOpenHandler(({ url }) => {
		if (judge(url, config.data.url) !== 'no') openExtern(url);
		return { action: 'deny' };
	});
	page.on('before-input-event', (e, input) => {
		touched();
		if (input.type === 'keyDown' && input.control && input.shift && input.code === 'KeyK') {
			e.preventDefault();
			show('menu');
		}
	});
}

/** Fremde Webseite: liegt über dem Dashboard, mit Zurück-Knopf, geht nach einer Weile von selbst zu */
function openExtern(url) {
	closeExtern();
	const view = new WebContentsView({ webPreferences: prefs('extern') });
	extern = view;
	view.setBackgroundColor('#ffffff');
	win.contentView.addChildView(view);
	// Menü und Hinweise bleiben ganz oben
	win.contentView.addChildView(over);
	fit();
	const page = view.webContents;
	dimmed(page);
	page.setWindowOpenHandler(({ url: next }) => {
		if (judge(next, '') !== 'no') void page.loadURL(next).catch(() => {});
		return { action: 'deny' };
	});
	const gone = () => extern === view && closeExtern();
	page.on('will-navigate', (e) => judge(e.url, '') === 'no' && e.preventDefault());
	page.on('render-process-gone', gone);
	page.on('did-fail-load', (_e, code, _t, _u, main) => main && code !== -3 && gone());
	page.on('before-input-event', touched);
	page.loadURL(url).catch(() => {});
	page.focus();
}
function closeExtern() {
	const view = extern;
	extern = undefined;
	if (!view) return;
	win.contentView.removeChildView(view);
	view.webContents.close();
	if (!quitting && !layer) dash.webContents.focus();
}

// ---------- Bildschirm ----------
let sound;
/** Stand vor dem Dunkelwerden. HDMI-Ton verschwindet mit dem Bild, bis dahin zählt dieser. */
let soundAtHome;
/** Im Dunkeln verstellt: gilt, sobald der richtige Ausgang wieder da ist */
let soundLater = {};
async function readSound() {
	const now = await device.sound();
	sound = soundAtHome && now?.output !== soundAtHome.output ? { ...soundAtHome, ...soundLater } : soundAtHome && now ? { ...now, outputs: soundAtHome.outputs, ...soundLater } : now;
	return sound;
}
async function setSound(what, value) {
	// Einen anderen Ausgang erst nach dem Aufwecken wählen, vorher fehlt er vielleicht. Was danach kommt, gilt für den neuen.
	const later = soundAtHome && (what === 'output' || 'output' in soundLater || (await device.sound())?.output !== soundAtHome.output);
	if (later) {
		soundLater[what] = value;
		if (what === 'volume') value > 0 && (soundLater.muted = false);
	} else await { volume: () => device.volume(value), muted: () => device.mute(value), output: () => device.use(value) }[what]();
	await readSound();
	link.tell();
}
/** Nach dem Aufwecken: Ausgang abwarten, Lautstärke nachholen und der Seite sagen, dass man sie jetzt hört */
async function soundBack() {
	const since = Date.now();
	let back = !soundAtHome;
	while (!back && !asleep && Date.now() - since < 5000) {
		const now = await device.sound();
		back = now?.output === soundAtHome.output && (!soundLater.output || now.outputs.some((o) => o.id === soundLater.output));
		if (!back) await new Promise((done) => setTimeout(done, 200));
	}
	if (asleep) return;
	const { volume, muted, output } = soundLater;
	soundAtHome = undefined;
	soundLater = {};
	if (back && output) await device.use(output);
	if (back && volume !== undefined) await device.volume(volume);
	if (back && muted !== undefined) await device.mute(muted);
	link.tell();
	// Der Monitor braucht selbst noch einen Moment, bis sein Lautsprecher an ist
	await new Promise((done) => setTimeout(done, 1200 * PACE));
	if (asleep) return;
	dash.webContents.send('sound');
	audible = true;
	if (toneLater) tone();
}
/** Hört man gerade etwas? Im Dunkeln und kurz danach nicht. */
let audible = true;
let toneLater = false;
/** Testton: weckt den Bildschirm und wartet, bis der Ausgang da ist */
function tone() {
	toneLater = !audible;
	if (asleep) return wake();
	touched();
	if (!audible) return;
	log('Testton');
	const loud = process.env.HVK_PRETEND ? 0 : 0.4;
	void over.webContents
		.executeJavaScript(
			`(() => { const a = new AudioContext(); [[392, 0], [523, 0.3], [659, 0.6]].forEach(([hz, at]) => { const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + 0.1 + at; o.frequency.value = hz; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(${loud}, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, s + 1.8); o.connect(g).connect(a.destination); o.start(s); o.stop(s + 1.9); }); setTimeout(() => a.close(), 4000); })()`,
			true
		)
		.catch((error) => log('Testton ging nicht:', error.message));
}
let light = 100;
let asleep = 0;
/** Berührt, aber der Finger liegt noch auf oder das Bild kommt gerade */
let rising = false;
/** Hat das Gerät wirklich abgeschaltet, oder ist es nur schwarz? */
let truly = false;
const styles = new WeakMap();
const touched = () => void (lastInput = Date.now());
/** Was zu sehen ist, wenn nichts darüber liegt */
const under = () => (!config.data.url ? 'setup' : failed ? 'offline' : '');

async function prepare() {
	await device.find();
	// Nach einem Absturz im Dunkeln steht sonst niemand vor einem Bild
	await device.screen(true);
	device.hold();
	powerSaveBlocker.start('prevent-display-sleep');
	await applyBrightness();
}
/** Dunkler als der Monitor es kann: ein Schleier über der Seite, durch den man hindurchtippt */
async function dim(page) {
	if (page.isDestroyed()) return;
	const old = styles.get(page);
	const css = light < 100 ? `html::after { content: '' !important; display: block !important; position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; margin: 0 !important; background: #000 !important; opacity: ${(100 - light) / 100} !important; pointer-events: none !important; z-index: 2147483647 !important; }` : '';
	try {
		styles.set(page, css && (await page.insertCSS(css, { cssOrigin: 'user' })));
		if (old) await page.removeInsertedCSS(old);
	} catch {
		// Seite wechselt gerade, dom-ready kommt gleich wieder
	}
}
const dimmed = (page) => page.on('dom-ready', () => (styles.delete(page), void dim(page)));
let shining;
async function applyBrightness() {
	const { brightness } = screenNow(config.data.screen);
	if (shining === brightness) return;
	shining = brightness;
	light = (await device.brightness(brightness)) ? 100 : brightness;
	for (const view of [dash, over, extern]) if (view) void dim(view.webContents);
}
function sleep(why) {
	if (asleep) return;
	asleep = Date.now();
	audible = toneLater = false;
	log('Bildschirm aus:', why);
	closeExtern();
	// Nach dem Aufwecken soll wieder das Dashboard da sein, auch wenn es als Fenster offen war
	full(true);
	show('sleep');
	// Unsichtbar ruht die Seite: keine Animationen, die Verbindung bleibt aber bestehen
	dash.setVisible(false);
	truly = false;
	link.tell();
	// Den Ton vorher merken, danach ist sein Ausgang vielleicht weg
	const night = asleep;
	void device
		.sound()
		.then((now) => {
			if (asleep !== night || rising) return false;
			soundAtHome ??= now;
			return device.screen(false);
		})
		.then((done) => (truly = done && asleep === night));
}
/** Erste Berührung: Bild an, die Sperre bleibt noch liegen und fängt auch ungeduldiges Tippen ab */
function rise() {
	if (!asleep || rising) return;
	rising = true;
	touched();
	dash.setVisible(true);
	void applyBrightness();
	void device.screen(true);
}
function wake() {
	if (!asleep) return;
	rise();
	asleep = 0;
	rising = false;
	touched();
	log('Bildschirm an');
	link.tell();
	show(under());
	void soundBack();
}
let looking = 0;
/** So lange bleibt es ohne Berührung ein Fenster */
const WINDOW_FOR = 10 * 60_000 * PACE;
async function tick() {
	if (!asleep) {
		void applyBrightness();
		const { off } = screenNow(config.data.screen);
		const still = Date.now() - lastInput;
		// Während der Code zu sehen ist, sucht jemand gerade das Eingabefeld am Handy
		const due = off && still > off * 60_000 && link.status !== 'code';
		const back = !isFull() && still > WINDOW_FOR;
		if (!due && !back) return;
		// Wer gerade in einem anderen Programm arbeitet, berührt unsere App nicht, ist aber da
		const idle = await device.idle();
		if (idle !== undefined && idle < still - 1000) lastInput = Math.max(lastInput, Date.now() - idle);
		else if (asleep) return;
		else if (due) sleep(`${off} min ohne Berührung`);
		else full(true);
		return;
	}
	// Schaltet jemand anders ihn ein, soll dort nicht nur Schwarz zu sehen sein
	if (rising || Date.now() - Math.max(looking, asleep) < 3000 * PACE) return;
	looking = Date.now();
	const [on, idle] = await Promise.all([truly && device.isOn(), device.idle()]);
	if (!asleep || rising) return;
	if (on) return wake();
	// Berührung, die bei der App nicht ankam: wecken, aber auch hier erst nach einem Moment freigeben
	if (idle !== undefined && idle < Date.now() - asleep - 2000) {
		log('Das System meldet eine Eingabe');
		rise();
		setTimeout(wake, 1500);
	}
}

/** Weiße oder hängende Seite erkennen */
async function look() {
	if (layer || failed || dash.webContents.isLoading() || !config.data.url) return;
	const page = dash.webContents;
	const probe = `(() => { const b = document.body; if (!b) return true; if (b.innerText.trim()) return false; return ![...b.children].some((c) => { const r = c.getBoundingClientRect(); return c.shadowRoot || (r.width > 1 && r.height > 1); }); })()`;
	const blank = await Promise.race([page.executeJavaScript(probe).catch(() => true), new Promise((done) => setTimeout(done, 10_000 * PACE, true))]);
	blanks = blank ? blanks + 1 : 0;
	if (blanks < 3) return;
	blanks = 0;
	log('Die Seite ist leer oder hängt');
	page.forcefullyCrashRenderer();
}
function weigh() {
	const page = dash.webContents;
	if (!config.data.url || page.isCrashed()) return;
	const metric = app.getAppMetrics().find((m) => m.pid === page.getOSProcessId());
	const used = (metric?.memory.workingSetSize ?? 0) / 1024;
	const limit = Number(process.env.HVK_MEMORY) || memoryLimit(totalmem() / 1048576);
	if (memoryAdvice(used, limit, Date.now() - lastInput) !== 'now') return;
	log(`Die Seite braucht ${Math.round(used)} MB, wird frisch geladen`);
	session.defaultSession.flushStorageData();
	expected = true;
	page.forcefullyCrashRenderer();
}

/** App neu starten. Als Dienst übernimmt das systemd. */
function again() {
	log('App startet neu');
	quitting = true;
	session.defaultSession.flushStorageData();
	if (!process.env.HVK_SERVICE) app.relaunch();
	app.exit(process.env.HVK_SERVICE ? 75 : 0);
}

// ---------- Einrichtung ----------
async function identify(url, probe) {
	const ask = async (path) => {
		const res = await probe.fetch(new URL(path, url).href, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
		return res.ok ? res.json() : undefined;
	};
	const [own, ha] = await Promise.all([ask('/hv/health').catch(() => {}), ask('/manifest.json').catch(() => {})]);
	if (own?.ok === true) return 'horizonview';
	if (/home assistant/i.test(ha?.name ?? '')) return 'homeassistant';
	return (await answers(url, probe)) ? 'other' : '';
}
async function check(input) {
	const list = candidates(input);
	if (!list.length) return { kind: 'invalid' };
	unknownCert = undefined;
	// Frische Umgebung ohne Anmeldung: Chromium merkt sich abgelehnte Zertifikate bis zum Neustart
	const probe = session.fromPartition(`probe-${++probes}`);
	certificates(probe);
	const kinds = await Promise.all(list.map((url) => identify(url, probe)));
	for (const kind of ['horizonview', 'homeassistant', 'other']) if (kinds.includes(kind)) return { kind, url: list[kinds.indexOf(kind)] };
	return unknownCert ? { kind: 'certificate', ...unknownCert } : { kind: 'none' };
}
/** Übliche Namen im Heimnetz, sonst wird nichts abgesucht */
async function search() {
	const hosts = ['homeassistant.local', 'homeassistant', 'homeassistant.fritz.box'];
	const found = await Promise.all(hosts.map(async (host) => ({ host, ...(await check(host)) })));
	return found.filter((f) => f.kind === 'horizonview' || f.kind === 'homeassistant').slice(0, 1);
}

// ---------- Zertifikate ----------
/** Selbst erstelltes Zertifikat: gilt nur, wenn es am Gerät einmal bestätigt wurde, und nur genau dieses */
let unknownCert;
let probes = 0;
/** Im Dashboard abgelehnte Zertifikate, z. B. nach einer Erneuerung */
const refused = new Set();
function certificates(target) {
	target.setCertificateVerifyProc((request, done) => {
		if (request.errorCode === 0) return done(-3);
		if (config.data.certs[request.hostname] === request.certificate.fingerprint) return done(0);
		unknownCert = { host: request.hostname, fingerprint: request.certificate.fingerprint };
		if (target === session.defaultSession) refused.add(request.certificate.fingerprint);
		done(-3);
	});
}

// ---------- Verbindung zu HorizonView ----------
let trouble = process.env.HVK_HOME && existsSync(join(process.env.HVK_HOME, 'app.bad')) ? 'Die neue Fassung startete nicht, die alte läuft weiter.' : '';
const link = new Link({
	load: () => config.data.link,
	save: (value) => config.set({ link: value }),
	base: () => config.data.url,
	fetch: (...args) => session.defaultSession.fetch(...args),
	about: { name: hostname(), version: app.getVersion() },
	pace: PACE,
	log,
	changed: () => over && !over.webContents.isDestroyed() && over.webContents.send('state', state()),
	state: async () => {
		const { volume, muted, output, outputs } = (await readSound()) ?? {};
		return { on: !asleep, full: isFull(), volume, muted, output, outputs, keyboard: config.data.keyboard, screen: config.data.screen, ways: device.ways, trouble };
	},
	// Nur diese Befehle, und jeder prüft seinen Wert selbst
	run: async (name, value) => {
		if (!Object.hasOwn(remote, name)) return;
		await remote[name](value);
		link.tell();
	}
});
const remote = {
	screen: (screen) => local.screen({ screen }),
	volume: (value) => local.volume({ value }),
	mute: (value) => local.mute({ value }),
	output: (value) => local.output({ value }),
	tone,
	keyboard: (value) => local.keyboard({ value }),
	full: (value) => asleep || local.window({ full: value === true }),
	sleep: () => sleep('von HorizonView'),
	wake: () => wake(),
	reload: () => {
		if (asleep) open();
		else local.reload();
	},
	restart: () => void setTimeout(again, 300),
	update: async () => {
		trouble = '';
		try {
			const file = await link.download();
			const version = await (process.env.HVK_PRETEND ? 'Test' : install(file));
			log('Neue Fassung eingespielt:', version, `(${file.length} Bytes)`);
			setTimeout(again, 300);
		} catch (error) {
			trouble = error.message;
			log('Update ging nicht:', error.message);
		}
	}
};

// ---------- Befehle ----------
const local = {
	state,
	check: ({ input }) => check(input),
	search,
	use: ({ url }) => {
		if (judge(url, url) !== 'home') return false;
		config.set({ url });
		log('Adresse eingerichtet:', plain(url));
		link.start();
		attempt = 0;
		show('');
		open();
		return true;
	},
	trust: ({ host, fingerprint }) => {
		if (unknownCert?.host !== host || unknownCert?.fingerprint !== fingerprint) return false;
		config.set({ certs: { ...config.data.certs, [host]: fingerprint } });
		if (refused.has(fingerprint)) again();
		return true;
	},
	close: () => {
		if (link.status === 'code' || link.status === 'wait') link.cancel();
		show(under());
	},
	setup: () => show('setup'),
	menu: () => show('menu'),
	link: () => show('link'),
	pair: () => void link.pair(),
	unpair: () => link.forget(),
	display: async () => {
		await readSound();
		show('display');
	},
	screen: ({ screen }) => {
		config.set({ screen: cleanScreen(screen) });
		void applyBrightness();
		link.tell();
	},
	volume: async ({ value }) => {
		if (!(Number.isInteger(value) && value >= 0 && value <= 100)) return;
		await setSound('volume', value);
	},
	mute: async ({ value }) => {
		await setSound('muted', value === true);
		over.webContents.send('state', state());
	},
	output: async ({ value }) => {
		if (!sound?.outputs?.some((o) => o.id === value)) return;
		await setSound('output', value);
		over.webContents.send('state', state());
	},
	tone,
	window: ({ full: on }) => {
		show(under());
		full(on === true);
	},
	sleep: () => sleep('am Gerät'),
	rise,
	wake,
	reload: () => (show(''), open(config.data.url)),
	retry: () => ((attempt = 0), open(config.data.url)),
	keyboard: ({ value }) => {
		if (!['touch', 'always', 'off'].includes(value)) return;
		config.set({ keyboard: value });
		for (const page of [dash.webContents, over.webContents, extern?.webContents]) page?.send('keyboard', value);
		over.webContents.send('state', state());
		link.tell();
	},
	signOut: async () => {
		await session.defaultSession.clearStorageData();
		log('Abgemeldet');
		show('');
		open(config.data.url);
	},
	quit: () => (log('Am Gerät beendet'), app.quit())
};
ipcMain.handle('local', (e, name, value) => {
	// Nur die eigene Oberfläche darf etwas auslösen, nie eine Webseite
	if (e.sender !== over.webContents || e.senderFrame?.url.split('#')[0] !== OVERLAY || !Object.hasOwn(local, name)) return;
	return local[name](value ?? {});
});
const known = (e) => [dash?.webContents, over?.webContents, extern?.webContents].includes(e.sender) && e.senderFrame === e.sender.mainFrame;
ipcMain.on('input', (e) => known(e) && touched());
ipcMain.on('corner', (e) => e.sender === dash?.webContents && known(e) && show('menu'));
// Das Dashboard ruft: Klingel, Alarm, Timer oder Bewegungsmelder. Mehr als wecken kann es damit nicht.
ipcMain.on('wake', (e) => e.sender === dash?.webContents && known(e) && (asleep ? wake() : (touched(), soundAtHome || dash.webContents.send('sound'))));
ipcMain.on('back', (e) => e.sender === extern?.webContents && closeExtern());
ipcMain.on('key', (e, key) => {
	if (!known(e)) return;
	if (isText(key?.text)) return void e.sender.insertText(key.text);
	const keyCode = Object.hasOwn(KEYS, key?.key ?? '') ? KEYS[key.key] : undefined;
	if (!keyCode) return;
	e.sender.sendInputEvent({ type: 'keyDown', keyCode });
	if (key.key === 'Enter') e.sender.sendInputEvent({ type: 'char', keyCode: '\r' });
	e.sender.sendInputEvent({ type: 'keyUp', keyCode });
});

// ---------- Start ----------
if (!app.requestSingleInstanceLock()) app.quit();
else {
	app.on('second-instance', () => win?.focus());
	app.on('before-quit', () => {
		quitting = true;
		link.stop();
		session.defaultSession.flushStorageData();
	});
	app.on('will-quit', (e) => {
		const waking = device.release();
		if (!waking) return;
		e.preventDefault();
		void waking.finally(() => app.exit(0));
	});
	app.on('window-all-closed', () => app.quit());
	for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => app.quit());
	process.on('uncaughtException', (error) => log('Fehler:', error.stack ?? error));
	process.on('unhandledRejection', (error) => log('Fehler:', error?.stack ?? error));
	void app.whenReady().then(() => {
		log(`HorizonView Kiosk ${app.getVersion()}, Electron ${process.versions.electron}, ${process.platform}`);
		certificates(session.defaultSession);
		// Kamera und Standort bleiben zu, das Mikrofon bekommt nur das eigene Dashboard
		const allowed = new Set(['fullscreen', 'screen-wake-lock', 'clipboard-sanitized-write']);
		session.defaultSession.setPermissionRequestHandler((_page, what, done, more) => done(what === 'media' ? mayListen(more.requestingUrl, config.data.url, more.mediaTypes) : allowed.has(what)));
		session.defaultSession.setPermissionCheckHandler((_page, what, origin, more) => (what === 'media' ? mayListen(origin, config.data.url, [more.mediaType]) : allowed.has(what)));
		// Am Wandgerät kann niemand mit einer Datei etwas anfangen
		session.defaultSession.on('will-download', (e) => e.preventDefault());
		createWindow();
		if (config.data.url) open();
		else show('setup');
		setInterval(look, 30_000 * PACE);
		setInterval(weigh, 60_000 * PACE);
		setInterval(() => session.defaultSession.flushStorageData(), 5 * 60_000);
		setInterval(() => {
			const idle = Date.now() - lastInput;
			if (extern && idle > 5 * 60_000) closeExtern();
			if ((layer === 'menu' || layer === 'display' || (layer === 'link' && link.status !== 'code')) && idle > 60_000) local.close();
		}, 5000);
		void prepare().finally(() => {
			setInterval(tick, 1000 * PACE);
			link.start();
		});
		setTimeout(() => void approve().then((done) => done && log('Neue Fassung läuft')), 60_000 * PACE);
	});
}
