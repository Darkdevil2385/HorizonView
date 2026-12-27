import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join } from 'node:path';

/** Hintergrundbilder für den Mediaplayer: eigene (hochgeladen), mitgelieferte und die aus dem alten Horizon */
export interface Folders {
	own: string;
	built: string;
	share: string;
}
export interface MediaFile {
	name: string;
	/** hochgeladen, lässt sich hier löschen */
	own?: boolean;
}
const TYPES: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.avif': 'image/avif' };

export const isMediaName = (name: string) => name.length < 160 && !/[\\/\0]|\.\./.test(name) && !name.startsWith('.') && extname(name).toLowerCase() in TYPES;

export const folders = (o: { store: { dir: string }; mediaDir: string; shareDir: string }): Folders => ({ own: join(o.store.dir, 'media'), built: o.mediaDir, share: join(o.shareDir, 'media') });

/** Bilder für Karten, getrennt vom Bildwechsel des Mediaplayers */
export const cardImages = (o: { store: { dir: string } }): Folders => ({ own: join(o.store.dir, 'images'), built: '', share: '' });
const all = (f: Folders) => [f.own, f.built, f.share].filter(Boolean);

/** Gleicher Name zählt einmal, auch wenn das Bild als PNG und WebP da liegt. Eigene Bilder gewinnen. */
export async function listMedia(f: Folders): Promise<MediaFile[]> {
	const found = new Map<string, MediaFile>();
	for (const [dir, own] of [[f.own, true], [f.built, false], [f.share, false]] as const) {
		const names = (await (dir ? readdir(dir).catch(() => []) : [])).filter(isMediaName).sort((a, b) => Number(b.endsWith('.webp')) - Number(a.endsWith('.webp')));
		for (const name of names) {
			const key = name.slice(0, -extname(name).length).toLowerCase();
			if (!found.has(key)) found.set(key, own ? { name, own } : { name });
		}
	}
	return [...found.values()].sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)) || a.name.localeCompare(b.name, 'de', { numeric: true }));
}

export async function readMedia(f: Folders, name: string): Promise<{ data: Buffer; type: string } | undefined> {
	if (!isMediaName(name)) return;
	for (const dir of all(f)) {
		const data = await readFile(join(dir, name)).catch(() => undefined);
		if (data) return { data, type: TYPES[extname(name).toLowerCase()] };
	}
	// Dasselbe Bild kann im einen Paket als WebP und im anderen als PNG liegen
	const same = f.built && (await readdir(f.built).catch(() => [])).find((x) => isMediaName(x) && x.slice(0, -extname(x).length) === name.slice(0, -extname(name).length));
	const data = same && (await readFile(join(f.built, same)).catch(() => undefined));
	if (data) return { data, type: TYPES[extname(same).toLowerCase()] };
}

/** Erkennt das Bild am Inhalt, nicht am Namen */
function kindOf(data: Buffer): string | undefined {
	if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return '.webp';
	if (data[0] === 0xff && data[1] === 0xd8) return '.jpg';
	if (data.subarray(1, 4).toString('latin1') === 'PNG') return '.png';
}

/**
 * `secret`: hängt eine zufällige Kennung an. Bilder lassen sich ohne Anmeldung abrufen (`<img>` schickt keine mit),
 * so findet einen Grundriss nur, wer die Adresse kennt. Gleiche Dateinamen überschreiben sich dann auch nicht.
 */
export async function saveMedia(f: Folders, name: string, data: Buffer, secret = false): Promise<MediaFile | undefined> {
	const kind = kindOf(data);
	if (!kind) return;
	const base = name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]+/gu, '_').trim().slice(0, 80) || 'bild';
	const stem = secret ? `${base}-${randomBytes(6).toString('hex')}` : base;
	await mkdir(f.own, { recursive: true });
	await writeFile(join(f.own, stem + kind), data);
	return { name: stem + kind, own: true };
}

export async function removeMedia(f: Folders, name: string) {
	if (isMediaName(name)) await rm(join(f.own, name), { force: true });
}
