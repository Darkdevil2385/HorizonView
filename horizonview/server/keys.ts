import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { KEY_NAMES, type KeyName, type Keys } from '../src/lib/types.ts';
import type { Store } from './store.ts';

/**
 * Mitgelieferte Schlüssel stehen nie im Code, sondern in `keys.json` neben dem Server, und die gibt es nur im privaten Paket.
 * Sie bleiben im Server und kommen nie in den Browser.
 */
async function builtIn(dir?: string): Promise<Keys> {
	const found = dir ? await readFile(join(dir, 'keys.json'), 'utf8').then(JSON.parse).catch(() => ({})) : {};
	return Object.fromEntries(KEY_NAMES.flatMap((k) => (typeof found?.[k] === 'string' && found[k] ? [[k, found[k]]] : [])));
}

/** Schlüssel aus der alten `configuration.yaml`, falls sie neben den Dashboards in der Freigabe liegt. Alles andere darin bleibt ungelesen. */
async function fromOld(shareDir: string): Promise<Keys> {
	try {
		const { addons } = (yaml.load(await readFile(join(shareDir, 'configuration.yaml'), 'utf8')) ?? {}) as { addons?: Record<string, any> };
		const old: Record<KeyName, unknown> = {
			tmdb: addons?.tmdb?.apikey,
			fanart: addons?.tmdb?.fanart_apikey,
			igdbId: addons?.tmdb?.igdb_client_id,
			igdbSecret: addons?.tmdb?.igdb_client_secret,
			maptiler: addons?.maptiler?.apikey
		};
		return Object.fromEntries(Object.entries(old).map(([k, v]) => [k, String(v ?? '').trim()]).filter(([, v]) => v));
	} catch {
		return {};
	}
}

/** Eigener Schlüssel vor altem Horizon vor eingebautem */
export async function keys(store: Store, shareDir: string, privateDir?: string): Promise<Keys> {
	return { ...(await builtIn(privateDir)), ...(await fromOld(shareDir)), ...(await store.secrets()) };
}
/** Woher ein Schlüssel kommt. Mehr erfährt der Browser nicht. */
export async function keySources(store: Store, shareDir: string, privateDir?: string) {
	const [own, old, given] = await Promise.all([store.secrets(), fromOld(shareDir), builtIn(privateDir)]);
	return Object.fromEntries(KEY_NAMES.map((k) => [k, own[k] ? 'own' : old[k] ? 'old' : given[k] ? 'built-in' : undefined]));
}
