/** Packt die Kiosk-App für das Add-on: eine Datei für Updates und für neue Geräte */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export function packKiosk(out) {
	const from = join(import.meta.dirname, '../../horizonview-kiosk');
	mkdirSync(out, { recursive: true });
	// Relative Wege: Das tar aus Git hielte „C:“ für einen anderen Rechner
	const file = relative(from, join(out, 'kiosk.tgz')).replaceAll('\\', '/');
	execFileSync('tar', ['--exclude=*.d.ts', '-czf', file, 'installieren.sh', 'pruefen.sh', 'package.json', 'src'], { cwd: from });
	const { version } = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'));
	writeFileSync(join(out, 'kiosk.json'), JSON.stringify({ version }) + '\n');
	return version;
}
if (process.argv[1] === import.meta.filename) console.log(`Kiosk-App ${packKiosk(join(import.meta.dirname, '../build'))} gepackt`);
