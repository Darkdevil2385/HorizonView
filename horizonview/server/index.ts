import { lightButtons, migrate, renameApps } from '../src/lib/migrate.ts';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { AdminCheck } from './admin.ts';
import { api, core } from './api.ts';
import { Charger } from './charge.ts';
import { OutsideWeather } from './outside.ts';
import { SharedState } from './shared.ts';
import { Store } from './store.ts';

const root = import.meta.dirname;
const web = join(root, 'web');
const env = process.env;
const port = Number(env.PORT || 8099);
const version: string = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8')).version;

const store = new Store(env.DATA_DIR || join(process.cwd(), 'data'));
const supervisor = { url: 'http://supervisor/core', token: env.SUPERVISOR_TOKEN };
const options = {
	store,
	shared: new SharedState(store, env.SUPERVISOR_TOKEN ? (service, message) => core({ core: supervisor }, undefined, `services/${service.replace('.', '/')}`, 'POST', { title: 'HorizonView', message }) : undefined),
	outside: new OutsideWeather(),
	charger: new Charger(store, env.SUPERVISOR_TOKEN ? (path, method, data) => core({ core: supervisor }, undefined, path, method, data) : undefined),
	admin: new AdminCheck({ hassUrl: env.HASS_INTERNAL || env.HASS_URL, supervisorToken: env.SUPERVISOR_TOKEN }),
	version,
	hassUrl: env.HASS_URL || undefined,
	hassPort: env.HASS_PORT || undefined,
	core: env.SUPERVISOR_TOKEN
		? supervisor
		: { url: (env.HASS_INTERNAL || env.HASS_URL || '').replace(/\/$/, '') },
	hassInternal: env.HASS_INTERNAL || env.HASS_URL || '',
	shareDir: env.SHARE_DIR || '/share/horizon',
	mediaDir: join(root, 'media'),
	privateDir: root,
	kioskDir: root,
	languagesDir: join(root, 'languages'),
	mdiFile: join(root, 'mdi.json')
};

const TYPES: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json'
};

// Vor dem ersten Aufruf, damit kein Gerät einen alten Stand lädt. Ein Fehler hier darf den Start nicht verhindern.
for (const [name, change] of [['0.5.0', migrate], ['0.9.10', renameApps], ['0.9.11', lightButtons]] as const)
	await options.store.migrateOnce(name, change).catch((error) => console.error('HorizonView: Dashboards ließen sich nicht anpassen', error));

// PIN vergessen: In Home Assistant bei den Einstellungen des Add-ons lässt sie sich entfernen
try {
	if (JSON.parse(readFileSync(join(store.dir, 'options.json'), 'utf8')).reset_pin === true) {
		await store.savePin(undefined);
		console.log('HorizonView: PIN entfernt. Bitte den Schalter in den Einstellungen des Add-ons wieder ausschalten.');
	}
} catch {
	// Außerhalb von Home Assistant gibt es die Datei nicht
}

await options.shared.start().catch((error) => console.error('HorizonView: Timer und Zettel ließen sich nicht laden', error));

await options.charger.start().catch((error) => console.error('HorizonView: Ladepläne ließen sich nicht laden', error));

createServer(async (req, res) => {
	try {
		if (await api(options, req, res)) return;
		const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
		const file = normalize(join(web, path === '/' ? 'index.html' : path));
		const info = file.startsWith(web + sep) ? await stat(file).catch(() => undefined) : undefined;
		if (!info?.isFile()) return void res.writeHead(404).end();
		// Bewusst unkomprimiert: Firefox bekam über Ingress gepackte Dateien mit 0 Byte
		res.writeHead(200, {
			'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
			'Content-Length': info.size,
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
		});
		if (req.method === 'HEAD') return void res.end();
		createReadStream(file).on('error', () => res.destroy()).pipe(res);
	} catch {
		if (!res.headersSent) res.writeHead(400);
		res.end();
	}
}).listen(port, () => console.log(`HorizonView ${version} läuft auf Port ${port}`));
