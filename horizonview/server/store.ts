import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { migrate } from '../src/lib/migrate.ts';
import type { Done } from '../src/lib/hints/find.ts';
import { readFamily, type Family } from '../src/lib/family/family.ts';
import { checkCharge, type Saved } from '../src/lib/charge/charge.ts';
import type { Shared } from '../src/lib/shared/shared.ts';
import { isCode, readLanguage, type LanguageFile } from '../src/lib/languages.ts';
import type { SeenScreen, Keys, Dashboard, Settings } from '../src/lib/types.ts';

const MAX_VERSIONS = 15;
export const validId = (id: string) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(id);

export class HttpError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

/** Dateien unter /data: settings.json, dashboards/<id>.json, versions/<id>/<zeit>.json */
/** Verbundenes Wandgerät mit seinem geheimen Schlüssel */
export interface SavedKiosk {
	id: string;
	name: string;
	key: string;
	version: string;
}
export class Store {
	dir: string;
	private queue: Promise<unknown> = Promise.resolve();

	constructor(dir: string) {
		this.dir = dir;
	}

	/** Schreibvorgänge nacheinander, sonst überholen sich zwei Geräte beim Speichern */
	private locked<T>(job: () => Promise<T>): Promise<T> {
		const run = this.queue.then(job, job);
		this.queue = run.catch(() => {});
		return run;
	}

	private file(id: string) {
		if (!validId(id)) throw new HttpError(400, 'Ungültiger Name');
		return join(this.dir, 'dashboards', `${id}.json`);
	}

	private async write(path: string, value: unknown) {
		await mkdir(join(path, '..'), { recursive: true });
		const tmp = `${path}.tmp`;
		await writeFile(tmp, JSON.stringify(value, null, '\t'), 'utf8');
		await rename(tmp, path);
	}

	private async read<T>(path: string): Promise<T | undefined> {
		try {
			return JSON.parse(await readFile(path, 'utf8')) as T;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
			throw error;
		}
	}

	async settings(): Promise<Settings> {
		return (await this.read<Settings>(join(this.dir, 'settings.json'))) ?? {};
	}

	saveSettings(patch: Settings) {
		return this.locked(async () => {
			const next = { ...(await this.settings()), ...patch };
			await this.write(join(this.dir, 'settings.json'), next);
			return next;
		});
	}

	/** Bildschirme der Geräte, die zuletzt gesehenen zuerst. Nach zwei Monaten ohne Meldung fällt einer weg. */
	async screens(): Promise<SeenScreen[]> {
		const list = (await this.read<SeenScreen[]>(join(this.dir, 'screens.json')).catch(() => undefined)) ?? [];
		return list.filter((s) => Date.now() - s.at < 60 * 86_400_000);
	}

