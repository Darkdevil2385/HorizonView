/**
 * Verbindung zwischen Wandgerät und HorizonView. Dieselbe Datei steckt in der App und im Server.
 *
 * Beide tauschen öffentliche Schlüssel aus und errechnen daraus denselben geheimen. Der Code am Bildschirm entsteht aus
 * genau diesem Austausch: Hängt jemand dazwischen, passt er nicht. Das Gerät legt sich vorher mit `commitOf` fest,
 * sonst ließe sich ein passender Code suchen. Der geheime Schlüssel geht nie über das Netz.
 */
import { createHash, createHmac, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, timingSafeEqual } from 'node:crypto';

const sha = (text) => createHash('sha256').update(text).digest();
export const isKioskId = (id) => typeof id === 'string' && /^[a-z0-9]{12}$/.test(id);
export const commitOf = (pub) => sha(pub).toString('base64url');

export function newPair() {
	const { publicKey, privateKey } = generateKeyPairSync('x25519');
	return { privateKey, pub: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') };
}
/** Gemeinsamer Schlüssel und der sechsstellige Code dazu */
export function agree(privateKey, theirs, id, devicePub, serverPub) {
	const publicKey = createPublicKey({ key: Buffer.from(theirs, 'base64url'), type: 'spki', format: 'der' });
	if (publicKey.asymmetricKeyType !== 'x25519') throw new Error('Falscher Schlüssel');
	const shared = diffieHellman({ privateKey, publicKey });
	const salt = sha(`${id}.${devicePub}.${serverPub}`);
	const derive = (what, size) => Buffer.from(hkdfSync('sha256', shared, salt, `horizonview-kiosk ${what}`, size));
	return { key: derive('key', 32).toString('base64url'), code: String(derive('code', 6).readUIntBE(0, 6) % 1_000_000).padStart(6, '0') };
}
/** Siegel unter einer Nachricht. `way`: `ask` vom Gerät, `answer` vom Server, damit niemand eine zurückspielt */
export const seal = (key, way, id, count, body) => createHmac('sha256', Buffer.from(key, 'base64url')).update(`${way}.${id}.${count}.`).update(body).digest('base64url');
export function sealed(key, way, id, count, body, given) {
	const [want, got] = [Buffer.from(seal(key, way, id, count, body)), Buffer.from(String(given ?? ''))];
	return want.length === got.length && timingSafeEqual(want, got);
}
