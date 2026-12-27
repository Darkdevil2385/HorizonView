import type { ServerResponse } from 'node:http';
import { HttpError } from './store.ts';

const HOST = 'https://api.maptiler.com/';

/** Kartenstil und Kacheln von MapTiler. Der Schlüssel wird hier angehängt und aus Antworten entfernt. */
export async function mapTiler(key: string | undefined, url: URL, res: ServerResponse) {
	if (!key) throw new HttpError(404, 'Kein MapTiler-Schlüssel');
	const path = url.pathname.replace(/^\/hv\/maptiler\//, '');
	if (!/^(maps|tiles|fonts|data)\/[\w@%,. /-]+$/.test(path) || /\.\.|%2e|%2f|%5c/i.test(path)) throw new HttpError(400, 'Ungültiger Kartenpfad');
	const target = new URL(HOST + path);
	for (const [name, value] of url.searchParams) if (name !== 'key') target.searchParams.append(name, value);
	target.searchParams.set('key', key);
	const answer = await fetch(target, { signal: AbortSignal.timeout(15_000) }).catch(() => {
		throw new HttpError(502, 'MapTiler ist nicht erreichbar');
	});
	const type = answer.headers.get('content-type') ?? 'application/octet-stream';
	let data = Buffer.from(await answer.arrayBuffer());
	if (/json|text/.test(type)) data = Buffer.from(data.toString('utf8').replaceAll(`?key=${key}&`, '?').replaceAll(`?key=${key}`, '').replaceAll(`&key=${key}`, '').replaceAll(key, ''));
	res.writeHead(answer.status, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': answer.ok ? 'private, max-age=86400' : 'no-store', 'X-Content-Type-Options': 'nosniff' });
	res.end(data);
}
