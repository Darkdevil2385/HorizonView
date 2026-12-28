import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import type { AdminCheck } from './admin.ts';
import { artwork, forgetArtwork } from './artwork.ts';
import { keys, keySources } from './keys.ts';
import { mapTiler } from './maptiler.ts';
import { haApp, proxy } from './proxy.ts';
import type { OutsideWeather } from './outside.ts';
import { familyBook } from './family.ts';
import type { SharedState } from './shared.ts';
import { languageBook } from './languages.ts';
import { announcer } from './announce.ts';
import type { Charger } from './charge.ts';
import { kioskDesk, ownPort, type Answer } from './kiosk.ts';
import { pinBook } from './pin.ts';
import { HttpError, type Store } from './store.ts';
import { cardImages, folders, listMedia, readMedia, removeMedia, saveMedia } from './media.ts';
import { buildFlow, buildScene, checkFlow, checkScene, FLOW_ID, isFlowId, isSceneId, opens, SCENE_ID } from '../src/lib/flows.ts';
import { buildShutter, checkPlan, GATES, isShutterId, shutterId } from '../src/lib/shutters.ts';
import { buildWeek, checkWeek, isWeekId, weekId } from '../src/lib/week.ts';
import { buildAutomation, checkTimer, isTimerId, TIMER_ID_PREFIX } from '../src/lib/timers.ts';
import { KEY_NAMES, type Boot, type Keys } from '../src/lib/types.ts';

export interface ApiOptions {
	store: Store;
	shared: SharedState;
	outside: OutsideWeather;
	charger: Charger;
	admin: AdminCheck;
	version: string;
	hassUrl?: string;
	hassPort?: string;
	/** Home Assistant aus Sicht des Servers. Ohne eigenen `token` gilt die Anmeldung des Browsers. */
	core: { url: string; token?: string };
	/** Direkte Adresse von Home Assistant für Bausteine eingebetteter Karten */
	hassInternal: string;
	/** Ordner mit alten Horizon-Dateien */
	shareDir: string;
	/** mitgelieferte Hintergrundbilder */
	mediaDir: string;
	/** Ordner mit `keys.json`, falls es mitgelieferte Schlüssel gibt */
	privateDir?: string;
	/** Ordner mit weiteren Sprachen */
	languagesDir?: string;
	/** Ordner mit der mitgelieferten Kiosk-App */
	kioskDir?: string;
	/** Pfad zu @iconify-json/mdi/icons.json */
	mdiFile: string;
}

const MAX_BODY = 4 * 1024 * 1024;

async function raw(req: IncomingMessage, max: number): Promise<Buffer> {
	const parts: Buffer[] = [];
	let size = 0;
	for await (const part of req) {
		size += part.length;
		if (size > max) throw new HttpError(413, 'Zu groß');
		parts.push(part as Buffer);
	}
	return Buffer.concat(parts);
}

async function body<T>(req: IncomingMessage): Promise<T> {
	const data = await raw(req, MAX_BODY);
	try {
		return JSON.parse(data.toString('utf8'));
	} catch {
		throw new HttpError(400, 'Kein gültiges JSON');
	}
}

type IconSet = { prefix: string; icons: Record<string, unknown>; [key: string]: unknown };
let mdi: Promise<IconSet> | undefined;

/** Material-Icons liegen bei. Andere Sammlungen holt der Server einmal und merkt sie sich. */
async function icons(o: ApiOptions, prefix: string, names: string[]): Promise<IconSet> {
	if (!/^[a-z0-9-]{1,40}$/.test(prefix) || names.some((n) => !/^[a-z0-9-]{1,80}$/.test(n)))
		throw new HttpError(400, 'Ungültiges Symbol');
	if (prefix === 'mdi') {
		mdi ??= readFile(o.mdiFile, 'utf8').then((raw) => JSON.parse(raw));
		const all = await mdi;
		const aliases = (all.aliases ?? {}) as Record<string, { parent: string }>;
		const found: Record<string, unknown> = {};
		for (const n of names) {
			const icon = all.icons[n] ?? all.icons[aliases[n]?.parent];
			if (icon) found[n] = icon;
		}
		return {
			prefix,
			icons: found,
			not_found: names.filter((n) => !found[n]),
			width: 24,
			height: 24
		};
	}
	const file = join(o.store.dir, 'icons', `${prefix}.json`);
	const cache: IconSet = await readFile(file, 'utf8')
		.then((raw) => JSON.parse(raw))
		.catch(() => ({ prefix, icons: {} }));
	const missing = names.filter((n) => !cache.icons[n]);
	if (missing.length) {
		const res = await fetch(`https://api.iconify.design/${prefix}.json?icons=${missing.join(',')}`, {
			signal: AbortSignal.timeout(8000)
		}).catch(() => undefined);
		if (res?.ok) {
			const got = (await res.json()) as IconSet;
			const { width, height } = got as { width?: number; height?: number };
			for (const [n, icon] of Object.entries(got.icons ?? {}))
				cache.icons[n] = { width, height, ...(icon as object) };
			await mkdir(join(o.store.dir, 'icons'), { recursive: true });
			await writeFile(file, JSON.stringify(cache), 'utf8');
		}
	}
	const found = Object.fromEntries(
		names.filter((n) => cache.icons[n]).map((n) => [n, cache.icons[n]])
	);
	return { prefix, icons: found, not_found: names.filter((n) => !found[n]) };
}

