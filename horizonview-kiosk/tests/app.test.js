/** Startet die echte App neben dem sichtbaren Bildschirm, mit einem Ersatz statt HorizonView */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createSecure } from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { agree, commitOf, newPair, seal, sealed } from '../src/protocol.js';

const ELECTRON = createRequire(import.meta.url)('electron');
const APP = new URL('..', import.meta.url).pathname.replace(/^\/([a-z]:)/i, '$1');
const SHOTS = process.env.HVK_SHOTS;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
async function until(what, fn, ms = 15_000) {
	const end = Date.now() + ms;
	let last;
	while (Date.now() < end) {
		try {
			if ((last = await fn())) return last;
		} catch (error) {
			last = error;
		}
		await sleep(80);
	}
	assert.fail(`${what} – zuletzt: ${last instanceof Error ? last.message : JSON.stringify(last)}`);
}

const PAGE = `<!doctype html><meta charset=utf-8><body style="margin:0;height:100vh;background:#cde"><h1 id=h>Dashboard</h1>
<input id=a style="position:absolute;left:300px;top:100px;width:200px;height:40px"><input id=n type=number style="position:absolute;left:300px;top:620px;width:200px;height:40px">
<a id=x href="https://127.0.0.1:1/x" style="position:absolute;left:300px;top:200px">fremd</a>
<dialog id=d style="width:300px"><input id=i style="height:40px"></dialog>
<script>localStorage.starts=(+localStorage.starts||0)+1;window.outside=0;document.addEventListener('pointerdown',e=>{if(!e.target.closest('input'))outside++})</script>`;
/** Die Seite von HorizonView, so knapp wie möglich. Der echte Server wird in horizonview/tests/kiosk.test.ts geprüft. */
function desk(srv) {
	const k = (srv.kiosk = { queue: [], state: {}, accepted: false });
	return async (req, res) => {
		let body = '';
		for await (const part of req) body += part;
		const [id, count] = [req.headers['x-kiosk'], Number(req.headers['x-kiosk-count'])];
		const what = req.url.split('/').at(-1);
		if (what === 'pair') {
			const sent = JSON.parse(body);
			if (sent.commit) {
				Object.assign(k, { id, commit: sent.commit, pair: newPair(), accepted: false });
				return res.end(JSON.stringify({ pub: k.pair.pub }));
			}
			assert.equal(commitOf(sent.pub), k.commit);
			Object.assign(k, agree(k.pair.privateKey, sent.pub, id, sent.pub, k.pair.pub));
			return res.end('{}');
		}
		if (!k.key || !sealed(k.key, 'ask', id, count, body, req.headers['x-kiosk-seal'])) return res.writeHead(403).end();
		if (!k.accepted) return res.writeHead(202).end('{}');
		const sent = JSON.parse(body);
		let out = Buffer.from('paket');
		if (what === 'link') {
			if (!sent.hello) k.state = sent.state;
			k.queue = k.queue.filter((c) => c.id > (sent.done ?? 0));
			for (let i = 0; i < 20 && !k.queue.length && !sent.hello && !req.destroyed; i++) await sleep(100);
			out = JSON.stringify({ commands: k.queue });
		} else k.fetched = true;
		res.writeHead(200, { 'x-kiosk-seal': k.forge ? 'falsch' : seal(k.key, 'answer', id, count, out) }).end(out);
	};
}
let order = 0;
async function fake(secure) {
	const srv = { mode: 'ok', hits: 0 };
	const talk = desk(srv);
	srv.send = (name, value) => srv.kiosk.queue.push({ id: ++order, name, value });
	const answer = (req, res) => {
		srv.hits++;
		if (req.url.startsWith('/hv/kiosk/')) return void talk(req, res).catch(() => res.destroy());
		if (srv.mode === '500') return res.writeHead(502).end('Bad gateway');
		if (req.url === '/hv/health' && srv.mode !== 'other') return res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
		if (req.url === '/manifest.json') return res.writeHead(404).end();
		res.writeHead(200, { 'content-type': 'text/html' }).end(srv.mode === 'blank' ? '<!doctype html><body></body>' : srv.mode === 'other' ? '<h1>Andere Seite</h1>' : PAGE);
	};
	const make = () => (secure ? createSecure(secure, answer) : createServer(answer));
	let server = make();
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	srv.port = server.address().port;
	srv.url = `${secure ? 'https' : 'http'}://127.0.0.1:${srv.port}/`;
	srv.down = () => new Promise((done) => (server.close(done), server.closeAllConnections()));
	srv.up = () => new Promise((done) => (server = make()).listen(srv.port, '127.0.0.1', done));
	return srv;
}

