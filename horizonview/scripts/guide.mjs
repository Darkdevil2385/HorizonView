/**
 * Macht die Bilder für den Leitfaden: startet das Paket für andere, öffnet darin die Vorschau mit Beispieldaten in Edge
 * und fotografiert sie auf Deutsch und Englisch. Aufruf: `node scripts/guide.mjs [Teil eines Namens …]`
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import WebSocket from 'ws';

const root = join(import.meta.dirname, '..');
const app = join(root, '../horizonview-release/addon-horizonview/app');
const pages = join(root, '../horizonview-kiosk/src/pages');
const out = join(root, 'guide/images');
const BROWSER = [process.env.BROWSER_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((x) => x && existsSync(x));
if (!BROWSER) throw new Error('Kein Edge oder Chromium gefunden, BROWSER_EXE setzen');
if (!existsSync(join(app, 'server.mjs'))) throw new Error('Erst „npm run weitergabe“ ausführen');
const only = process.argv.slice(2);
const temp = mkdtempSync(join(tmpdir(), 'hv-guide-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 8196;
const ownCss = (lang) => /```css\n([\s\S]*?)```/.exec(readFileSync(join(root, 'guide', lang, 'design.md'), 'utf8'))[1];

const PC = [1440, 900];
const WALL = [1280, 800];
const PHONE = [390, 844];
const open = (panel) => `app.panel = ${JSON.stringify(panel)}`;
const settings = (page, more = '') => ({ size: PC, run: `app.editing = true; ${more}; ${open({ kind: 'settings', page })}`, clip: 'aside', tall: true });
/** Fenster in der Mitte: nur das Fenster mit etwas Rand */
const WINDOW = { clip: 'aside', tall: true, pad: 26 };
/** `n`-te Seite der Vorschau öffnen */
const view = (n) => `app.go(app.dash.views[${n}].id)`;
/** Einstellungen der ersten Karte dieser Art */
const edit = (type, tab, n = 0) => `app.editing = true; const c = app.dash.views.flatMap((v) => v.rows.flatMap((r) => r.columns.flatMap((k) => k.cards))).filter((c) => c.type === '${type}')[${n}]; app.panel = { kind: 'card', id: c.id, tab: '${tab}' }`;

const more = (type, n) => ({ size: PC, run: `${view(n)}; await W(500); const c = app.dash.views[${n}].rows.flatMap((r) => r.columns.flatMap((k) => k.cards)).find((c) => c.type === '${type}'); app.more('${type}', c.config)`, ...WINDOW });

/** Raumplaner mit eigenem Bild: ein gezeichneter Plan ohne Räume, darauf Geräte und Elemente */
const PLAN = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#f3efe6"/><g fill="#e4dccb"><path d="M40 40h480v520H40z"/></g><g fill="#d5e3e8"><path d="M520 40h440v250H520z"/></g><g fill="none" stroke="#3d4450" stroke-width="12"><path d="M40 40h920v520H40zM520 40v170M520 290v270M520 290h170M770 290h190"/></g></svg>')}`;
const OWN = `const de = app.language === 'de'; const thing = (entity, x, y, show, size = 130) => ({ id: entity, entity, x, y, show, size });
	c.config.floors = [{ id: 'own', name: de ? 'Mein Plan' : 'My plan', rooms: [], openings: [], image: { src: ${JSON.stringify(PLAN)}, x: 0, y: 0, w: 1000, ratio: 0.6, fade: 100, keep: true },
		things: [thing('light.stehlampe', 130, 130, 'name'), thing('sensor.aussentemperatur', 850, 120, 'all'), thing('camera.einfahrt', 740, 440, 'picture', 210), thing('climate.wohnzimmer', 420, 130, 'both')],
		items: [{ id: 'a', kind: 'furniture', shape: 'sofa', x: 200, y: 480, w: 210, h: 95, a: 180 }, { id: 'b', kind: 'furniture', shape: 'table', x: 300, y: 290, w: 180, h: 90 }, { id: 'c', kind: 'furniture', shape: 'plant', x: 460, y: 500, w: 55, h: 55 }, { id: 'd', kind: 'text', text: de ? 'Wohnen' : 'Living', x: 270, y: 200, w: 0, h: 34, color: '#1c2330', bold: true }] }]`;

