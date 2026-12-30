import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { onceKeys } from './scripts/once.ts';
import { AdminCheck } from './server/admin.ts';
import { api } from './server/api.ts';
import en from './src/lib/en.ts';
import { OutsideWeather } from './server/outside.ts';
import { Charger } from './server/charge.ts';
import { SharedState } from './server/shared.ts';
import { Store } from './server/store.ts';

const root = import.meta.dirname;
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** Im Entwicklungsmodus beantwortet Vite die Server-Anfragen selbst */
function devApi(hassUrl: string): Plugin {
	return {
		name: 'hv-api',
		configureServer(server) {
			const store = new Store(process.env.DATA_DIR || join(root, 'data'));
			const options = {
				store,
				shared: new SharedState(store),
				outside: new OutsideWeather(), charger: new Charger(store),
				admin: new AdminCheck({ hassUrl }),
				version,
				hassUrl,
				core: { url: hassUrl.replace(/\/$/, '') },
				hassInternal: hassUrl,
				shareDir: join(root, '../horizon/data'),
				mediaDir: join(root, existsSync(join(root, 'private/media')) ? 'private/media' : 'media'),
				privateDir: join(root, 'private'),
				kioskDir: join(root, 'build'),
				languagesDir: join(root, 'languages'),
				mdiFile: join(root, 'node_modules/@iconify-json/mdi/icons.json')
			};
			server.middlewares.use(async (req, res, next) => {
				if (!(await api(options, req, res))) next();
			});
		}
	};
}

/** Stil direkt in die Seite: Firefox bekam einzelne CSS-Dateien über Ingress leer ausgeliefert */
function inlineCss(): Plugin {
	return {
		name: 'hv-inline-css',
		enforce: 'post',
		apply: 'build',
		generateBundle(_, bundle) {
			const html = bundle['index.html'];
			if (html?.type !== 'asset') return;
			let text = String(html.source);
			for (const [name, file] of Object.entries(bundle)) {
				if (file.type !== 'asset' || !name.endsWith('.css')) continue;
				const css = String(file.source).replace(/url\((['"]?)\.?\/?(?!data:)([^)'"/]+\.woff2)\1\)/g, 'url(./assets/$2)');
				text = text.replace(new RegExp(`<link[^>]+${name.replace(/[.\\/]/g, '\\$&')}[^>]*>`), () => `<style>${css}</style>`);
				delete bundle[name];
			}
			html.source = text;
		}
	};
}

/** Doppelte Einträge in Listen: siehe `scripts/once.ts` */
function onceEach(): Plugin {
	return {
		name: 'hv-once',
		enforce: 'pre',
		transform: (code, id) => (/[\\/]src[\\/].*\.svelte$/.test(id) ? { code: onceKeys(code), map: null } : undefined)
	};
}

/** Wo ein Text vorkommt, eine Ziffer je Eintrag in `en.ts`: 0 auf den Seiten, 1 in Karten, 2 beim Bearbeiten, 3 sonst. Beim Übersetzen kommt zuerst, was jeder sieht. */
function textAreas(): Plugin {
	const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(svelte|ts)$/.test(f.name) ? [join(dir, f.name)] : []));
	const areaOf = (file: string) => {
		const at = relative(join(root, 'src'), file).replaceAll('\\', '/');
		if (/^editor\/|^shell\/(Settings|Setup|CodeEditor|Import|Dashboards|Translate|Automation|FirstStart|EditBar)|\/index\.ts$|[fF]ields\.ts$|^cards\/floorplan\/(Studio|Palette|Devices|furniture)|^lib\/(frame|design|when)/.test(at)) return 2;
		return at.startsWith('cards/') ? 1 : 0;
	};
	return {
		name: 'hv-areas',
		resolveId: (id) => (id === 'virtual:areas' ? '\0areas' : undefined),
		load(id) {
			if (id !== '\0areas') return;
			const text = ['', '', ''];
			for (const file of files(join(root, 'src'))) if (!/[\\/](en|demoEn|languages)\.ts$/.test(file)) text[areaOf(file)] += `\n${readFileSync(file, 'utf8')}`;
			const found = text.map((s) => new Set([...s.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"))));
			const where = Object.keys(en).map((key) => {
				const at = found.findIndex((set) => set.has(key));
				return at >= 0 ? at : (text.findIndex((s) => s.includes(key)) + 4) % 4;
			});
			return `export default '${where.join('')}'`;
		}
	};
}

/** Die eigene Katze nur beim Entwickeln und mit `--mode own`, nie im Paket für andere */
const catOf = (mode: string) => {
	const own = join(root, 'private/cat/index.ts');
	return ['development', 'own'].includes(mode) && existsSync(own) ? own : join(root, 'src/lib/assist/cat/index.ts');
};

export default defineConfig(({ mode }) => ({
	base: './',
	plugins: [onceEach(), svelte(), textAreas(), devApi(loadEnv(mode, root, '').HASS_URL ?? ''), inlineCss()],
	resolve: { alias: { $lib: join(root, 'src/lib'), $cards: join(root, 'src/cards'), $cat: catOf(mode) } },
	build: { outDir: 'build/web', emptyOutDir: true, cssCodeSplit: false, modulePreload: false, target: 'es2022', license: { fileName: 'packages.json' } },
	server: { port: 5180, strictPort: true, fs: { allow: [root] } },
	test: { include: ['tests/**/*.test.ts'] }
}));
