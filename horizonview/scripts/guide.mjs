/**
 * Macht die Bilder für den Leitfaden: startet das Paket für andere, öffnet darin die Vorschau mit Beispieldaten in Edge
 * und fotografiert sie auf Deutsch und Englisch. Aufruf: `node scripts/guide.mjs [Teil eines Namens …]`, bewegte Bilder mit `clip`
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import WebSocket from 'ws';
import { animate } from './webp.mjs';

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
/** Gezeichneter Roboter als Beispiel für ein eigenes Bild */
const ROBOT = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900"><rect x="330" y="60" width="40" height="110" rx="20" fill="#8a97a8"/><circle cx="350" cy="60" r="34" fill="#ff5a4d"/><g fill="#f4a63a"><rect x="170" y="160" width="360" height="280" rx="70"/><rect x="110" y="480" width="80" height="200" rx="40"/><rect x="510" y="480" width="80" height="200" rx="40"/></g><rect x="215" y="230" width="270" height="130" rx="60" fill="#17212f"/><g fill="#58e6ff"><circle cx="285" cy="295" r="34"/><circle cx="415" cy="295" r="34"/></g><rect x="210" y="460" width="280" height="270" rx="50" fill="#d98a22"/><rect x="260" y="510" width="180" height="110" rx="24" fill="#2b3a50"/><g fill="#8a97a8"><rect x="230" y="740" width="90" height="120" rx="30"/><rect x="380" y="740" width="90" height="120" rx="30"/></g></svg>')}`;
/** Alle Tiere nebeneinander: jedes einmal setzen lassen und von der Zeichenfläche abnehmen */
const ANIMALS = `app.dash.look.mode = 'dark'; app.dash.assist = { on: true, size: 100 }; await W(500); document.querySelector('.orb').click(); await W(6000);
	const row = document.createElement('div'); row.className = 'zoo'; row.style.cssText = 'position:fixed;z-index:999;left:0;top:0;width:1120px;height:330px;display:flex;align-items:flex-end;justify-content:space-evenly;padding:0 10px 64px;background:linear-gradient(120deg,#1b2340,#3a2440)';
	for (const [form, de, en] of [[undefined, 'Katze', 'Cat'], ['dog', 'Hund', 'Dog'], ['tiger', 'Tiger', 'Tiger'], ['stag', 'Hirsch', 'Stag'], ['owl', 'Eule', 'Owl']]) {
		app.dash.assist = { on: true, size: 100, form }; await W(3000);
		const copy = await new Promise((done) => { const look = () => { const from = [...document.querySelectorAll('canvas')].find((c) => getComputedStyle(c).zIndex === '81'); const c = document.createElement('canvas'); [c.width, c.height] = [from.width, from.height]; const g = c.getContext('2d'); g.drawImage(from, 0, 0); const { data } = g.getImageData(0, 0, c.width, c.height); const [xs, ys] = [new Uint32Array(c.width), new Uint32Array(c.height)]; for (let i = 3; i < data.length; i += 4) if (data[i] > 90) (xs[(i >> 2) % c.width]++, ys[Math.floor((i >> 2) / c.width)]++); const full = (n) => n > 7; const [l, t, ri, b] = [xs.findIndex(full), ys.findIndex(full), xs.findLastIndex(full), ys.findLastIndex(full)]; if (ri < 0) return requestAnimationFrame(look); const p = 14; const o = document.createElement('canvas'); [o.width, o.height] = [ri - l + 2 * p, b - t + 2 * p]; o.getContext('2d').drawImage(c, p - l, p - t); o.style.cssText = 'display:block;height:' + 256 + 'px;margin-bottom:-13px'; done(o); }; requestAnimationFrame(look); });
		const box = document.createElement('div'); box.style.cssText = 'position:relative;z-index:1'; const name = document.createElement('div'); name.textContent = document.documentElement.lang.startsWith('en') ? en : de; name.style.cssText = 'position:absolute;top:calc(100% + 18px);left:0;right:0;text-align:center;font-weight:600;font-size:17px;color:#fff'; box.append(copy, name); row.append(box);
	}
	const edge = document.createElement('div'); edge.style.cssText = 'position:absolute;left:20px;right:20px;bottom:14px;height:50px;border-radius:18px;background:#ffffff1f;border:1px solid #ffffff33'; row.prepend(edge); document.body.append(row)`;
