import { t } from '$lib/i18n';
import { dashboard } from '$lib/layout/tree';
import { lightButtons, migrate, renameApps } from '$lib/migrate';
import type { Dashboard } from '$lib/types';
import type { ImportResult } from './legacy';

/** Liest ein mit „Als Datei sichern“ gespeichertes Dashboard. Es kommt als neues dazu, vorhandene bleiben. */
export function importOwn(text: string, id: (name: string) => string, taken: string[]): ImportResult {
	let raw: Partial<Dashboard>;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error(t('Die Datei ist kein gesichertes Dashboard.'));
	}
	const whole = (raw?.views ?? []) as Dashboard['views'];
	const ok = Array.isArray(whole) && whole.length > 0 && whole.every((v) => v?.id && Array.isArray(v.rows) && v.rows.every((r) => Array.isArray(r?.columns) && r.columns.every((c) => Array.isArray(c?.cards) && c.cards.every((x) => x?.id && x.type && x.config))));
	if (!ok) throw new Error(t('Die Datei ist kein gesichertes Dashboard.'));
	const base = String(raw.name || 'Dashboard').slice(0, 60);
	let name = base;
	for (let n = 2; taken.includes(name); n++) name = `${base} ${n}`;
	const empty = dashboard(id(name), name, whole);
	const d: Dashboard = { ...empty, ...raw, id: empty.id, name, rev: 0, views: whole, look: { ...empty.look, ...raw.look } };
	migrate(d);
	renameApps(d);
	lightButtons(d);
	return { dashboard: d, notes: [] };
}
