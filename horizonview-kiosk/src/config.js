import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanScreen } from './rules.js';

const START = { url: '', keyboard: 'touch', certs: {}, screen: cleanScreen(), link: undefined };

/** Einstellungen dieses Geräts. Kaputte Dateien dürfen den Start nie verhindern. */
export class Config {
	constructor(folder) {
		this.folder = folder;
		this.file = join(folder, 'config.json');
		this.data = { ...START };
		try {
			const read = JSON.parse(readFileSync(this.file, 'utf8'));
			if (typeof read?.url === 'string') this.data.url = read.url;
			if (['touch', 'always', 'off'].includes(read?.keyboard)) this.data.keyboard = read.keyboard;
			this.data.screen = cleanScreen(read?.screen);
			if (typeof read?.link?.id === 'string' && typeof read.link.key === 'string') this.data.link = { id: read.link.id, key: read.link.key };
			if (read?.certs && typeof read.certs === 'object') this.data.certs = read.certs;
		} catch {
			// Erster Start oder beschädigt: Einrichtung zeigen
		}
	}
	set(part) {
		this.data = { ...this.data, ...part };
		mkdirSync(this.folder, { recursive: true });
		// Erst daneben schreiben: Ein Stromausfall hinterlässt so nie eine halbe Datei
		writeFileSync(`${this.file}.new`, JSON.stringify(this.data, null, '\t'), { mode: 0o600 });
		renameSync(`${this.file}.new`, this.file);
		if (process.platform !== 'win32') chmodSync(this.file, 0o600);
	}
}