const SHOTS = {
	start: { size: PC },
	'start-light': { size: PC, light: true },
	phone: { size: PHONE, mobile: true },
	'phone-room': { size: PHONE, mobile: true, run: `document.querySelector('[data-card=room]').scrollIntoView()` },
	...Object.fromEntries(['lights', 'tiles', 'rings', 'stacks', 'cameras', 'climate', 'household', 'garage', 'shutters', 'energy', 'air', 'everyday', 'family', 'kitchen', 'weather', 'house'].map((name, i) => [`page-${name}`, { size: PC, run: view(i + 1), full: true, slow: /garage|everyday|house/.test(name) }])),
	'window-light': { size: PC, run: open({ kind: 'entity', id: 'light.stehlampe' }), ...WINDOW },
	'window-climate': { size: PC, run: open({ kind: 'entity', id: 'climate.wohnzimmer' }), ...WINDOW },
	'window-weather': more('weather', 0),
	'window-energy': more('energy', 10),
	'window-vacuum': { size: PC, run: open({ kind: 'entity', id: 'vacuum.robbi' }), ...WINDOW },
	search: { size: PC, run: open({ kind: 'search' }), ...WINDOW },
	quick: { size: PC, run: open({ kind: 'quick' }), ...WINDOW },
	notices: { size: PC, run: open({ kind: 'notices' }), ...WINDOW },
	timer: { size: PC, run: open({ kind: 'timer' }), ...WINDOW },
	flows: { size: PC, run: open({ kind: 'flows' }), ...WINDOW },
	edit: { size: PC, run: 'app.editing = true' },
	add: { size: PC, run: `app.editing = true; app.panel = { kind: 'add', columnId: app.dash.views[0].rows[0].columns[0].id }` },
	'card-content': { size: PC, run: edit('weather', 'content') },
	'card-look': { size: PC, run: edit('weather', 'look') },
	'card-when': { size: PC, run: edit('weather', 'when') },
	'card-more': { size: PC, run: edit('weather', 'more') },
	pages: { size: PC, run: `app.editing = true; ${open({ kind: 'views' })}` },
	help: { size: PC, run: open({ kind: 'help' }), ...WINDOW },
	settings: settings(),
	...Object.fromEntries(['screen', 'head', 'quick', 'hints', 'wall', 'device', 'kiosks'].map((page) => [`settings-${page}`, settings(page)])),
	'settings-guard': settings('guard', `app.settings = { ...app.settings, guard: { on: true } }`),
	'settings-announce': settings('announce', `app.settings = { ...app.settings, announce: { on: true } }`),
	'settings-dashboards': settings('dashboards', 'ha.demo = false'),
	'settings-more': settings('more', 'ha.demo = false'),
	'settings-look': settings('look', `setTimeout(() => document.querySelectorAll('aside details').forEach((d) => (d.open = true)), 500)`),
	/** Mit dem ersten Beispiel aus der CSS-Anleitung */
	'design-own': settings('look', "horizonviewDemo.css(OWN_CSS); await W(600); app.dash.look = { ...app.dash.look, world: /data-design=\"([^\"]+)/.exec(OWN_CSS)[1] }; await W(400)"),
	'design-ozean': { size: PC, run: `app.dash.look = { ...app.dash.look, world: 'ozean' }` },
	'design-abendrot': { size: PC, light: true, run: `app.dash.look = { ...app.dash.look, world: 'abendrot' }` },
	'settings-saver': settings('saver', `app.dash.panel = { ...app.dash.panel, saver: 300, photos: 'own', images: ['/hv/media/polarlicht.png'] }`),
	saver: { size: PC, run: `app.dash.panel = { ...app.dash.panel, photos: 'own', images: ['/hv/media/polarlicht.png'] }; app.saver = true`, slow: true },
	'floorplan-editor': { size: PC, run: `${edit('floorplan', 'content')}; await W(700); [...document.querySelectorAll('aside button')].find((b) => /Grundriss (bearbeiten|zeichnen)|floor plan/i.test(b.textContent)).click()`, slow: true },
	'floorplan-own': { size: PC, run: `${edit('floorplan', 'content')}; ${OWN}; await W(500); [...document.querySelectorAll('aside button')].find((b) => /Grundriss (bearbeiten|zeichnen)|floor plan/i.test(b.textContent)).click(); await W(600); document.querySelectorAll('.studio .tools button')[4].click()`, slow: true },
	trouble: { size: PC, run: `setTimeout(() => { throw new TypeError("Cannot read properties of undefined (reading 'temperature')"); }); await W(500); document.querySelector('.trouble button.primary, .trouble .btn')?.click(); await W(200); document.querySelector('.trouble details').open = true`, clip: '.trouble', pad: 26 },
	translate: { size: PC, run: `app.demoWords.fr = { code: 'fr', name: 'Français', texts: {}, own: { 'Abbrechen': 'Annuler', 'Abfall': 'Déchets', 'Abgelaufen': 'Expiré', 'Akku': 'Batterie', 'Akkustand': 'Niveau de batterie', 'Fertig': 'Terminé', 'Aktion': 'Action', 'Heute': 'Aujourd’hui', 'Alles aus': 'Tout éteindre' } }; app.translating = 'fr'; await W(1500); [...document.querySelectorAll('.translate .tools .chip')].pop().click()`, slow: true },
	announce: { size: PC, run: `app.settings = { ...app.settings, announce: { on: true } }; ${open({ kind: 'announce' })}`, ...WINDOW },
	first: { size: PC, run: 'ha.demo = false; app.panel = undefined; app.dash = undefined', bare: true }
};
const SCREEN = { off: 5, brightness: 100, night: { on: true, from: '22:00', to: '06:00', off: 1, brightness: 40 } };
const STATE = { url: 'http://192.168.178.20:8099/', shown: '192.168.178.20:8099', keyboard: 'touch', screen: SCREEN, ways: { screen: 'gnome', light: 'ddc', sound: 'wpctl' }, full: true, version: JSON.parse(readFileSync(join(root, '../horizonview-kiosk/package.json'), 'utf8')).version, ip: '192.168.178.44', sound: { volume: 40, muted: false, output: 'hdmi', outputs: [{ id: 'hdmi', name: 'HDMI' }, { id: 'usb', name: 'USB' }] }, link: { status: 'on', code: '' } };
const KIOSK = {
	'kiosk-setup': { layer: 'setup', url: '', found: [{ host: '192.168.178.20:8099' }] },
	'kiosk-menu': { layer: 'menu' },
	'kiosk-display': { layer: 'display' },
	'kiosk-code': { layer: 'link', link: { status: 'code', code: '482917' } },
	'kiosk-offline': { layer: 'offline', reason: '' }
};

