import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';

/** Hochgeladene Bilder für Karten und Hintergründe. In der Karte steht nur die Adresse `hv/images/…`. */
export const FOLDER = 'hv/images/';
export const addressOf = (name: string) => FOLDER + encodeURIComponent(name);
/** `auto-3f9a2c1b77d0.webp` → `auto` */
export const titleOf = (name: string) => name.replace(/(-[0-9a-f]{12})?\.[^.]*$/, '');

export async function uploaded(): Promise<string[]> {
	const r = await fetch('hv/images', { cache: 'no-store', headers: await ha.headers() });
	return r.ok ? ((await r.json()) as { name: string }[]).map((f) => f.name) : [];
}

/** Handyfotos sind riesig, 1920 Punkte Breite reichen. Durchsichtige Stellen bleiben. */
export async function shrink(file: File): Promise<Blob> {
	const src = URL.createObjectURL(file);
	try {
		const image = new Image();
		image.src = src;
		await image.decode();
		if (!image.naturalWidth) throw new Error();
		// Vektorbilder haben oft nur 24 Punkte und wären sonst unscharf
		const wanted = file.type === 'image/svg+xml' ? 512 / image.naturalWidth : 1;
		const scale = Math.min(wanted, 1920 / image.naturalWidth, 4096 / image.naturalHeight);
		const canvas = document.createElement('canvas');
		[canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight].map((n) => Math.max(1, Math.round(n * scale)));
		canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
		const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
		let blob = await as('image/webp');
		// Ältere Safari können kein WebP schreiben und liefern ein großes PNG
		if (blob?.type !== 'image/webp' && file.type === 'image/jpeg') blob = await as('image/jpeg');
		if (!blob) throw new Error();
		return blob;
	} catch {
		throw new Error(t('Bild nicht lesbar'));
	} finally {
		URL.revokeObjectURL(src);
	}
}
