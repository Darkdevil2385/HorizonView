import { describe, expect, it } from 'vitest';
// @ts-expect-error reines JavaScript ohne Typen
import { animate } from '../scripts/webp.mjs';

const still = (data: number[]) => {
	const body = Buffer.concat([Buffer.from('WEBPVP8 '), Buffer.from([data.length, 0, 0, 0]), Buffer.from(data), Buffer.alloc(data.length % 2)]);
	const head = Buffer.from('RIFF\0\0\0\0');
	head.writeUInt32LE(body.length, 4);
	return Buffer.concat([head, body]);
};
describe('Bewegte Bilder für den Leitfaden', () => {
	it('setzt Einzelbilder zusammen und fasst gleiche zusammen', () => {
		const film: Buffer = animate([still([1, 2, 3]), still([1, 2, 3]), still([4, 5])], [360, 170], 80);
		expect(film.readUInt32LE(4)).toBe(film.length - 8);
		expect(film.toString('latin1', 8, 16)).toBe('WEBPVP8X');
		expect([film.readUIntLE(24, 3) + 1, film.readUIntLE(27, 3) + 1]).toEqual([360, 170]);
		const at = [...film.toString('latin1').matchAll(/ANMF/g)].map((m) => m.index);
		expect(at.map((i) => film.readUIntLE(i + 8 + 12, 3))).toEqual([160, 80]);
	});
	it('nimmt nur WebP', () => expect(() => animate([Buffer.from('nichts dergleichen')], [1, 1], 80)).toThrow('Kein WebP'));
});