	saveScreen(id: string, sent: Record<string, unknown>) {
		const [w, h] = [Math.round(Number(sent.w)), Math.round(Number(sent.h))];
		const fine = (n: number) => n >= 200 && n <= 10_000;
		if (!/^[a-z0-9]{12}$/.test(id) || !fine(w) || !fine(h)) throw new HttpError(400, 'Ungültige Größe');
		const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 60) : '');
		const next: SeenScreen = { id, user: text(sent.user), dashboard: text(sent.dashboard), w, h, at: Date.now() };
		return this.locked(async () => {
			const list = await this.screens();
			const old = list.find((s) => s.id === id);
			// Nicht bei jedem Neuladen schreiben, das schont die Speicherkarte
			if (old && old.w === w && old.h === h && old.user === next.user && old.dashboard === next.dashboard && next.at - old.at < 86_400_000) return;
			await this.write(join(this.dir, 'screens.json'), [next, ...list.filter((s) => s.id !== id)].slice(0, 30));
		});
	}

	/** Erledigte Hinweise. Nach 30 Tagen vergessen, dann ist der Anlass längst vorbei. */
	async done(): Promise<Done[]> {
		const list = (await this.read<Done[]>(join(this.dir, 'done.json')).catch(() => undefined)) ?? [];
		return list.filter((d) => Date.now() - d.at < 30 * 86_400_000);
	}
	saveDone(sent: Record<string, unknown>): Promise<Done[]> {
		const { id, stamp } = sent ?? {};
		if (typeof id !== 'string' || typeof stamp !== 'string' || !/^[a-z]+:[\w.:-]{1,200}$/.test(id) || stamp.length > 80) throw new HttpError(400, 'Ungültige Angabe');
		return this.locked(async () => {
			const rest = (await this.done()).filter((d) => d.id !== id);
			const next = (stamp ? [{ id, stamp, at: Date.now() }, ...rest] : rest).slice(0, 200);
			await this.write(join(this.dir, 'done.json'), next);
			return next;
		});
	}

	/** Gemeinsame Timer und Zettel. Eine kaputte Datei zählt als leer. */
	async shared(): Promise<Shared> {
		const s = await this.read<Shared>(join(this.dir, 'shared.json')).catch(() => undefined);
		return { timers: Array.isArray(s?.timers) ? s.timers : [], notes: Array.isArray(s?.notes) ? s.notes : [] };
	}
	saveShared(next: Shared) {
		return this.locked(() => this.write(join(this.dir, 'shared.json'), next));
	}

	/** Ladepläne samt Fortschritt. Was nicht mehr gültig ist, fällt weg. */
	async charges(): Promise<Saved[]> {
		const list = await this.read<Saved[]>(join(this.dir, 'charge.json')).catch(() => undefined);
		return (Array.isArray(list) ? list : []).flatMap((s) => {
			const checked = checkCharge(s?.plan);
			return 'plan' in checked ? [{ ...s, plan: checked.plan, on: s.on === true, got: Number(s.got) || 0, tries: Number(s.tries) || 0 }] : [];
		});
	}
	saveCharges(list: Saved[]) {
		return this.locked(() => this.write(join(this.dir, 'charge.json'), list));
	}

	/** Essensplan, Haken und Punkte der Familie */
	async family(): Promise<Family> {
		return readFamily(await this.read(join(this.dir, 'family.json')).catch(() => undefined));
	}
	saveFamily(next: Family) {
		return this.locked(() => this.write(join(this.dir, 'family.json'), next));
	}

	/** Im Haus übersetzte Texte, eine Datei je Sprache. Eine kaputte Datei zählt als keine. */
	async language(code: string): Promise<LanguageFile | undefined> {
		return readLanguage(await this.read(join(this.dir, 'languages', `${code}.json`)).catch(() => undefined));
	}
	async languages(): Promise<LanguageFile[]> {
		const names = await readdir(join(this.dir, 'languages')).catch(() => [] as string[]);
		const codes = names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5));
		return (await Promise.all(codes.filter(isCode).map((code) => this.language(code)))).filter((f): f is LanguageFile => Boolean(f));
	}
	saveLanguage(code: string, name: string, texts: Record<string, string>) {
		return this.locked(async () => {
			const old = await this.language(code);
			const next = Object.fromEntries(Object.entries({ ...old?.texts, ...texts }).filter(([, text]) => text.trim()));
			await this.write(join(this.dir, 'languages', `${code}.json`), { code, name: name || old?.name, texts: next });
		});
	}
	removeLanguage(code: string) {
		return this.locked(() => rm(join(this.dir, 'languages', `${code}.json`), { force: true }));
	}

	private codeFile(name: string) {
		if (name !== 'custom.js' && name !== 'custom.css') throw new HttpError(404, 'Nicht gefunden');
		return join(this.dir, name);
	}
	/** Eigener Code des Nutzers, leer wenn es keinen gibt */
	code(name: string): Promise<string> {
		return readFile(this.codeFile(name), 'utf8').catch(() => '');
	}
	saveCode(name: string, text: string) {
		return this.locked(async () => {
			const path = this.codeFile(name);
			await mkdir(this.dir, { recursive: true });
			await copyFile(path, `${path}.bak`).catch(() => {});
			if (text.trim()) await writeFile(path, text, 'utf8');
			else await rm(path, { force: true });
		});
	}
	/** Zugangsschlüssel. Sie verlassen den Server nie, der Browser erfährt nur, ob es einen gibt. */
	async secrets(): Promise<Keys> {
		return (await this.read<Keys>(join(this.dir, 'secrets.json'))) ?? {};
	}
	/** Leerer Text entfernt einen Schlüssel, nicht genannte bleiben */
	saveSecrets(change: Keys) {
		return this.locked(async () => {
			const next = Object.fromEntries(Object.entries({ ...(await this.secrets()), ...change }).filter(([, v]) => v));
			await this.write(join(this.dir, 'secrets.json'), next);
		});
	}

	/** Verbundene Wandgeräte. Die Schlüssel verlassen den Server nie. */
	async kiosks(): Promise<SavedKiosk[]> {
		const list = await this.read<SavedKiosk[]>(join(this.dir, 'kiosks.json')).catch(() => undefined);
		return Array.isArray(list) ? list.filter((k) => k?.id && k.key) : [];
	}
	private changeKiosks(fn: (list: SavedKiosk[]) => SavedKiosk[]) {
		return this.locked(async () => this.write(join(this.dir, 'kiosks.json'), fn(await this.kiosks())));
	}
	addKiosk(kiosk: SavedKiosk) {
		return this.changeKiosks((list) => {
			const old = list.find((k) => k.id === kiosk.id);
			if (!old && list.length >= 30) throw new HttpError(400, 'Zu viele Geräte');
			// Neu verbunden: Der Name, den ihm jemand gegeben hat, bleibt
			return old ? list.map((k) => (k === old ? { ...kiosk, name: old.name } : k)) : [...list, kiosk];
		});
	}
	changeKiosk(id: string, patch: Partial<Pick<SavedKiosk, 'name' | 'version'>>) {
		return this.changeKiosks((list) => list.map((k) => (k.id === id ? { ...k, ...patch } : k)));
	}
	removeKiosk(id: string) {
		return this.changeKiosks((list) => list.filter((k) => k.id !== id));
	}

	/** Prüfsumme der PIN, nie die PIN selbst */
	async pin(): Promise<{ salt: string; hash: string } | undefined> {
		const p = await this.read<{ salt: string; hash: string }>(join(this.dir, 'pin.json')).catch(() => undefined);
		return p?.salt && p.hash ? p : undefined;
	}
	savePin(pin: { salt: string; hash: string } | undefined) {
		return this.locked(() => (pin ? this.write(join(this.dir, 'pin.json'), pin) : rm(join(this.dir, 'pin.json'), { force: true })));
	}

	async dashboards(): Promise<Dashboard[]> {
		const names = await readdir(join(this.dir, 'dashboards')).catch(() => [] as string[]);
		const out: Dashboard[] = [];
		for (const name of names.filter((n) => n.endsWith('.json')).sort()) {
			try {
				const d = await this.read<Dashboard>(join(this.dir, 'dashboards', name));
				if (d?.id) out.push(d);
			} catch {
				// Eine kaputte Datei darf die anderen Dashboards nicht mitreißen
				console.error(`HorizonView: ${name} ist nicht lesbar und wird übersprungen`);
			}
		}
		return out;
	}

	saveDashboard(id: string, next: Dashboard) {
		return this.locked(async () => {
			const path = this.file(id);
			if (!next || next.id !== id || !Array.isArray(next.views))
				throw new HttpError(400, 'Unvollständiges Dashboard');
			const old = await this.read<Dashboard>(path);
			if (old && old.rev !== next.rev)
				throw new HttpError(409, 'Das Dashboard wurde inzwischen auf einem anderen Gerät geändert');
			if (old) await this.keepVersion(id, path);
			const saved = { ...next, rev: (old?.rev ?? 0) + 1 };
			await this.write(path, saved);
			return saved;
		});
	}

	/** Läuft einmal je Umbau. Was der Nutzer danach ändert, bleibt. Der alte Stand liegt unter den Versionen. */
	async migrateOnce(name: string, change: (d: Dashboard) => boolean = migrate) {
		const path = join(this.dir, 'migrations.json');
		const done = (await this.read<string[]>(path).catch(() => undefined)) ?? [];
		if (done.includes(name)) return;
		for (const d of await this.dashboards())
			await this.locked(async () => {
				if (!Array.isArray(d.views) || !change(d)) return;
				await this.keepVersion(d.id, this.file(d.id));
				await this.write(this.file(d.id), { ...d, rev: (d.rev ?? 0) + 1 });
			});
		await this.locked(() => this.write(path, [...done, name]));
	}

	deleteDashboard(id: string) {
		return this.locked(async () => {
			await this.keepVersion(id, this.file(id));
			await rm(this.file(id), { force: true });
		});
	}

	private versionsDir(id: string) {
		if (!validId(id)) throw new HttpError(400, 'Ungültiger Name');
		return join(this.dir, 'versions', id);
	}

	private async keepVersion(id: string, path: string) {
		const dir = this.versionsDir(id);
		await mkdir(dir, { recursive: true });
		await copyFile(path, join(dir, `${Date.now()}.json`)).catch(() => {});
		for (const old of (await this.versions(id)).slice(MAX_VERSIONS))
			await rm(join(dir, `${old}.json`), { force: true });
	}

	/** Zeitstempel, neueste zuerst */
	async versions(id: string): Promise<number[]> {
		const names = await readdir(this.versionsDir(id)).catch(() => [] as string[]);
		return names
			.map((n) => Number(n.replace('.json', '')))
			.filter(Boolean)
			.sort((a, b) => b - a);
	}

	async version(id: string, time: string) {
		if (!/^\d{10,16}$/.test(time)) throw new HttpError(400, 'Ungültige Version');
		const found = await this.read<Dashboard>(join(this.versionsDir(id), `${time}.json`));
		if (!found) throw new HttpError(404, 'Version nicht gefunden');
		return found;
	}
}
