import { dump, load } from 'js-yaml';
import { t } from '$lib/i18n';
import { dashboard } from '$lib/layout/tree';
import { lightButtons, migrate, renameApps } from '$lib/migrate';
import type { Dashboard } from '$lib/types';
import type { ImportResult } from './legacy';

/** Ein Dashboard zum Ansehen und Weitergeben. Die Nummer des Standes gehört nicht dazu. */
export function toYaml(d: Dashboard): string {
	const { rev: _rev, ...rest } = d;
	// Über JSON, denn leere Angaben kennt YAML nicht
	return dump(JSON.parse(JSON.stringify(rest)), { lineWidth: -1, noRefs: true });
}
/** Eigene Dashboards haben Zeilen, die aus dem alten Horizon Abschnitte */
export function isOwn(text: string): boolean {
	try {
		return Array.isArray((load(text) as Partial<Dashboard> | undefined)?.views?.[0]?.rows);
	} catch {
		return false;
	}
}
/** Text zu Dashboard, geprüft und auf den heutigen Stand gebracht */
export function readOwn(text: string): Dashboard {
	let raw: Partial<Dashboard>;
	try {
		raw = JSON.parse(text);
	} catch {
		try {
			raw = load(text) as Partial<Dashboard>;
		} catch (e) {
			const line = (e as { mark?: { line?: number } }).mark?.line;
			throw new Error(line === undefined ? t('Das ist kein gültiges YAML.') : t('In Zeile {n} stimmt etwas nicht.', { n: line + 1 }));
		}
	}
	const whole = (raw?.views ?? []) as Dashboard['views'];
	const ok = Array.isArray(whole) && whole.length > 0 && whole.every((v) => v?.id && Array.isArray(v.rows) && v.rows.every((r) => Array.isArray(r?.columns) && r.columns.every((c) => Array.isArray(c?.cards) && c.cards.every((x) => x?.id && x.type && x.config))));
	if (!ok) throw new Error(t('Die Datei ist kein gesichertes Dashboard.'));
	const empty = dashboard('x', String(raw.name || 'Dashboard').slice(0, 60), whole);
	const d: Dashboard = { ...empty, ...raw, name: empty.name, views: whole, look: { ...empty.look, ...raw.look } };
	migrate(d);
	renameApps(d);
	lightButtons(d);
	return d;
}

/** Liest ein gespeichertes Dashboard, JSON oder YAML. Es kommt als neues dazu, vorhandene bleiben. */
export function importOwn(text: string, id: (name: string) => string, taken: string[]): ImportResult {
	const d = readOwn(text);
	const base = d.name;
	let name = base;
	for (let n = 2; taken.includes(name); n++) name = `${base} ${n}`;
	return { dashboard: { ...d, id: id(name), name, rev: 0 }, notes: [] };
}
