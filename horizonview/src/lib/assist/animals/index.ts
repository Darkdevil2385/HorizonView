/** Die anderen Tiere: Bild und Maße. Geladen wird nur, was gewählt ist. */
import type { Body } from '../body';
import dog from './dog.webp?url';
import owl from './owl.webp?url';
import stag from './stag.webp?url';
import tiger from './tiger.webp?url';

export type Animal = 'owl' | 'stag' | 'dog' | 'tiger';
export const ANIMALS: Record<Animal, { src: string; body: Body }> = {
	owl: { src: owl, body: { px: 374, x: 632, ground: 1212, tall: 3.15, left: 1.05, right: 1.05, head: 2, tint: 0.06, eyes: { at: [[548, 277], [716, 277]], wide: 37, high: 34, lid: [0.5, 0.39, 0.3] } } },
	stag: { src: stag, body: { px: 372, x: 478, ground: 1208, tall: 3.17, left: 0.95, right: 1.85, head: 1.45, tint: 0.06, eyes: { at: [[391, 513], [559, 513]], wide: 16, high: 14 } } },
	dog: { src: dog, body: { px: 385, x: 540, ground: 1224, tall: 3.15, left: 0.85, right: 1.6, head: 2.2, tint: 0.06, eyes: { at: [[453, 163], [588, 147]], wide: 19, high: 16 }, tail: { from: 0.83, top: 0.72, long: 0.72, wag: 0.6 } } },
	tiger: { src: tiger, body: { px: 376, x: 517, ground: 1218, tall: 3.15, left: 0.95, right: 1.72, head: 2.1, tint: 0.06, eyes: { at: [[453, 210], [586, 209]], wide: 21, high: 17, lid: [0.66, 0.37, 0.17] }, tail: { from: 0.91, top: 0.8, long: 0.78 } } }
};