const open = (panel) => `app.panel = ${JSON.stringify(panel)}`;
const settings = (page, more = '') => ({ size: PC, run: `app.editing = true; ${more}; ${open({ kind: 'settings', page })}`, clip: 'aside', tall: true });
/** Fenster in der Mitte: nur das Fenster mit etwas Rand */
const WINDOW = { clip: 'aside', tall: true, pad: 26 };
/** `n`-te Seite der Vorschau öffnen */
const view = (n) => `app.go(app.dash.views[${n}].id)`;
/** Einstellungen der ersten Karte dieser Art */
const edit = (type, tab, n = 0) => `app.editing = true; const c = app.dash.views.flatMap((v) => v.rows.flatMap((r) => r.columns.flatMap((k) => k.cards))).filter((c) => c.type === '${type}')[${n}]; app.panel = { kind: 'card', id: c.id, tab: '${tab}' }`;

const more = (type, n) => ({ size: PC, run: `${view(n)}; await W(500); const c = app.dash.views[${n}].rows.flatMap((r) => r.columns.flatMap((k) => k.cards)).find((c) => c.type === '${type}'); app.more('${type}', c.config)`, ...WINDOW });

/** YAML-Fenster, darin der Text nach einer Änderung */
const yaml = (next) => ({ size: PC, clip: '.window', pad: 26, run: `app.editing = true; app.yaml = app.dash.id; await W(1500); const box = document.querySelector('.window textarea'); const text = box.value; box.focus(); box.select(); document.execCommand('insertText', false, ${next}); await W(900); document.querySelector('.problem .to')?.click(); await W(200); box.blur(); box.scrollTop = 0` });

/** Raumplaner mit eigenem Bild: ein gezeichneter Plan ohne Räume, darauf Geräte und Elemente */
const PLAN = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#f3efe6"/><g fill="#e4dccb"><path d="M40 40h480v520H40z"/></g><g fill="#d5e3e8"><path d="M520 40h440v250H520z"/></g><g fill="none" stroke="#3d4450" stroke-width="12"><path d="M40 40h920v520H40zM520 40v170M520 290v270M520 290h170M770 290h190"/></g></svg>')}`;
const OWN = `const de = app.language === 'de'; const thing = (entity, x, y, show, size = 130) => ({ id: entity, entity, x, y, show, size });
	c.config.floors = [{ id: 'own', name: de ? 'Mein Plan' : 'My plan', rooms: [], openings: [], image: { src: ${JSON.stringify(PLAN)}, x: 0, y: 0, w: 1000, ratio: 0.6, fade: 100, keep: true },
		things: [thing('light.stehlampe', 130, 130, 'name'), thing('sensor.aussentemperatur', 850, 120, 'all'), thing('camera.einfahrt', 740, 440, 'picture', 210), thing('climate.wohnzimmer', 420, 130, 'both')],
		items: [{ id: 'a', kind: 'furniture', shape: 'sofa', x: 200, y: 480, w: 210, h: 95, a: 180 }, { id: 'b', kind: 'furniture', shape: 'table', x: 300, y: 290, w: 180, h: 90 }, { id: 'c', kind: 'furniture', shape: 'plant', x: 460, y: 500, w: 55, h: 55 }, { id: 'd', kind: 'text', text: de ? 'Wohnen' : 'Living', x: 270, y: 200, w: 0, h: 34, color: '#1c2330', bold: true }] }]`;

