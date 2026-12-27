import { expect, it, vi } from 'vitest';
import { installState } from '../src/lib/install.svelte';
import { folderImages } from '../src/lib/photos';
import { neighbour, swipeOf } from '../src/lib/swipe';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
	g.window ??= g;
	g.parent ??= g;
});

it('Wischen: nur deutlich zur Seite und schnell', () => {
	expect([swipeOf(-120, 10, 200), swipeOf(120, -30, 200), swipeOf(-40, 0, 100), swipeOf(-100, 80, 200), swipeOf(-200, 0, 1500)]).toEqual([1, -1, 0, 0, 0]);
});
it('Nachbarseite ohne ausgeblendete, am Rand ist Schluss', () => {
	const views = [{ id: 'a' }, { id: 'x', hidden: true }, { id: 'b' }] as any;
	expect([neighbour(views, 'a', 1)?.id, neighbour(views, 'a', -1), neighbour(views, 'b', -1)?.id, neighbour(views, 'b', 1), neighbour(views, 'x', 1)]).toEqual(['b', undefined, 'a', undefined, undefined]);
});
it('sammelt Fotos mit Unterordnern und übersteht gesperrte', async () => {
	const img = (id: string) => ({ title: id, media_content_type: 'image/jpeg', media_content_id: id });
	const dir = (id: string) => ({ title: id, can_expand: true, media_class: 'directory', media_content_id: id });
	const tree: Record<string, object[]> = { f: [img('1'), dir('g'), dir('zu'), { title: 'film', media_content_type: 'video/mp4', media_content_id: 'v' }], g: [img('2'), img('3')] };
	const send = async (m: any) => {
		if (!tree[m.media_content_id]) throw new Error('gesperrt');
		return { children: tree[m.media_content_id] } as any;
	};
	expect(await folderImages('f', send)).toEqual(['1', '2', '3']);
	expect(await folderImages('f', send, 60, 2)).toEqual(['1', '2']);
	await expect(folderImages('zu', send)).rejects.toThrow();
});
it('sagt, ob sich die App installieren lässt', () => {
	const base = { ingress: false, standalone: false, prompt: false, secure: true, agent: 'Android', touches: 5 };
	expect([base, { ...base, ingress: true }, { ...base, standalone: true }, { ...base, prompt: true }, { ...base, secure: false }, { ...base, agent: 'Macintosh' }, { ...base, agent: 'Macintosh', touches: 0 }].map(installState))
		.toEqual(['manual', 'sidebar', 'installed', 'ready', 'insecure', 'apple', 'manual']);
});