/** Eine Seite im Browser, gesteuert über das Entwicklerprotokoll */
async function tab(endpoint) {
	const socket = new WebSocket(endpoint, { perMessageDeflate: false });
	await new Promise((ok, no) => (socket.once('open', ok), socket.once('error', no)));
	let id = 0;
	const open = new Map();
	socket.on('message', (raw) => {
		const m = JSON.parse(raw);
		if (!m.id) return;
		const { ok, no } = open.get(m.id);
		open.delete(m.id);
		m.error ? no(new Error(m.error.message)) : ok(m.result);
	});
	const send = (method, params = {}) => new Promise((ok, no) => (open.set(++id, { ok, no }), socket.send(JSON.stringify({ id, method, params }))));
	const js = async (code) => {
		const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
		if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
		return result.value;
	};
	const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1.5, mobile });
	const shot = async (file, clip) => {
		const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 84, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
		writeFileSync(file, Buffer.from(data, 'base64'));
	};
	await send('Page.enable');
	// Sonst gilt nur das zuletzt geöffnete Fenster als sichtbar, und Landkarten zeichnen in den anderen nicht
	await send('Emulation.setFocusEmulationEnabled', { enabled: true });
	await send('Page.setBypassCSP', { enabled: true });
	return { send, js, size, shot, close: () => socket.close() };
}

const server = spawn(process.execPath, ['server.mjs'], { cwd: app, env: { ...process.env, PORT: String(PORT), DATA_DIR: join(temp, 'data'), SHARE_DIR: join(temp, 'none'), HASS_URL: '', SUPERVISOR_TOKEN: '' }, stdio: 'ignore' });
const files = createServer((req, res) => {
	const name = new URL(req.url, 'http://x').pathname.slice(1);
	if (!/^overlay\.(html|js|css)$/.test(name)) return void res.writeHead(404).end();
	res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[extname(name)] + '; charset=utf-8' }).end(readFileSync(join(pages, name)));
});
await new Promise((r) => files.listen(PORT + 1, '127.0.0.1', r));
const edge = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(temp, 'browser')}`, '--no-first-run', '--hide-scrollbars', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const devtools = await new Promise((ok, no) => {
	let text = '';
	edge.stderr.on('data', (d) => ((text += d), /ws:\/\/([\d.:]+)\//.test(text) && ok(/ws:\/\/([\d.:]+)\//.exec(text)[1])));
	setTimeout(() => no(new Error('Der Browser antwortet nicht')), 15_000).unref();
});
const blank = async () => tab((await (await fetch(`http://${devtools}/json/new?about:blank`, { method: 'PUT' })).json()).webSocketDebuggerUrl);

