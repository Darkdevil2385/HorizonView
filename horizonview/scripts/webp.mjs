/** Setzt einzelne WebP-Bilder zu einem bewegten zusammen. GitHub spielt es von selbst ab. */
const chunk = (name, data) => {
	const head = Buffer.alloc(8);
	head.write(name, 0, 'latin1');
	head.writeUInt32LE(data.length, 4);
	return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
};
/** Die Bilddaten eines einzelnen WebP, ohne Farbprofil und Angaben zum Bild */
function pixels(file) {
	if (file.toString('latin1', 0, 4) !== 'RIFF' || file.toString('latin1', 8, 12) !== 'WEBP') throw new Error('Kein WebP');
	const found = [];
	for (let at = 12; at + 8 <= file.length; ) {
		const [name, size] = [file.toString('latin1', at, at + 4), file.readUInt32LE(at + 4)];
		if (name === 'ALPH' || name === 'VP8 ' || name === 'VP8L') found.push(chunk(name, file.subarray(at + 8, at + 8 + size)));
		at += 8 + size + (size % 2);
	}
	if (!found.length) throw new Error('WebP ohne Bild');
	return Buffer.concat(found);
}
/** `ms`: Dauer je Bild. Gleiche Bilder hintereinander werden zu einem längeren. */
export function animate(files, [width, height], ms) {
	const frames = [];
	for (const file of files) {
		const last = frames.at(-1);
		if (last?.file.equals(file)) last.ms += ms;
		else frames.push({ file, ms });
	}
	const head = Buffer.alloc(10);
	const whole = frames.map(({ file, ms }) => {
		const info = Buffer.alloc(16);
		info.writeUIntLE(width - 1, 6, 3);
		info.writeUIntLE(height - 1, 9, 3);
		info.writeUIntLE(Math.round(ms), 12, 3);
		// Jedes Bild ersetzt das vorige ganz
		info[15] = 2;
		return chunk('ANMF', Buffer.concat([info, pixels(file)]));
	});
	head[0] = 2;
	head.writeUIntLE(width - 1, 4, 3);
	head.writeUIntLE(height - 1, 7, 3);
	const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), chunk('VP8X', head), chunk('ANIM', Buffer.alloc(6)), ...whole]);
	return chunk('RIFF', body);
}