const running = new Set();
process.on('exit', () => running.forEach((p) => p.kill()));
async function start(data, env = {}) {
	const proc = spawn(ELECTRON, [APP, '--remote-debugging-port=0', '--lang=de', '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, HVK_TEST: '1', HVK_SERVICE: '1', HVK_DATA: data, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
	running.add(proc);
	const app = { proc, out: '', code: undefined };
	proc.stdout.on('data', (d) => (app.out += d));
	proc.stderr.on('data', (d) => (app.out += d));
	proc.on('exit', (code) => ((app.code = code), running.delete(proc)));
	const port = await until('App startet', () => /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(app.out)?.[1]);
	const list = async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter((t) => t.type === 'page');
	async function talk(find, jobs) {
		const target = (await list()).find(find);
		if (!target) throw new Error('Seite fehlt');
		const ws = new WebSocket(target.webSocketDebuggerUrl);
		await new Promise((done, fail) => ((ws.onopen = done), (ws.onerror = () => fail(new Error('keine Verbindung')))));
		let id = 0;
		const open = new Map();
		ws.onmessage = ({ data: d }) => {
			const m = JSON.parse(d);
			open.get(m.id)?.(m);
		};
		const send = (method, params = {}) =>
			new Promise((done, fail) => {
				const timer = setTimeout(() => fail(new Error(`${method} antwortet nicht`)), 5000);
				open.set(++id, (m) => (clearTimeout(timer), m.error ? fail(new Error(m.error.message)) : done(m.result)));
				ws.send(JSON.stringify({ id, method, params }));
			});
		try {
			return await jobs(send);
		} finally {
			ws.close();
		}
	}
	const isOver = (t) => t.url.includes('overlay.html');
	app.list = list;
	const side = (find) => ({
		eval: (js) => talk(find, async (send) => (await send('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true })).result.value),
		send: (method, params) => talk(find, (send) => send(method, params)),
		tap: (x, y, times = 1) =>
			talk(find, async (send) => {
				await send('Emulation.setTouchEmulationEnabled', { enabled: true });
				for (let i = 0; i < times; i++) {
					await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
					await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
					await sleep(120);
				}
			}),
		shot: async (name) => {
			if (!SHOTS) return;
			mkdirSync(SHOTS, { recursive: true });
			const { data: png } = await talk(find, (send) => send('Page.captureScreenshot', { format: 'png' }));
			writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(png, 'base64'));
		}
	});
	app.over = side(isOver);
	app.page = side((t) => !isOver(t));
	app.extern = side((t) => !isOver(t) && app.externUrl && t.url.startsWith(app.externUrl));
	app.press = (label) => app.over.eval(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent === ${JSON.stringify(label)}); b?.click(); return Boolean(b); })()`);
	app.layer = () => app.over.eval('document.body.className');
	app.stop = async () => {
		if (app.code !== undefined) return;
		const gone = new Promise((done) => proc.once('exit', done));
		await app.over.eval(`void window.kiosk.call('quit')`).catch(() => {});
		await Promise.race([gone, sleep(5000)]);
		proc.kill();
	};
	return app;
}
const folder = () => mkdtempSync(join(tmpdir(), 'hvk-app-'));
const clean = (dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
const title = (app) => app.page.eval(`document.getElementById('h')?.textContent`);

test('Einrichtung, Tastatur, Gerätemenü, fremde Seite', { concurrency: true }, async (t) => {
	const parts = [];
	const part = (name, ...how) => parts.push(t.test(name, ...how));
	part('erste Einrichtung bis Beenden', async () => {
		const [dir, srv, other] = [folder(), await fake(), await fake()];
		other.mode = 'other';
		const app = await start(dir);
		try {
			await until('Einrichtung', async () => (await app.layer()) === 'setup');
			// Die eigene Tastatur steht auch in der Einrichtung bereit
			await app.over.eval(`document.querySelector('input').value = 'a b'`);
			await app.press('Verbinden');
			await until('ungültig', () => app.over.eval(`document.body.innerText.includes('keine gültige Adresse')`));
			await app.over.eval(`document.querySelector('input').value = '127.0.0.1:${other.port}'`);
			await app.press('Verbinden');
			await until('etwas anderes', () => app.over.eval(`document.body.innerText.includes('etwas anderes als HorizonView')`));
			await app.over.shot('einrichtung');
			await app.over.eval(`document.querySelector('input').value = '127.0.0.1:${srv.port}'`);
			await app.press('Verbinden');
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await until('Schicht weg', async () => (await app.layer()) === '');
			assert.equal(JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).url, srv.url);
			// Die Webseite selbst bekommt keine Befehle in die Hand
			assert.equal(await app.page.eval(`typeof kiosk + typeof require + typeof process`), 'undefinedundefinedundefined');

			// Tastatur: antippen, schreiben, löschen
			const { height } = await app.page.eval(`({ height: innerHeight })`);
			const open = () => app.page.eval(`Boolean(document.querySelector('[popover]:popover-open'))`);
			assert.equal(await open(), false);
			await app.page.tap(400, 120);
			await until('Tastatur offen', open);
			await app.page.shot('tastatur');
			const wide = await app.page.eval('document.documentElement.clientWidth');
			const board = Math.min(370, Math.max(230, height * 0.38));
			const row = (i) => height - board + 10 + ((board - 20 + 7) / 5) * (i + 0.45);
			const col = (i, n) => 10 + ((wide - 20) / n) * (i + 0.5);
			await app.page.tap(col(0, 11), row(1));
			await app.page.tap(col(5, 11), row(1));
			await until('qz getippt', async () => (await app.page.eval('a.value')) === 'qz');
			await app.page.tap(wide - 70, row(3));
			await until('gelöscht', async () => (await app.page.eval('a.value')) === 'q');
			assert.equal(await app.page.eval('outside'), 0, 'Tippen gilt nicht als daneben geklickt');
			await app.page.tap(200, 300);
			await until('Tastatur zu', async () => !(await open()));
			// Ein Feld ganz unten: Tastatur weicht nach oben aus
			await app.page.tap(400, 640);
			await until('Tastatur oben', () => app.page.eval(`document.querySelector('[popover]')?.className === 'top'`));
			await app.page.shot('zahlen');
			await app.page.eval('n.blur()');
			await until('wieder zu', async () => !(await open()));
			// Im Dialog wäre alles außerhalb gesperrt
			await app.page.eval('d.showModal()');
			await app.page.eval('i.blur()');
			await sleep(300);
			const at = await app.page.eval(`(() => { const r = i.getBoundingClientRect(); return { x: r.x + 20, y: r.y + 20 }; })()`);
			await app.page.tap(at.x, at.y);
			await until('Tastatur im Dialog', open);
			await app.page.tap(col(1, 11), row(1));
			await until('im Dialog getippt', async () => (await app.page.eval('i.value')) === 'w');
			await app.page.eval('d.close()');

			// Ecke fünfmal antippen
			await app.page.tap(20, 20, 4);
			assert.equal(await app.layer(), '');
			await sleep(2600);
			await app.page.tap(20, 20, 5);
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');
			await app.over.shot('menue');
			await app.press('Aus');
			await until('Tastatur aus', () => JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).keyboard === 'off');
			await app.press('Schließen');
			await until('Menü zu', async () => (await app.layer()) === '');
			await app.page.tap(400, 120);
			await sleep(400);
			assert.equal(await open(), false, 'abgeschaltete Tastatur bleibt zu');

			// Fremde Seite öffnet daneben, das Dashboard bleibt
			app.externUrl = `http://localhost:${other.port}`;
			await app.page.eval(`void (location.href = '${app.externUrl}/')`);
			await until('fremdes Fenster', async () => (await app.list()).some((x) => x.url.startsWith(app.externUrl)));
			assert.ok((await app.list()).some((x) => x.url === srv.url), 'Dashboard bleibt offen');
			await until('fremde Seite da', () => app.extern.eval(`document.body.innerText.includes('Andere Seite')`));
			await sleep(200);
			await app.extern.shot('fremd');
			await app.extern.tap(90, height - 42);
			await until('zurück', async () => !(await app.list()).some((x) => x.url.startsWith(app.externUrl)));

			// Beenden braucht zwei Tipps und gilt nicht als Absturz
			app.externUrl = undefined;
			await app.page.tap(20, 20, 5);
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');
			await app.press('App beenden');
			await sleep(200);
			assert.equal(app.code, undefined);
			await app.press('Wirklich beenden?');
			await until('beendet', () => app.code !== undefined);
			assert.equal(app.code, 0);
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			await other.down();
			clean(dir);
		}
	});

	part('Ausfall, Absturz, leere Seite', async () => {
		const [dir, srv] = [folder(), await fake()];
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url }));
		await srv.down();
		const app = await start(dir);
		try {
			await until('nicht erreichbar', async () => (await app.layer()) === 'offline');
			await until('Text', () => app.over.eval(`document.body.innerText.includes('nicht erreichbar')`));
			await app.over.shot('ausfall');
			await srv.up();
			await until('kommt von selbst wieder', async () => (await app.layer()) === '' && (await title(app)) === 'Dashboard');
			// Server davor meldet einen Fehler, während HorizonView neu startet
			srv.mode = '500';
			await app.page.eval('void location.reload()');
			await until('Fehlerseite verdeckt', async () => (await app.layer()) === 'offline');
			srv.mode = 'ok';
			await until('wieder da', async () => (await app.layer()) === '' && (await title(app)) === 'Dashboard');
			// Absturz der Seite
			const before = await app.page.eval('+localStorage.starts');
			await app.page.send('Page.crash').catch(() => {});
			await until('nach dem Absturz neu geladen', async () => (await app.page.eval('+localStorage.starts')) > before);
			// Leere Seite wird erkannt und neu geladen
			await app.page.eval(`void document.body.replaceChildren()`);
			await until('leere Seite erneuert', async () => (await title(app)) === 'Dashboard', 25_000);
			// Hängende Seite
			await app.page.eval(`setTimeout(() => { for (;;); }, 50), 1`);
			await sleep(300);
			await until('hängende Seite erneuert', async () => (await title(app)) === 'Dashboard', 30_000);
			assert.equal(app.code, undefined, 'die App selbst lief durch');
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	part('Bildschirm, Aufwecken, Anzeige', async () => {
		const [dir, srv] = [folder(), await fake()];
		const calls = join(dir, 'befehle.txt');
		const told = () => readFileSync(calls, 'utf8');
		writeFileSync(calls, '');
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url }));
		const app = await start(dir, { HVK_PRETEND: calls });
		const saved = () => JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).screen;
		try {
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await app.page.eval(`window.clicks = 0, window.frames = 0, document.addEventListener('click', () => clicks++), (function f() { frames++; requestAnimationFrame(f); })()`);
			await app.page.tap(20, 20, 5);
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');
			await app.press('Anzeige und Ton');
			await until('Anzeige', async () => (await app.layer()) === 'display');
			await app.over.shot('anzeige');
			// Helligkeit: Schleier über der Seite, der nichts abfängt
			await app.over.eval(`(() => { const r = document.querySelector('input.range'); r.value = 40; r.dispatchEvent(new Event('input')); })()`);
			await until('gespeichert', () => saved()?.brightness === 40);
			await until('abgedunkelt', async () => (await app.page.eval(`getComputedStyle(document.documentElement, '::after').opacity`)) === '0.6');
			// Nacht einschalten zeigt eigene Einstellungen
			await app.over.eval(`document.querySelector('.switch').click()`);
			await until('Nacht', () => saved().night.on);
			await app.over.eval(`document.querySelector('.clock button').click()`);
			await until('halbe Stunde früher', () => saved().night.from === '21:30');
			await app.over.shot('nacht');
			await app.over.eval(`document.querySelector('.switch').click()`);
			// Ton
			const saysOutput = (name) => app.over.eval(`[...document.querySelectorAll('button.on')].some((b) => b.textContent === '${name}')`);
			await app.over.eval(`(() => { const r = [...document.querySelectorAll('input.range')].at(-1); r.value = 65; r.dispatchEvent(new Event('input')); })()`);
			await until('Lautstärke', () => told().includes('set-volume @DEFAULT_AUDIO_SINK@ 65%'));
			await app.press('Stumm');
			await until('stumm', () => told().includes('set-mute @DEFAULT_AUDIO_SINK@ 1'));
			await until('Knopf zeigt es', () => app.over.eval(`document.body.innerText.includes('Ton an')`));
			await app.press('USB Audio');
			await until('anderer Ausgang', () => told().includes('wpctl set-default 56') && saysOutput('USB Audio'));
			await app.over.shot('ton');
			await app.press('HDMI');
			await until('wieder HDMI', () => told().includes('wpctl set-default 72') && saysOutput('HDMI'));
			await app.press('Testton');
			await until('Testton', () => app.out.includes('Testton'));
			await app.press('Zurück');
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');

			// Dunkel: Bildschirm aus, Seite ruht
			await app.press('Bildschirm jetzt aus');
			await until('schwarz', async () => (await app.layer()) === 'sleep');
			await until('ausgeschaltet', () => told().trim().endsWith('PowerSaveMode i 3'));
			await until('Seite unsichtbar', async () => (await app.page.eval('document.visibilityState')) === 'hidden');
			await app.page.eval('void (clicks = 0)');
			const before = await app.page.eval('frames');
			await sleep(600);
			assert.ok((await app.page.eval('frames')) - before <= 1, 'keine Animationen im Dunkeln');
			assert.equal((await app.layer()), 'sleep');
			// Erste Berührung weckt nur, auch wenn man ungeduldig weitertippt
			await app.over.tap(400, 220);
			await until('eingeschaltet', () => told().trim().endsWith('PowerSaveMode i 0'));
			await until('Seite wieder da', async () => (await app.page.eval('document.visibilityState')) === 'visible');
			assert.equal(await app.layer(), 'sleep rising');
			await app.over.tap(400, 220, 2);
			await until('frei', async () => (await app.layer()) === '');
			assert.equal(await app.page.eval('clicks'), 0, 'nichts kam beim Dashboard an');
			await app.page.tap(400, 400);
			await until('jetzt gilt es', async () => (await app.page.eval('clicks')) === 1);

			// Beenden im Dunkeln schaltet wieder ein
			await app.over.eval(`void window.kiosk.call('sleep')`);
			await until('wieder dunkel', () => told().trim().endsWith('PowerSaveMode i 3'));
			await app.over.eval(`void window.kiosk.call('quit')`).catch(() => {});
			await until('beendet', () => app.code !== undefined);
			assert.ok(told().trim().endsWith('PowerSaveMode i 0'));
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	part('geht nach der Zeit von selbst aus', async () => {
		const [dir, srv] = [folder(), await fake()];
		const calls = join(dir, 'befehle.txt');
		writeFileSync(calls, '');
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url, screen: { off: 0.05 } }));
		const app = await start(dir, { HVK_PRETEND: calls });
		try {
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await until('dunkel', async () => (await app.layer()) === 'sleep');
			assert.ok(app.out.includes('ohne Berührung'));
			// Fällt das Netz im Dunkeln aus, bleibt es dunkel
			await srv.down();
			await app.page.eval('void location.reload()').catch(() => {});
			await until('gemerkt', () => app.out.includes('Seite nicht erreichbar'));
			assert.equal(await app.layer(), 'sleep');
			await app.over.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))`);
			await until('Hinweis nach dem Aufwecken', async () => (await app.layer()) === 'offline');
			await srv.up();
			await until('wieder da', async () => (await title(app)) === 'Dashboard' && (await app.layer()) !== 'offline', 25_000);
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	part('mit HorizonView verbinden und fernsteuern', async () => {
		const [dir, srv] = [folder(), await fake()];
		const calls = join(dir, 'befehle.txt');
		const told = () => readFileSync(calls, 'utf8');
		const saved = () => JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
		writeFileSync(calls, '');
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url }));
		const app = await start(dir, { HVK_PRETEND: calls });
		try {
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await app.over.eval(`void window.kiosk.call('menu')`);
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');
			await app.press('Mit HorizonView verbinden');
			await until('Verbinden', async () => (await app.layer()) === 'link');
			await app.press('Verbinden');
			await until('Code', () => app.over.eval(`Boolean(document.querySelector('.code'))`));
			assert.equal((await app.over.eval(`document.querySelector('.code').textContent`)).replace(' ', ''), srv.kiosk.code);
			await app.over.shot('code');
			assert.equal(saved().link, undefined, 'vor der Eingabe wird nichts gespeichert');
			srv.kiosk.accepted = true;
			await until('verbunden', () => app.over.eval(`document.body.innerText.includes('Mit HorizonView verbunden')`));
			assert.equal(saved().link.key, srv.kiosk.key);
			await until('Stand gemeldet', () => srv.kiosk.state?.volume === 40 && srv.kiosk.state.on === true);
			await app.press('Zurück');
			await app.press('Schließen');

			srv.send('volume', 25);
			await until('leiser', () => told().includes('set-volume @DEFAULT_AUDIO_SINK@ 25%'));
			await until('zurückgemeldet', () => srv.kiosk.state.volume === 25);
			srv.send('screen', { off: 0, brightness: 70, night: { on: true, from: '23:00', to: '05:00', off: 2, brightness: 20 } });
			await until('Helligkeit', () => saved().screen.brightness === 70 && saved().screen.night.from === '23:00');
			// Unsinn und Unbekanntes bleibt folgenlos
			srv.send('volume', '$(reboot)');
			srv.send('signOut');
			srv.send('constructor');
			srv.send('sleep');
			await until('dunkel', async () => (await app.layer()) === 'sleep');
			await until('dunkel gemeldet', () => srv.kiosk.state.on === false);
			assert.ok(!told().includes('reboot'));
			// Die Klingel weckt über das Dashboard
			await until('Seite ruht', async () => (await app.page.eval('document.visibilityState')) === 'hidden');
			await until('ausgeschaltet', () => told().trim().endsWith('PowerSaveMode i 3'));
			// Im Dunkeln ist der HDMI-Ton weg. Die andere Tonkarte bleibt unberührt, gestellt wird nach dem Aufwecken.
			srv.send('volume', 35);
			await until('vorgemerkt', () => srv.kiosk.state.volume === 35);
			assert.ok(!told().includes('35%'));
			await app.page.eval(`window.heard = 0, window.addEventListener('hv-sound', () => heard++), 0`);
			assert.equal(await app.page.eval(`window.dispatchEvent(new Event('hv-wake', { cancelable: true }))`), false, 'die Seite soll mit dem Ton warten');
			await until('geweckt', async () => (await app.layer()) === '');
			// Daran erkennt HorizonView, dass es eine Durchsage jetzt zeigen und vorlesen darf
			await until('Seite sichtbar', async () => (await app.page.eval('document.visibilityState')) === 'visible');
			await until('Lautstärke nachgeholt', () => told().includes('set-volume @DEFAULT_AUDIO_SINK@ 35%'));
			await until('Ton bereit', async () => (await app.page.eval('heard')) === 1);
			assert.equal(srv.kiosk.state.volume, 35);
			assert.equal(await app.page.eval(`window.dispatchEvent(new Event('hv-wake', { cancelable: true }))`), true, 'ist es hell, wartet niemand');
			srv.send('sleep');
			await until('wieder dunkel', async () => (await app.layer()) === 'sleep');
			// Ausgang im Dunkeln wählen und testen: beides wartet auf das Bild
			await until('ausgeschaltet', () => told().trim().endsWith('PowerSaveMode i 3'));
			assert.deepEqual(srv.kiosk.state.outputs.map((o) => o.name), ['USB Audio', 'HDMI']);
			srv.send('output', 'erfunden');
			srv.send('output', 'usb');
			await until('gemerkt', () => srv.kiosk.state.output === 'usb');
			assert.ok(!told().includes('set-default'));
			srv.send('tone');
			await until('Testton nach dem Aufwecken', () => told().includes('wpctl set-default 56') && app.out.includes('Testton'));
			assert.equal(await app.layer(), '');
			srv.send('sleep');
			await until('noch einmal dunkel', async () => (await app.layer()) === 'sleep');
			srv.send('wake');
			await until('aus der Ferne geweckt', async () => (await app.layer()) === '');
			// Antworten mit falschem Siegel zählen nicht
			srv.kiosk.forge = true;
			srv.send('volume', 90);
			await sleep(800);
			assert.ok(!told().includes('90%'));
			srv.kiosk.queue = [];
			srv.kiosk.forge = false;
			await sleep(300);
			srv.send('update');
			await until('Paket geholt', () => srv.kiosk.fetched && app.out.includes('App startet neu'));
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	// Mit dem echten, gepackten Server aus dem Add-on, davor ein Ersatz für Home Assistant
	const packed = join(APP, '../addon-horizonview/app/server.mjs');
	part('zusammen mit dem gepackten Add-on', { skip: !existsSync(packed) }, async () => {
		const [dir, data] = [folder(), folder()];
		const { WebSocketServer } = createRequire(join(APP, '../horizonview/package.json'))('ws');
		const ha = createServer((_req, res) => res.end('ha'));
		new WebSocketServer({ server: ha }).on('connection', (ws) => {
			ws.send('{"type":"auth_required"}');
			ws.on('message', (raw) => {
				const m = JSON.parse(raw);
				ws.send(m.type === 'auth' ? '{"type":"auth_ok"}' : JSON.stringify({ id: m.id, type: 'result', success: true, result: { id: 'c', is_admin: true } }));
			});
		});
		await new Promise((done) => ha.listen(0, '127.0.0.1', done));
		const port = await new Promise((done) => {
			const probe = createServer().listen(0, '127.0.0.1', () => {
				const free = probe.address().port;
				probe.close(() => done(free));
			});
		});
		const server = spawn(process.execPath, [packed], { env: { ...process.env, PORT: String(port), DATA_DIR: data, HASS_URL: `http://127.0.0.1:${ha.address().port}` }, stdio: 'ignore' });
		running.add(server);
		const base = `http://127.0.0.1:${port}`;
		const call = async (method, path = '', body) => {
			const res = await fetch(`${base}/hv/kiosk${path}`, { method, headers: { 'x-hv': '1', 'x-hv-token': 'a.chef.x' }, body: body && JSON.stringify(body) });
			assert.equal(res.status, 200, `${method} ${path}`);
			return res.json();
		};
		await until('Server', () => fetch(base).then((r) => r.ok, () => false));
		const calls = join(dir, 'befehle.txt');
		writeFileSync(calls, '');
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: `${base}/` }));
		const app = await start(dir, { HVK_PRETEND: calls });
		try {
			await until('geladen', async () => (await app.layer()) === '');
			await app.over.eval(`void window.kiosk.call('link')`);
			await until('Verbinden', async () => (await app.layer()) === 'link');
			await app.press('Verbinden');
			await until('Code', () => app.over.eval(`Boolean(document.querySelector('.code'))`));
			const code = await app.over.eval(`document.querySelector('.code').textContent`);
			const { pending } = await call('GET');
			await call('PUT', '/accept', { id: pending[0].id, code });
			const now = async () => (await call('GET')).kiosks[0];
			await until('Stand im Add-on', async () => (await now())?.state.volume === 40);
			const kiosk = await now();
			assert.equal(kiosk.online, true);
			assert.equal(kiosk.version, (await call('GET')).app, 'das Add-on liefert genau diese Fassung');
			await call('PUT', `/${kiosk.id}`, { command: 'volume', value: 15 });
			await until('leiser', async () => (await now()).state.volume === 15);
			await call('PUT', `/${kiosk.id}`, { command: 'sleep' });
			await until('dunkel', async () => (await now()).state.on === false);
			await call('PUT', `/${kiosk.id}`, { command: 'wake' });
			await until('hell', async () => (await now()).state.on === true);
			await call('PUT', `/${kiosk.id}`, { command: 'update' });
			await until('Paket mit gültigem Siegel geholt', () => app.out.includes('Neue Fassung eingespielt') && app.out.includes('App startet neu'));
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			server.kill();
			ha.closeAllConnections();
			ha.close();
			clean(dir);
			await sleep(300);
			clean(data);
		}
	});

	part('als Fenster auf dem Linux-Desktop', async () => {
		const [dir, srv] = [folder(), await fake()];
		const calls = join(dir, 'befehle.txt');
		writeFileSync(calls, '');
		writeFileSync(`${calls}.idle`, '200');
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url, screen: { off: 0.05 } }));
		const app = await start(dir, { HVK_PRETEND: calls });
		try {
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await app.over.eval(`void window.kiosk.call('menu')`);
			await until('Gerätemenü', async () => (await app.layer()) === 'menu');
			await app.over.shot('menue-fenster');
			await app.press('Als Fenster zeigen');
			await until('Fenster', () => app.out.includes('Als Fenster'));
			// Jemand arbeitet in einem anderen Programm: Der Bildschirm bleibt an
			await sleep(4500);
			assert.equal(await app.layer(), '');
			writeFileSync(`${calls}.idle`, '9000000');
			await until('niemand mehr da', async () => (await app.layer()) === 'sleep');
			assert.match(app.out, /Bildschirm aus: .*\n.*Vollbild/);
			// Berührung, die nur das System bemerkt hat
			await sleep(2500);
			writeFileSync(`${calls}.idle`, '100');
			await until('geweckt', async () => (await app.layer()) === '');
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	part('zu viel Speicher', async () => {
		const [dir, srv] = [folder(), await fake()];
		writeFileSync(join(dir, 'config.json'), JSON.stringify({ url: srv.url }));
		const app = await start(dir, { HVK_MEMORY: '20' });
		try {
			await until('frisch geladen', async () => (await app.page.eval('+localStorage.starts')) > 1, 25_000);
			assert.match(app.out, /wird frisch geladen/);
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});

	part('eigenes Zertifikat und Neustart', async () => {
		const dir = folder();
		const [key, cert] = [join(dir, 'k.pem'), join(dir, 'c.pem')];
		execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
		const srv = await fake({ key: readFileSync(key), cert: readFileSync(cert) });
		const data = join(dir, 'daten');
		let app = await start(data);
		try {
			await until('Einrichtung', async () => (await app.layer()) === 'setup');
			await app.over.eval(`document.querySelector('input').value = '${srv.url}'`);
			await app.press('Verbinden');
			await until('Zertifikat gezeigt', () => app.over.eval(`document.body.innerText.includes('Fingerabdruck: sha256/')`));
			assert.equal(srv.hits, 0, 'vorher geht nichts an die Gegenstelle');
			await app.press('Diesem Zertifikat vertrauen');
			await until('Dashboard', async () => (await title(app)) === 'Dashboard');
			await app.page.eval(`void (localStorage.angemeldet = 'ja')`);
			await app.stop();
			app = await start(data);
			await until('nach dem Neustart gleich da', async () => (await title(app)) === 'Dashboard');
			assert.equal(await app.page.eval('localStorage.angemeldet'), 'ja');
			assert.equal(await app.layer(), '');
		} catch (error) {
			console.log(app.out);
			throw error;
		} finally {
			await app.stop();
			await srv.down();
			clean(dir);
		}
	});
	await Promise.all(parts);
});