/** Symbolnamen zu einem englischen Wort, kürzeste zuerst */
async function findIcons(o: ApiOptions, word: string): Promise<string[]> {
	const w = word.toLowerCase().replace(/^mdi:/, '').replace(/[^a-z0-9-]/g, '');
	if (w.length < 2) return [];
	mdi ??= readFile(o.mdiFile, 'utf8').then((raw) => JSON.parse(raw));
	return Object.keys((await mdi).icons)
		.filter((n) => n.includes(w))
		.sort((a, b) => Number(b.startsWith(w)) - Number(a.startsWith(w)) || a.length - b.length)
		.slice(0, 90);
}

/**
 * Zeitplan als Automation anlegen, ändern oder löschen. Die Automation entsteht hier aus geprüften
 * Feldern: niemand kann darüber beliebige Automationen schreiben oder fremde löschen.
 */
/** Anfrage an Home Assistant, mit verständlichen Fehlern */
export async function core<T>(o: Pick<ApiOptions, 'core'>, req: IncomingMessage | undefined, path: string, method: string, data?: unknown): Promise<T> {
	const res = await fetch(`${o.core.url}/api/${path}`, {
		method,
		headers: { Authorization: `Bearer ${o.core.token || req?.headers['x-hv-token']}`, 'Content-Type': 'application/json' },
		body: data === undefined ? undefined : JSON.stringify(data),
		signal: AbortSignal.timeout(15_000)
	}).catch(() => {
		throw new HttpError(502, 'Home Assistant ist nicht erreichbar');
	});
	const answer = (await res.json().catch(() => ({}))) as { message?: string };
	if (!res.ok) throw new HttpError(502, `Home Assistant hat abgelehnt: ${answer.message || res.status}`);
	return answer as T;
}

async function timers(o: ApiOptions, req: IncomingMessage, id?: string): Promise<{ id: string }> {
	if (id !== undefined && !isTimerId(id)) throw new HttpError(400, 'Unbekannter Zeitplan');
	let automation: unknown;
	if (req.method === 'PUT') {
		const { timer, name } = await body<{ timer: unknown; name?: string }>(req);
		const checked = checkTimer(timer);
		if ('error' in checked) throw new HttpError(400, checked.error);
		automation = buildAutomation(checked.timer, String(name || checked.timer.entity_id).trim().slice(0, 80));
		id ??= `${TIMER_ID_PREFIX}${Date.now()}`;
	} else if (req.method !== 'DELETE' || !id) throw new HttpError(405, 'Nicht erlaubt');
	await core(o, req, `config/automation/config/${id}`, automation ? 'POST' : 'DELETE', automation);
	return { id: id! };
}

/** Zeiten eines Rollos, genauso abgesichert. Tore und Türen lehnt der Server ab. */
async function shutters(o: ApiOptions, req: IncomingMessage, id?: string): Promise<{ id: string }> {
	if (req.method === 'DELETE' && isShutterId(id)) return (await core(o, req, `config/automation/config/${id}`, 'DELETE'), { id });
	if (req.method !== 'PUT' || id !== undefined) throw new HttpError(405, 'Nicht erlaubt');
	const { plan, name } = await body<{ plan: unknown; name?: string }>(req);
	const checked = checkPlan(plan);
	if ('error' in checked) throw new HttpError(400, checked.error);
	const entity = checked.plan.entity_id;
	const state = await core<{ attributes?: { device_class?: string } }>(o, req, `states/${entity}`, 'GET');
	if (GATES.includes(String(state.attributes?.device_class))) throw new HttpError(400, 'Tore und Türen öffnet HorizonView nicht von selbst');
	const own = shutterId(entity);
	await core(o, req, `config/automation/config/${own}`, 'POST', buildShutter(checked.plan, String(name || entity).trim().slice(0, 80)));
	return { id: own };
}