const failed = [];
let made = 0;
async function take(lang, names) {
	const dir = join(out, lang);
	mkdirSync(dir, { recursive: true });
	const page = await blank();
	for (const name of names) {
		const s = SHOTS[name];
		try {
			await page.size(...s.size, s.mobile);
			await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: s.light ? 'light' : 'dark' }] });
			await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?demo=1&lang=${lang}&bild=${name}` });
			for (let i = 0; i < 60 && !(await page.js(`return location.search.includes('bild=${name}') && Boolean(window.horizonviewDemo?.app.dash)`).catch(() => false)); i++) await wait(150);
			await page.js(`const OWN_CSS = ${JSON.stringify(ownCss(lang))}; const { app, ha } = horizonviewDemo; const W = (ms) => new Promise((r) => setTimeout(r, ms));
				app.dash.look.mode = '${s.light ? 'light' : 'dark'}'; app.dirty = false;
				const css = document.createElement('style'); css.textContent = '.demo.chip{display:none!important}'; document.head.append(css);
				${lang === 'en' ? "for (const v of app.dash.views) for (const r of v.rows) for (const k of r.columns) k.cards = k.cards.filter((c) => c.config.view !== 'classic');" : ''}
				await W(400); ${s.run ?? ''}`);
			await wait(900);
			if (s.full) {
				await page.size(s.size[0], Math.min(3400, Math.max(500, await page.js(`return Math.ceil(Math.max(...[...document.querySelectorAll('[data-card]')].map((c) => c.getBoundingClientRect().bottom + scrollY)) + 24)`))));
				await wait(500);
			}
			if (s.tall) {
				// Klein anfangen, sonst zählt die leere Fläche mit
				await page.size(s.size[0], s.pad ? 420 : 260);
				await wait(400);
				const height = await page.js(`return Math.max(0, ...[...document.querySelectorAll('aside, aside *')].filter((x) => /auto|scroll/.test(getComputedStyle(x).overflowY)).map((x) => (x.scrollHeight - x.clientHeight) * (x.getBoundingClientRect().height / x.offsetHeight || 1)))`);
				await page.size(s.size[0], Math.min(2600, s.pad ? Math.ceil(height * 1.12) + 560 : 272 + Math.ceil(height)));
				await wait(400);
			}
			if (s.slow) await wait(9000);
			// Nebeneinander offene Fenster bremst der Browser: Bewegungen gleich zu Ende bringen, endlose laufen weiter
			await page.js(`document.activeElement?.blur(); await document.fonts.ready; for (const a of document.getAnimations()) try { a.finish(); } catch {}`);
			await wait(150);
			const clip = s.clip && (await page.js(`const r = document.querySelector('${s.clip}').getBoundingClientRect(); const p = ${s.pad ?? 6}; const y = Math.max(0, r.y - p); return { x: r.x - p, y, width: r.width + 2 * p, height: Math.min(innerHeight, r.bottom + p) - y }`));
			await page.shot(join(dir, `${name}.webp`), clip);
			made++;
		} catch (error) {
			failed.push(`${lang}/${name}: ${error.message.split('\n')[0]}`);
		}
	}
	page.close();
}
/** Linux-App: ihre echten Seiten über einem Bild des Dashboards */
async function kiosk(lang, names) {
	const page = await blank();
	await page.size(...WALL);
	const dir = join(out, lang);
	const back = existsSync(join(dir, 'start.webp')) ? `data:image/webp;base64,${readFileSync(join(dir, 'start.webp')).toString('base64')}` : '';
	for (const name of names) {
		const { found = [], ...state } = KIOSK[name];
		const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `const state = ${JSON.stringify({ ...STATE, ...state, language: lang })}; window.kiosk = { onState() {}, call: async (n) => (n === 'state' ? state : n === 'search' ? ${JSON.stringify(found)} : undefined) };` });
		await page.size(WALL[0], state.layer === 'display' ? 1010 : WALL[1]);
		await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT + 1}/overlay.html?${name}` });
		await wait(700);
		if (back && state.layer !== 'setup' && state.layer !== 'offline') await page.js(`Object.assign(document.documentElement.style, { background: 'url(${back}) top center / cover' })`);
		await wait(300);
		await page.shot(join(dir, `${name}.webp`));
		await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
		made++;
	}
	page.close();
}

try {
	for (let i = 0; i < 40 && !(await fetch(`http://127.0.0.1:${PORT}/hv/health`).then((r) => r.ok, () => false)); i++) await wait(150);
	const wanted = (all) => Object.keys(all).filter((name) => !only.length || only.some((x) => name.includes(x)));
	const names = wanted(SHOTS);
	// Je Sprache zwei Fenster nebeneinander, das hält den Rechner nicht auf und bleibt unter zwei Minuten
	const parts = [names.filter((_, i) => i % 2 === 0), names.filter((_, i) => i % 2 === 1)];
	await Promise.all(['de', 'en'].flatMap((lang) => parts.map((part) => take(lang, part))));
	await Promise.all(['de', 'en'].map((lang) => kiosk(lang, wanted(KIOSK))));
} finally {
	server.kill();
	edge.kill();
	files.close();
	await wait(800);
	rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(`${made} Bilder gemacht${failed.length ? `, nicht geklappt:\n${failed.join('\n')}` : ''}`);
process.exit(failed.length ? 1 : 0);
