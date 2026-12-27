import { request as http, type IncomingMessage, type ServerResponse } from 'node:http';
import { request as https } from 'node:https';

/** Bausteine von HAs Oberfläche, die eingebettete HA-Karten am eigenen Port brauchen */
const PATHS = ['/frontend_latest/', '/static/', '/hacsfiles/', '/local/'];
/** Ressourcen eigener Integrationen, z. B. `/hv-ha/meine_integration/karte.js` */
const ANY = '/hv-ha';

/** HA-Adresse zu einer Anfrage oder `undefined`, wenn sie uns nichts angeht. Nie `/api` oder `/auth`: dort zählt HA falsche Anmeldungen. */
export function proxyPath(url: string): string | undefined {
	const { pathname, search } = new URL(url, 'http://x');
	const path = pathname.startsWith(`${ANY}/`) ? pathname.slice(ANY.length) : pathname;
	// Noch einmal auflösen: `/hv-ha//..` und Ähnliches fällt hier auf
	const clean = new URL(path.replace(/^\/+/, '/'), 'http://x').pathname;
	if (/%2f|%5c|%2e/i.test(clean) || /^\/(api|auth)(\/|$)/i.test(clean)) return undefined;
	return pathname.startsWith(`${ANY}/`) || PATHS.some((p) => clean.startsWith(p)) ? clean + search : undefined;
}

/** Nur lesen und ohne Anmeldung: weitergereicht wird, was HA ohnehin jedem im Netz gibt */
export function proxy(hassUrl: string, req: IncomingMessage, res: ServerResponse): boolean {
	const path = req.method === 'GET' || req.method === 'HEAD' ? proxyPath(req.url ?? '/') : undefined;
	if (!path || !hassUrl) return false;
	const target = new URL(path, hassUrl);
	const send = target.protocol === 'https:' ? https : http;
	const headers: Record<string, string> = { accept: '*/*' };
	const { range } = req.headers;
	if (range) headers.range = range;
	// Im Add-on-Netz ist das Zertifikat auf die Domain ausgestellt, nicht auf `homeassistant`
	const out = send(target, { method: req.method, headers, rejectUnauthorized: false, timeout: 20_000 }, (answer) => {
		const keep: Record<string, string | string[]> = { 'x-content-type-options': 'nosniff' };
		for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control', 'etag', 'last-modified']) {
			const value = answer.headers[name];
			if (value !== undefined) keep[name] = value;
		}
		res.writeHead(answer.statusCode ?? 502, keep);
		answer.pipe(res);
		answer.on('error', () => res.destroy());
	});
	out.on('timeout', () => out.destroy(new Error('Zeitüberschreitung')));
	out.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
	res.on('close', () => out.destroy());
	out.end();
	return true;
}

/** Adresse von HAs App-Modul, steht nur in der Startseite */
export function haApp(hassUrl: string): Promise<string | undefined> {
	return new Promise((resolve) => {
		if (!hassUrl) return resolve(undefined);
		const send = hassUrl.startsWith('https:') ? https : http;
		send(new URL('/', hassUrl), { rejectUnauthorized: false, timeout: 8000 }, (answer) => {
			let text = '';
			answer.setEncoding('utf8').on('data', (part) => (text += part)).on('end', () => resolve(/\/frontend_latest\/app\.[\w-]+\.js/.exec(text)?.[0]));
		})
			.on('error', () => resolve(undefined))
			.on('timeout', () => resolve(undefined))
			.end();
	});
}
