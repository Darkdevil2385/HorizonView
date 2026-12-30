/**
 * Baut den Ordner `addon-horizonview`: fertige App hinein, auf dem HA-Gerät ist kein npm nötig.
 * Gibt es den Ordner `private`, kommen dessen Schlüssel und Bilder mit hinein. So ein Paket ist nur für den eigenen Server.
 * Mit `--weitergabe` entsteht zusätzlich `horizonview-release` ohne sie, fertig zum Hochladen.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { build } from 'vite';
import { packKiosk } from './kiosk.mjs';
import { dropLists, licenses } from './licenses.mjs';
import { adopt } from './languages.mjs';
import { release } from './release.mjs';

const root = join(import.meta.dirname, '..');
const own = join(root, 'private');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

for (const need of ['build/server.mjs', 'build/web/index.html'])
	if (!existsSync(join(root, need))) throw new Error(`${need} fehlt, erst „npm run build“ ausführen`);

/** Eigene Katze: dafür ein zweiter Bau, im Paket für andere bleibt keine Spur davon */
const ownCat = existsSync(join(own, 'cat/index.ts'));
if (ownCat) await build({ root, mode: 'own', logLevel: 'error', build: { outDir: 'build/web-own' } });

/** `full`: mit eigenen Schlüsseln und Bildern */
function pack(addon, full) {
	const app = join(addon, 'app');
	rmSync(app, { recursive: true, force: true });
	mkdirSync(app, { recursive: true });
	cpSync(join(root, full && ownCat ? 'build/web-own' : 'build/web'), join(app, 'web'), { recursive: true });
	dropLists(join(app, 'web'));
	const { count, text } = licenses(root, join(root, 'build'));
	writeFileSync(join(app, 'web/licenses.txt'), `${readFileSync(join(root, 'public/licenses.txt'), 'utf8').trim()}\n\n${text}`);
	const pictures = join(own, 'media');
	cpSync(full && existsSync(pictures) ? pictures : join(root, 'media'), join(app, 'media'), { recursive: true });
	if (full && existsSync(join(own, 'keys.json'))) cpSync(join(own, 'keys.json'), join(app, 'keys.json'));
	cpSync(join(root, 'build/server.mjs'), join(app, 'server.mjs'));
	cpSync(join(root, 'node_modules/@iconify-json/mdi/icons.json'), join(app, 'mdi.json'));
	const more = join(root, 'languages');
	if (existsSync(more)) cpSync(more, join(app, 'languages'), { recursive: true, filter: (path) => path === more || path.endsWith('.json') });
	const kiosk = packKiosk(app);
	writeFileSync(join(app, 'version.json'), JSON.stringify({ version }) + '\n');

	const svg = readFileSync(join(root, 'public/logo.svg'), 'utf8');
	for (const [file, width] of [['icon.png', 256], ['logo.png', 320]])
		writeFileSync(join(addon, file), new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng());

	// Eine Version für alles, sonst bietet HA kein Update an
	const config = join(addon, 'config.yaml');
	const old = readFileSync(config, 'utf8');
	if (!/^version: .*$/m.test(old)) throw new Error('version fehlt in config.yaml');
	writeFileSync(config, old.replace(/^version: .*$/m, `version: ${version}`));
	if (!readFileSync(join(addon, 'CHANGELOG.md'), 'utf8').includes(`## ${version}`)) console.warn(`Hinweis: Im CHANGELOG fehlt ${version}`);
	return { kiosk, count, server: Math.round(statSync(join(app, 'server.mjs')).size / 1024) };
}

const addon = join(root, '../addon-horizonview');
const news = process.argv.includes('--weitergabe') ? adopt(root, join(root, '../horizonview-release')) : [];
if (news.length) console.log(`Übersetzungen aus dem Paket übernommen: ${news.join(', ')}`);
const done = pack(addon, true);
if (process.argv.includes('--weitergabe')) console.log(await release({ root, own, addon, version, pack }));
console.log(`addon-horizonview ${version} fertig${existsSync(own) ? ' (privat)' : ''}, Kiosk-App ${done.kiosk}, Server ${done.server} KB, ${done.count} Lizenzen`);