/** Wochenplan eines Geräts, genauso abgesichert */
async function weeks(o: ApiOptions, req: IncomingMessage, id?: string): Promise<{ id: string }> {
	if (req.method === 'DELETE' && isWeekId(id)) return (await core(o, req, `config/automation/config/${id}`, 'DELETE'), { id });
	if (req.method !== 'PUT' || id !== undefined) throw new HttpError(405, 'Nicht erlaubt');
	const { plan, name } = await body<{ plan: unknown; name?: string }>(req);
	const checked = checkWeek(plan);
	if ('error' in checked) throw new HttpError(400, checked.error);
	const entity = checked.plan.entity_id;
	const own = weekId(entity);
	await core(o, req, `config/automation/config/${own}`, 'POST', buildWeek(checked.plan, String(name || entity).trim().slice(0, 80)));
	return { id: own };
}

/** Szenen und Abläufe. Der Server baut beides selbst, gespeichert wird nur Geprüftes unter eigenen Kennungen. */
async function routines(o: ApiOptions, req: IncomingMessage, what: 'scenes' | 'flows', id?: string): Promise<unknown> {
	const scenes = what === 'scenes';
	if (id !== undefined && !(scenes ? isSceneId(id) : isFlowId(id))) throw new HttpError(400, 'Das ist nicht hier entstanden');
	const path = `config/${scenes ? 'scene' : 'automation'}/config/`;
	if (req.method === 'GET' && id && scenes) return core(o, req, path + id, 'GET');
	if (req.method === 'DELETE' && id) return (await core(o, req, path + id, 'DELETE'), { id });
	if (req.method !== 'PUT') throw new HttpError(405, 'Nicht erlaubt');
	const sent = await body<{ scene?: unknown; flow?: unknown }>(req);
	const checked = scenes ? checkScene(sent.scene) : checkFlow(sent.flow);
	if ('error' in checked) throw new HttpError(400, checked.error);
	const made = 'scene' in checked ? checked.scene : checked.flow;
	// Ob ein Rollo in Wahrheit ein Tor ist, weiß nur Home Assistant
	const covers = [...new Set(opens(made))];
	const kinds = await Promise.all(covers.map((cover) => core<{ attributes?: { device_class?: string } }>(o, req, `states/${cover}`, 'GET').catch(() => undefined)));
	if (kinds.some((e) => ['garage', 'gate', 'door'].includes(String(e?.attributes?.device_class)))) throw new HttpError(400, 'Tore und Türen öffnet HorizonView nicht von selbst');
	id ??= `${scenes ? SCENE_ID : FLOW_ID}${Date.now()}`;
	await core(o, req, path + id, 'POST', 'scene' in checked ? buildScene(checked.scene) : buildFlow(checked.flow));
	return { id };
}

/** Kurze Kennung eines Textes, damit der Browser geänderten Code neu lädt */
const mark = (text: string) => (text ? createHash('sha256').update(text).digest('hex').slice(0, 12) : undefined);
const importable = (name: string) => /^[\w. -]+\.ya?ml$/i.test(name) && !name.startsWith('.') && !name.startsWith('configuration');

