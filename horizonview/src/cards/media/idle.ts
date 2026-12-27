import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

export interface MediaFile {
	name: string;
	own?: boolean;
}
export const DEFAULT_IMAGE = 'background.webp';

let list: Promise<MediaFile[]> | undefined;
export const media = (fresh = false) => {
	if (fresh || !list) {
		list = ha.headers().then((headers) => fetch('hv/media', { cache: 'no-store', headers })).then((r) => (r.ok ? r.json() : []));
		list.catch(() => (list = undefined));
	}
	return list.catch(() => [] as MediaFile[]);
};

/** Dasselbe Bild kann als WebP oder PNG daliegen, der Server nimmt, was da ist */
export const sameImage = (a: string, b: string) => a === b || (!a.includes('/') && a.replace(/\.\w+$/, '') === b.replace(/\.\w+$/, ''));

/** Ein Name meint ein Bild aus dem Ordner, alles mit Schrägstrich eine Adresse */
export const imageUrl = (name: string) => (name.includes('/') ? ha.url(name)! : `hv/media/${encodeURIComponent(name)}`);
export type Idle = 'rotate' | 'single' | 'eye' | 'none';
export const idleMode = (c: Config): Idle => c.idle ?? (c.picture ? 'single' : 'rotate');

export function shuffle<T>(items: T[]): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}
