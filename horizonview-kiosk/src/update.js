/** Neue Fassung einspielen. Das erledigt das mitgelieferte Installationsskript, auch einen neuen Browser-Kern. */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (cmd, args, timeout) => new Promise((done, fail) => execFile(cmd, args, { timeout }, (error, out, err) => (error ? fail(new Error((err || error.message).trim().split('\n').at(-1).slice(0, 200))) : done(out))));

export async function install(file) {
	const dir = await mkdtemp(join(tmpdir(), 'hvk-update-'));
	try {
		const box = join(dir, 'app.tgz');
		await writeFile(box, file);
		await run('tar', ['-xzf', box, '-C', dir], 30_000);
		const { name, version } = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
		if (name !== 'horizonview-kiosk') throw new Error('Das ist nicht die Kiosk-App');
		await run('bash', [join(dir, 'installieren.sh'), '--probe'], 10 * 60_000);
		return version;
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}
/** Läuft die neue Fassung eine Weile, braucht es die alte nicht mehr. Bis dahin holt `start.sh` sie nach drei Fehlstarts zurück. */
export async function approve(base = process.env.HVK_HOME) {
	if (!base || !existsSync(join(base, 'probe'))) return false;
	await rm(join(base, 'probe'), { force: true });
	await rm(join(base, 'app.old'), { recursive: true, force: true });
	return true;
}
