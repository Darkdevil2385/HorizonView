import { imageUrl, media, shuffle } from '$cards/media/idle';
import { ha } from './ha/ha.svelte';
import type { Panel } from './types';

/** Bilder für den Bildschirmschoner: hochgeladene, die des Mediaplayers oder ein Ordner aus Home Assistant */
interface Entry {
	title: string;
	media_class?: string;
	media_content_type?: string;
	media_content_id: string;
	can_expand?: boolean;
	children?: Entry[];
}
type Send = <T>(message: Record<string, unknown>) => Promise<T>;
const isImage = (e: Entry) => e.media_class === 'image' || Boolean(e.media_content_type?.startsWith('image/'));

export async function browse(id = '', send: Send = (m) => ha.send(m)): Promise<{ folders: Entry[]; images: string[] }> {
	const all = (await send<Entry>({ type: 'media_source/browse_media', ...(id ? { media_content_id: id } : {}) })).children ?? [];
	return { folders: all.filter((e) => e.can_expand && !isImage(e)), images: all.filter(isImage).map((e) => e.media_content_id) };
}
/** Alle Bilder eines Ordners mit Unterordnern. Begrenzt, damit ein ganzes NAS nicht alles aufhält. */
export async function folderImages(id: string, send?: Send, maxFolders = 60, maxImages = 3000): Promise<string[]> {
	const found: string[] = [];
	const queue = [id];
	for (let i = 0; i < queue.length && i < maxFolders && found.length < maxImages; i++) {
		// Ein gesperrter Unterordner soll die übrigen nicht verhindern
		const { folders, images } = await browse(queue[i], send).catch((e) => {
			if (!i) throw e;
			return { folders: [], images: [] as string[] };
		});
		found.push(...images);
		queue.push(...folders.map((f) => f.media_content_id));
	}
	return found.slice(0, maxImages);
}

export async function photosOf(p: Panel): Promise<string[]> {
	if (p.photos === 'own') return shuffle([...(p.images ?? [])]);
	if (p.photos === 'media') return shuffle((await media()).map((f) => imageUrl(f.name)));
	if (p.photos === 'folder' && p.folder) return shuffle(await folderImages(p.folder));
	return [];
}
/** Adressen aus Home Assistant gelten nur eine Zeit lang, daher erst beim Zeigen holen */
export async function photoUrl(image: string): Promise<string | undefined> {
	if (!image.startsWith('media-source://')) return ha.url(image);
	return ha.url((await ha.send<{ url: string }>({ type: 'media_source/resolve_media', media_content_id: image })).url);
}