/** Gezeichnetes Hochformat für die runde Schablone */
const PERSON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1100"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#8fc7e8"/><stop offset="1" stop-color="#f3d9b1"/></linearGradient></defs><rect width="700" height="1100" fill="url(#a)"/><circle cx="590" cy="120" r="60" fill="#fff3c4"/><path d="M0 760q170-110 350-60t350-40v440H0z" fill="#7fae7a"/><path d="M130 1100q0-330 220-330t220 330z" fill="#2f6f73"/><path d="M300 640h100v150q-50 50-100 0z" fill="#e0ab84"/><path d="M190 470q-20-240 160-240t160 240q10 150-30 210H220q-40-60-30-210z" fill="#5a3a28"/><ellipse cx="350" cy="510" rx="118" ry="150" fill="#f0c19b"/><path d="M232 470q20-130 130-130t106 130q-90-20-130-80-30 70-106 80z" fill="#5a3a28"/><g fill="#33241c"><circle cx="304" cy="515" r="12"/><circle cx="396" cy="515" r="12"/></g><path d="M300 580q50 50 100 0" fill="none" stroke="#a4533d" stroke-width="10" stroke-linecap="round"/></svg>')}`;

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
	charge: { size: PC, run: `${more('wallbox', 10).run}; await W(700); document.querySelector('.cheap summary').click(); await W(200); const i = document.querySelector('.cheap .unit input'); i.value = '22'; i.dispatchEvent(new Event('input', { bubbles: true })); await W(200); document.querySelector('.cheap .form .primary').click(); await W(900); document.querySelector('.cheap summary').click(); await W(300)`, ...WINDOW },
	'window-vacuum': { size: PC, run: open({ kind: 'entity', id: 'vacuum.robbi' }), ...WINDOW },
	search: { size: PC, run: open({ kind: 'search' }), ...WINDOW },
	quick: { size: PC, run: open({ kind: 'quick' }), ...WINDOW },
	notices: { size: PC, run: open({ kind: 'notices' }), ...WINDOW },
	log: { size: PC, run: open({ kind: 'log', place: { text: '(203.0.113.7)' } }), ...WINDOW },
	timer: { size: PC, run: open({ kind: 'timer' }), ...WINDOW },
	flows: { size: PC, run: open({ kind: 'flows' }), ...WINDOW },
	edit: { size: PC, run: 'app.editing = true' },
	add: { size: PC, run: `app.editing = true; app.panel = { kind: 'add', columnId: app.dash.views[0].rows[0].columns[0].id }` },
	'card-content': { size: PC, run: edit('weather', 'content') },
	'card-look': { size: PC, run: edit('weather', 'look') },
	'card-when': { size: PC, run: edit('weather', 'when') },
	portrait: { size: [1440, 1100], run: `const p = app.dash.views.flatMap((v) => v.rows.flatMap((r) => r.columns.flatMap((k) => k.cards))).find((c) => c.type === 'presence'); p.config = { view: 'big', persons: p.config.persons.map((x, i) => (i ? x : { ...x, image: ${JSON.stringify(PERSON)}, crop: { x: 50, y: 45, zoom: 1.55 } })) }; ${edit('presence', 'content')}; await W(700); document.querySelector('aside .item button').click(); await W(300); document.querySelector('aside .picker > .btn').click(); await W(500); document.querySelector('.crop').scrollIntoView({ block: 'center' })`, clip: 'aside' },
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
	'settings-assist': settings('assist', `app.dash.assist = { on: true, fly: 'called' }`),
	'assist-fly': { size: PC, run: `app.dash.look.mode = 'dark'; app.dash.assist = { on: true, size: 150 }; await W(6500)` },
	'assist-animals': { size: PC, clip: '.zoo', pad: -2, run: ANIMALS },
	'assist-image': { size: PC, clip: '.sheet', pad: 225, run: `app.dash.look.mode = 'dark'; app.dash.assist = { on: true, size: 74, form: 'image', image: ${JSON.stringify(ROBOT)} }; await W(500); document.querySelector('.orb').click(); await W(300); document.querySelector('.sheet .chip').click(); await W(6500)` },
	assist: { size: PC, clip: '.sheet', pad: 225, run: `app.dash.look.mode = 'dark'; app.dash.assist = { on: true, size: 74 }; await W(500); document.querySelector('.orb').click(); await W(300); document.querySelector('.sheet .chip').click(); await W(6500)` },
	announce: { size: PC, run: `app.settings = { ...app.settings, announce: { on: true } }; ${open({ kind: 'announce' })}`, ...WINDOW },
	yaml: yaml('text'),
	'yaml-error': yaml(`text.replace('name: Start', 'name:Start').replace('type: weather', 'type: wether')`),
	'yaml-hint': yaml(`text.replace('type: weather', 'type: wether').replace('scene.entspannen', 'scene.entspanen').replace('days: 5', "days: '5'")`),
	first: { size: PC, run: 'ha.demo = false; app.panel = undefined; app.dash = undefined', bare: true }
};
/** Eine Karte allein im ganzen Fenster */
const alone = (type, config) => `const v = app.dash.views[0]; const r = v.rows[0]; v.rows = [{ ...r, columns: [{ ...r.columns[0], cards: [{ id: 'film', type: '${type}', config: ${config} }] }] }]; css.textContent += '[data-card]{position:fixed!important;inset:0;z-index:99;border-radius:0!important} [data-card] .box{border-radius:0!important}'`;
const dots = (fx, size, o) => ({ size, run: alone('particles', JSON.stringify({ height: size[1], fx })), ...o });
const SMALL = [360, 170];
const motif = (name) => ({ show: 'motif', one: { motif: { motif: name } } });
/** Wie lange es dauert, siehe `lib/particles/motion.ts` */
const ENTER = { sphere: 7.7, swirl: 2.9, rain: 4.2, scan: 4.7, galaxy: 6.4, wave: 6, burst: 4.6 };
const LEAVE = { scatter: 2.4, fall: 3.3, wind: 3.4, hole: 2.7, fade: 2.4 };
/**
 * Bewegte Bilder, nur auf Wunsch mit `node scripts/guide.mjs clip`. `skip`: Sekunden vorweg, `secs`: Länge,
 * `first`: mit dieser Sekunde beginnt der Film, damit er mit einem fertigen Bild anfängt. Ohne `text` gilt er für beide Sprachen.
 */