/** Beantwortet alles unter `hv/`. `false`: nicht zuständig. */
export async function api(o: ApiOptions, req: IncomingMessage, res: ServerResponse) {
	const url = new URL(req.url ?? '/', 'http://x');
	const path = url.pathname.split('/').filter(Boolean);
	if (path[0] !== 'hv') return proxy(o.hassInternal, req, res);
	const [, what, id, sub, time] = path;
	const method = req.method ?? 'GET';

	const send = (status: number, value: unknown, cache = 'no-store') => {
		const text = JSON.stringify(value);
		res.writeHead(status, {
			'Content-Type': 'application/json; charset=utf-8',
			'Content-Length': Buffer.byteLength(text),
			'Cache-Control': cache
		});
		res.end(text);
	};

	try {
		const needAdmin = async () => {
			// Eigener Header: fremde Webseiten können ihn nicht mitschicken
			if (req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			if (!(await o.admin.allowed(req)))
				throw new HttpError(403, 'Nur ein Home-Assistant-Admin darf das ändern');
		};
		// Am eigenen Port kommt jeder im Netz vorbei. Persönliches gibt es deshalb nur mit Anmeldung.
		const needLogin = async () => {
			if (!(await o.admin.known(req))) throw new HttpError(401, 'Bitte bei Home Assistant anmelden');
		};
		if (what === 'screens' && method === 'PUT' && id) {
			// Das Einzige, was jeder Angemeldete schreiben darf: die Größe des eigenen Bildschirms (und Erledigtes, siehe unten)
			if (req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			await o.store.saveScreen(id, await body(req));
			return (send(200, {}), true);
		}
		if (what === 'kiosk') {
			const desk = kioskDesk(o.store, o.kioskDir ?? '');
			const answer = (a: Answer) => {
				res.writeHead(a.status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(a.body), 'Cache-Control': 'no-store', ...a.headers });
				res.end(a.body);
				return true;
			};
			if (method === 'GET' && id === 'app.tgz') return answer(await desk.file());
			if (method === 'GET' && id === 'setup') return answer(desk.setup(req.headers.host, String(req.headers['x-forwarded-proto'] ?? '').split(',')[0] === 'https'));
			// Vom Wandgerät: kein Benutzer, sondern ein eigenes Siegel. Der Header hält fremde Webseiten fern.
			if (method === 'POST') {
				if (!req.headers['x-kiosk']) throw new HttpError(403, 'Nicht erlaubt');
				const text = (await raw(req, 16_384)).toString('utf8');
				if (id === 'link') return answer(await desk.link(req, text, new Promise((gone) => res.once('close', gone))));
				if (id === 'app') return answer(await desk.update(req, text));
				if (id === 'pair') {
					try {
						return answer(desk.pair(JSON.parse(text)));
					} catch (error) {
						throw error instanceof HttpError ? error : new HttpError(400, 'Kein gültiges JSON');
					}
				}
				throw new HttpError(404, 'Nicht gefunden');
			}
			await needAdmin();
			if (method === 'GET' && !id) return (send(200, await desk.list(await ownPort())), true);
			if (method === 'DELETE' && id) return (await desk.remove(id), send(200, {}), true);
			if (method === 'PUT' && id === 'accept') return (await desk.accept(await body(req)), send(200, {}), true);
			if (method === 'PUT' && id) {
				const sent = await body<{ name?: string; command?: string; value?: unknown }>(req);
				await (sent.command ? desk.command(id, sent.command, sent.value) : desk.rename(id, sent.name));
				return (send(200, {}), true);
			}
			throw new HttpError(404, 'Nicht gefunden');
		}
		if (what === 'done') {
			// Hinweise abhaken darf jeder Angemeldete, auch das Wandtablet
			if (method === 'PUT' && req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			return (send(200, method === 'PUT' ? await o.store.saveDone(await body(req)) : await o.store.done()), true);
		}
		if (what === 'announce') {
			// Wie bei Timern: Jeder im Haus, der angemeldet ist. Einschalten kann es nur ein Admin.
			if (method === 'PUT' && req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			if (!(await o.store.settings()).announce?.on) throw new HttpError(403, 'Durchsagen sind ausgeschaltet.');
			const desk = announcer(o.store);
			if (method === 'PUT') return (desk.say(await body(req)), send(200, {}), true);
			const after = url.searchParams.get('after');
			const news = await desk.after(after === null ? undefined : Number(after), new Promise((gone) => res.once('close', gone)));
			if (!res.destroyed) send(200, news);
			return true;
		}
		if (what === 'shared') {
			// Timer stellen und Zettel schreiben darf jeder im Haus, der angemeldet ist
			if (method === 'PUT' && req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			return (send(200, method === 'PUT' ? await o.shared.change(await body(req)) : await o.shared.get()), true);
		}
		if (what === 'family') {
			// Essen eintragen und abhaken darf jeder im Haus, der angemeldet ist
			if (method === 'PUT' && req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			const rev = Number(url.searchParams.get('rev') ?? NaN);
			return (send(200, method === 'PUT' ? await familyBook(o.store).change(await body(req)) : await familyBook(o.store).get(rev)), true);
		}
		if (what === 'charge' && (method === 'GET' || (method === 'PUT' && id))) {
			// Ansehen und „Jetzt laden“ darf jeder Angemeldete, den Plan selbst ändert unten nur ein Admin
			if (method === 'PUT' && req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			return (send(200, method === 'PUT' ? await o.charger.hold(id!, (await body<{ hold?: unknown }>(req)).hold) : await o.charger.get()), true);
		}
		if (what === 'outside' && method === 'GET') {
			await needLogin();
			if ((await o.store.settings()).outside === false) return (send(200, { off: true }), true);
			return (send(200, await o.outside.get(() => core(o, req, 'config', 'GET'))), true);
		}
		if (what === 'pin' && id === 'check' && method === 'PUT') {
			// Prüfen darf jeder Angemeldete, die Antwort sagt nur ja oder nein
			if (req.headers['x-hv'] !== '1') throw new HttpError(403, 'Nicht erlaubt');
			await needLogin();
			const { pin } = await body<{ pin?: unknown }>(req);
			await pinBook(o.store).check((await o.admin.who(req))?.id ?? '', String(pin ?? ''));
			return (send(200, {}), true);
		}
		if (method !== 'GET') await needAdmin();
		if (what === 'pin' && method === 'PUT' && !id) {
			await pinBook(o.store).set(String((await body<{ pin?: unknown }>(req)).pin ?? ''));
			return (send(200, { pin: await pinBook(o.store).has() }), true);
		}
		if (what === 'screens') {
			await needAdmin();
			return (send(200, await o.store.screens()), true);
		}

		if (what === 'language' && id) {
			// Auch vor der Anmeldung, sonst stünde dort die falsche Sprache
			const book = languageBook(o.store, o.languagesDir);
			if (method === 'PUT') return (await book.change(id, await body(req)), send(200, {}), true);
			if (method === 'DELETE') return (await book.remove(id), send(200, {}), true);
			return (send(200, await book.get(id)), true);
		}

		if (what === 'health') return (send(200, { ok: true }), true);
		if (what === 'boot') {
			if (!(await o.admin.known(req))) {
				// Gerade genug, um sich bei Home Assistant anzumelden
				const { language, hassUrl } = await o.store.settings();
				const closed: Boot = { version: o.version, hassUrl: o.hassUrl, hassPort: o.hassPort, settings: { language, hassUrl }, dashboards: [], imports: [], code: {}, keys: {}, languages: await languageBook(o.store, o.languagesDir).list(), locked: true };
				return (send(200, closed), true);
			}
			const imports = await readdir(o.shareDir).catch(() => [] as string[]);
			const who = await o.admin.who(req);
			const { users, ...settings } = await o.store.settings();
			const all = await o.store.dashboards();
			const mine = who && Object.hasOwn(users ?? {}, who.id) ? users![who.id] : undefined;
			// Fest zugeordnet: die anderen bekommt dieser Benutzer gar nicht erst. Gibt es das Dashboard nicht mehr, darf er wieder wählen.
			const fixed = who && !who.admin && !mine?.free ? all.filter((d) => d.id === mine?.dashboard) : [];
			const boot: Boot = {
				version: o.version,
				hassUrl: o.hassUrl,
				hassPort: o.hassPort,
				settings: who?.admin ? { ...settings, users } : settings,
				dashboards: fixed.length ? fixed : all,
				mine: mine?.dashboard,
				imports: imports.filter(importable).sort(),
				code: { js: mark(await o.store.code('custom.js')), css: mark(await o.store.code('custom.css')) },
				keys: await keySources(o.store, o.shareDir, o.privateDir),
				pin: await pinBook(o.store).has(),
				languages: await languageBook(o.store, o.languagesDir).list()
			};
			return (send(200, boot), true);
		}
		if (what === 'me') return (send(200, { admin: await o.admin.allowed(req) }), true);
		if (what === 'icons' && id) {
			const names = (url.searchParams.get('icons') ?? '').split(',').filter(Boolean).slice(0, 200);
			const set = await icons(o, id.replace(/\.json$/, ''), names);
			return (send(200, set, 'public, max-age=604800'), true);
		}
		if (what === 'find-icon' && id) return (send(200, await findIcons(o, decodeURIComponent(id)), 'public, max-age=604800'), true);
		if (what === 'ha-app') {
			const app = await haApp(o.hassInternal);
			if (!app) throw new HttpError(502, 'Home Assistant ist nicht erreichbar');
			return (send(200, { app }), true);
		}
		if (what === 'code' && id) {
			if (method === 'PUT') {
				const { text } = await body<{ text: string }>(req);
				await o.store.saveCode(id, String(text ?? ''));
				return (send(200, {}), true);
			}
			const text = await o.store.code(id);
			// `<script>` kann keine Anmeldung mitschicken. Die Kennung des Stands kennt nur, wer angemeldet war.
			if (!text || url.searchParams.get('v') !== mark(text)) await needLogin();
			res.writeHead(200, { 'Content-Type': id.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
			res.end(text);
			return true;
		}
		if (what === 'artwork' || what === 'maptiler') await needLogin();
		if (what === 'artwork') return (send(200, await artwork(o.store, await keys(o.store, o.shareDir, o.privateDir), url.searchParams.get('title') ?? '', url.searchParams.get('year') ?? '', url.searchParams.get('kind') ?? '')), true);
		if (what === 'maptiler') return (await mapTiler((await keys(o.store, o.shareDir, o.privateDir)).maptiler, url, res), true);
		if (what === 'secrets' && method === 'PUT') {
			const sent = await body<Record<string, unknown>>(req);
			const change: Keys = {};
			for (const name of KEY_NAMES) if (name in sent) change[name] = String(sent[name] ?? '').trim();
			if (Object.values(change).some((key) => key && !/^[\w.-]{16,400}$/.test(key))) throw new HttpError(400, 'Das sieht nicht nach einem Schlüssel aus');
			await o.store.saveSecrets(change);
			await forgetArtwork(o.store);
			return (send(200, await keySources(o.store, o.shareDir, o.privateDir)), true);
		}
		if (what === 'media' || what === 'images') {
			const f = what === 'media' ? folders(o) : cardImages(o);
			if (!id) {
				await needLogin();
				return (send(200, await listMedia(f)), true);
			}
			const name = decodeURIComponent(id);
			if (method === 'PUT') {
				const saved = await saveMedia(f, name, await raw(req, 8_000_000), what === 'images');
				if (!saved) throw new HttpError(400, 'Das ist kein Bild');
				return (send(200, saved), true);
			}
			if (method === 'DELETE') return (await removeMedia(f, name), send(200, {}), true);
			const image = await readMedia(f, name);
			if (!image) throw new HttpError(404, 'Bild nicht gefunden');
			res.writeHead(200, { 'Content-Type': image.type, 'Content-Length': image.data.length, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
			res.end(image.data);
			return true;
		}
		if (what === 'settings' && method === 'PUT')
			return (send(200, await o.store.saveSettings(await body(req))), true);
		if (what === 'scenes' || what === 'flows') {
			if (method === 'GET') await needAdmin();
			return (send(200, await routines(o, req, what, id)), true);
		}
		if (what === 'timers' && method !== 'GET') return (send(200, await timers(o, req, id)), true);
		if (what === 'shutters' && method !== 'GET') return (send(200, await shutters(o, req, id)), true);
		if (what === 'weeks' && method !== 'GET') return (send(200, await weeks(o, req, id)), true);
		if (what === 'charge' && method === 'PUT') {
			const { plan, on } = await body<{ plan?: unknown; on?: unknown }>(req);
			return (send(200, await o.charger.save(plan, on !== false)), true);
		}
		if (what === 'charge' && method === 'DELETE' && id) return (send(200, await o.charger.remove(id)), true);
		if (what === 'import' && id) {
			await needAdmin();
			const name = decodeURIComponent(id);
			if (!importable(name)) throw new HttpError(400, 'Ungültiger Dateiname');
			const text = await readFile(join(o.shareDir, name), 'utf8').catch(() => {
				throw new HttpError(404, 'Datei nicht gefunden');
			});
			return (send(200, { text }), true);
		}
		if (what === 'dashboard' && id) {
			if (sub === 'versions') {
				await needLogin();
				await needAdmin();
			}
			if (sub === 'versions')
				return (
					send(200, time ? await o.store.version(id, time) : await o.store.versions(id)), true
				);
			if (sub === 'rev') {
				await needLogin();
				return (send(200, { rev: (await o.store.dashboards()).find((d) => d.id === id)?.rev ?? 0 }), true);
			}
			if (method === 'PUT') return (send(200, await o.store.saveDashboard(id, await body(req))), true);
			if (method === 'DELETE') return (await o.store.deleteDashboard(id), send(200, {}), true);
		}
		throw new HttpError(404, 'Nicht gefunden');
	} catch (error) {
		// `%` ohne Zahl dahinter in der Adresse
		const status = error instanceof HttpError ? error.status : error instanceof URIError ? 400 : 500;
		if (status === 500) console.error('HorizonView:', error);
		send(status, { error: status === 500 ? 'Interner Fehler' : (error as Error).message });
		return true;
	}
}
