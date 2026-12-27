import { server } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { addressOf } from '$lib/images';

/** Bild im Add-on ablegen. In der Vorschau mit erfundenen Geräten steckt es in der Karte selbst. */
export async function keep(name: string, image: Blob): Promise<string> {
	if (!ha.demo) return addressOf((await server.saveImage(name, image)).name);
	return new Promise((done, fail) => {
		const reader = new FileReader();
		reader.onload = () => done(String(reader.result));
		reader.onerror = () => fail(reader.error);
		reader.readAsDataURL(image);
	});
}