const CLIPS = {
	'clip-hero': dots({ ...motif('eye'), enter: 'galaxy', leave: 'wind', hold: 2 }, [800, 340], { secs: 11.8, first: 6.8, fps: 12, quality: 62 }),
	...Object.fromEntries(Object.entries(ENTER).map(([enter, s], i) => [`clip-enter-${enter}`, dots({ ...motif(['home', 'energy', 'music', 'car', 'light', 'rain', 'sun'][i]), enter, hold: 9 }, SMALL, { secs: s + 1.8, first: s })])),
	...Object.fromEntries(Object.entries(LEAVE).map(([leave, s], i) => [`clip-leave-${leave}`, dots({ ...motif(['home', 'tree', 'moon', 'shield', 'snow'][i]), enter: 'swirl', leave, hold: 1.5 }, SMALL, { skip: 3.1, secs: s + 1.6 })])),
	'clip-leave-stay': dots({ show: 'mix', items: ['home', 'sun', 'car'].map((m) => ({ motif: m })), enter: 'swirl', leave: 'stay', hold: 1.2 }, SMALL, { skip: 3.1, secs: 12 }),
	'clip-photo': dots({ show: 'image', one: { image: { image: '/hv/media/planet.png', photo: true } }, enter: 'scan', leave: 'fade', hold: 3.5, real: true }, [560, 315], { secs: 11, first: 6.6, quality: 60 }),
	'clip-text': dots({ show: 'text', one: { text: { text: 'HorizonView' } }, enter: 'rain', leave: 'fall', hold: 1.8, colors: ['#12ff96', '#36baff', '#ac36ff'] }, [560, 200], { secs: 9.7, first: 4.4 }),
	'clip-saver': { size: [720, 450], text: true, secs: 10, first: 4.8, quality: 55, run: `app.dash.panel = { ...app.dash.panel, light: true, fx: ${JSON.stringify({ ...motif('moon'), enter: 'swirl', leave: 'scatter', hold: 4.5 })} }; app.saver = true` },
	'clip-weather': { size: [760, 302], text: true, skip: 3, secs: 5, fps: 15, quality: 60, run: `ha.update = () => {}; const e = ha.get('weather.zuhause'); for (const s of ['rainy', 'snowy', 'lightning-rainy', 'sunny']) ha.entities.set('weather.' + s, { ...e, entity_id: 'weather.' + s, state: s }); const v = app.dash.views[0]; const r = v.rows[0]; const card = (s) => ({ id: 'w' + s, type: 'weather', config: { entity: 'weather.' + s, sky: 'live', forecast: 'none' } }); const col = (...cards) => ({ ...r.columns[0], id: 'c' + cards[0].id, span: undefined, cards }); v.rows = [{ ...r, columns: [col(card('rainy'), card('snowy')), col(card('lightning-rainy'), card('sunny'))] }]`, clip: 'main .rows, main .content' },
	'clip-energy': { size: [900, 700], text: true, skip: 2, secs: 5, fps: 15, quality: 60, run: `const c = app.dash.views[10].rows[0].columns[0].cards[0]; const v = app.dash.views[0]; const r = v.rows[0]; v.rows = [{ ...r, columns: [{ ...r.columns[0], cards: [c] }] }]`, clip: '[data-card=energy]' }
};
/** Angehaltene Uhr: Alles Bewegte geht nur auf Kommando weiter, so ruckelt der Film nicht */
const CLOCK = `let t = performance.now(); let id = 1e6; const wait = new Map(); performance.now = () => t;
	window.requestAnimationFrame = (f) => (wait.set(++id, f), id); const stop = window.cancelAnimationFrame.bind(window); window.cancelAnimationFrame = (i) => (wait.delete(i) || stop(i));
	window.filmStep = (ms) => { t += ms; const now = [...wait.values()]; wait.clear(); for (const f of now) f(t); for (const a of document.getAnimations()) try { a.pause(); a.currentTime = (a.currentTime ?? 0) + ms; } catch {} };`;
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
/** Vorschau öffnen und so einrichten, wie das Bild es braucht */
async function prepare(page, name, s, lang) {
	await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: s.light ? 'light' : 'dark' }] });
	await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?demo=1&lang=${lang}&bild=${name}` });
	for (let i = 0; i < 60 && !(await page.js(`return location.search.includes('bild=${name}') && Boolean(window.horizonviewDemo?.app.dash)`).catch(() => false)); i++) await wait(150);
	if (s.secs) await page.js(CLOCK);
	await page.js(`const OWN_CSS = ${JSON.stringify(ownCss(lang))}; const { app, ha } = horizonviewDemo; const W = (ms) => new Promise((r) => setTimeout(r, ms));
		app.dash.look.mode = '${s.light ? 'light' : 'dark'}'; app.dirty = false;
		const css = document.createElement('style'); css.textContent = '.demo.chip${s.secs ? ', nav.dock, main header' : ''}{display:none!important}'; document.head.append(css);
		${lang === 'en' ? "for (const v of app.dash.views) for (const r of v.rows) for (const k of r.columns) k.cards = k.cards.filter((c) => c.config.view !== 'classic');" : ''}
		await W(400); ${s.run ?? ''}`);
	await wait(900);
}
/** Bewegte Bilder: Uhr weiterstellen, fotografieren, zusammensetzen */
async function film(jobs) {
	const page = await blank();
	for (const [lang, name] of jobs) {
		const { fps = 12, quality = 58, skip = 0, first = 0, ...s } = CLIPS[name];
		try {
			await page.send('Emulation.setDeviceMetricsOverride', { width: s.size[0], height: s.size[1], deviceScaleFactor: 1, mobile: false });
			await prepare(page, name, s, lang);
			const step = 1000 / fps;
			await page.js(`for (let ms = 0; ms < ${skip * 1000}; ms += ${step}) { filmStep(${step}); await new Promise((r) => setTimeout(r, 4)); }`);
			const clip = await page.js(s.clip ? `const r = document.querySelector('${s.clip}').getBoundingClientRect(); return { x: Math.floor(r.x), y: Math.floor(r.y), width: Math.ceil(r.width), height: Math.min(innerHeight - Math.floor(r.y), Math.ceil(r.height)) }` : `return { x: 0, y: 0, width: ${s.size[0]}, height: ${s.size[1]} }`);
			const files = [];
			for (let i = 0; i < Math.round(s.secs * fps); i++) {
				await page.js(`filmStep(${step})`);
				// Bei vielen Fenstern bleibt ein Foto manchmal aus: nach vorn holen und noch einmal
				let photo;
				for (let tries = 0; !photo && tries < 5; tries++) {
					if (tries) await page.send('Page.bringToFront');
					photo = await Promise.race([page.send('Page.captureScreenshot', { format: 'webp', quality, clip: { ...clip, scale: 1 } }), wait(2500)]);
				}
				if (!photo) throw new Error('Kein Foto vom Browser');
				files.push(Buffer.from(photo.data, 'base64'));
			}
			const turn = Math.round(first * fps);
			const dir = join(out, s.text ? lang : 'fx');
			mkdirSync(dir, { recursive: true });
			writeFileSync(join(dir, `${name}.webp`), animate([...files.slice(turn), ...files.slice(0, turn)], [clip.width, clip.height], step));
			made++;
		} catch (error) {
			failed.push(`${lang}/${name}: ${error.message.split('\n')[0]}`);
		}
	}
	page.close();
}
async function take(lang, names) {
	const dir = join(out, lang);
	mkdirSync(dir, { recursive: true });
	const page = await blank();
	for (const name of names) {
		const s = SHOTS[name];
		try {
			await page.size(...s.size, s.mobile);
			await prepare(page, name, s, lang);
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
			const clip = s.clip && (await page.js(`const r = document.querySelector('${s.clip}').getBoundingClientRect(); const p = ${s.pad ?? 6}; const [x, y] = [Math.max(0, r.x - p), Math.max(0, r.y - p)]; return { x, y, width: Math.min(innerWidth, r.right + p) - x, height: Math.min(innerHeight, r.bottom + p) - y }`));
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
	// Filme je nach Länge auf fünf Fenster verteilt
	const films = only.length ? wanted(CLIPS).flatMap((name) => (CLIPS[name].text ? ['de', 'en'] : ['de']).map((lang) => [lang, name])) : [];
	const lanes = Array.from({ length: 5 }, () => []).map((jobs) => ({ jobs, secs: 0 }));
	for (const job of films.sort((a, b) => CLIPS[b[1]].secs - CLIPS[a[1]].secs)) {
		const lane = lanes.sort((a, b) => a.secs - b.secs)[0];
		lane.jobs.push(job);
		lane.secs += CLIPS[job[1]].secs + 2;
	}
	await Promise.all(lanes.filter((l) => l.jobs.length).map((l) => film(l.jobs)));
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
