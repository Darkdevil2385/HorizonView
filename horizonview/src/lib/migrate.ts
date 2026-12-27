import type { Config, Dashboard } from './types.ts';

/** Kennung des alten Jellyfin-Players. An seine Stelle ist Skyfin getreten. */
const OLD_APP = 'com.github.damontecres.wholphin';
const SKYFIN = 'io.github.darkdevil2385.skyfin.tv';

/** Apps, die seit einem Update anders heißen. Unter dem alten Namen startet nichts mehr. */
const RENAMED: Record<string, string> = { 'io.github.darkdevil2385.skyfin.neu': SKYFIN };

/** Trägt neue Kennungen überall ein, auch in gestapelten Karten. Ändert `node` und meldet, ob sich etwas getan hat. */
export function renameApps(node: unknown): boolean {
	if (!node || typeof node !== 'object') return false;
	let changed = false;
	for (const [key, value] of Object.entries(node)) {
		if (key === 'app' && typeof value === 'string' && RENAMED[value]) {
			(node as Config).app = RENAMED[value];
			changed = true;
		} else if (renameApps(value)) changed = true;
	}
	return changed;
}

export function toSkyfin(b: Config): Config {
	if (b.app !== OLD_APP || !/jellyfin/i.test(`${b.image ?? ''} ${b.name ?? ''}`)) return b;
	return { ...b, app: SKYFIN, image: '/local/streamlogos/Skyfin.svg', ...(b.name ? { name: 'Skyfin' } : {}) };
}

/** Am Verstärker lässt sich nicht erkennen, ob Fernseher oder Beamer läuft. Diese Geräte verraten es. */
const TELLS: Record<string, string> = { 'script.tv_ein': 'media_player.samsung_6_series_65', 'script.kino_an': 'cover.shelly2pmg3_8cbfea9df158_cover_0' };
export function lightButtons(node: unknown): boolean {
	if (!node || typeof node !== 'object') return false;
	const b = node as Config;
	const tell = b.entity === 'media_player.rx_v685_main' && b.action?.type === 'service' && !b.on?.length ? [b.action.service, b.action.target?.entity_id, b.action.data?.entity_id].flat().map((id) => TELLS[id]).find(Boolean) : undefined;
	if (tell) b.on = [tell];
	return Object.values(node).map(lightButtons).some(Boolean) || Boolean(tell);
}

/**
 * Bringt gespeicherte Dashboards einmalig auf den Stand, den eine neue Übernahme hätte.
 * Ändert `d` und meldet, ob sich etwas getan hat.
 */
export function migrate(d: Dashboard): boolean {
	const before = JSON.stringify(d);
	for (const card of d.views.flatMap((v) => v.rows ?? []).flatMap((r) => r.columns ?? []).flatMap((c) => c.cards ?? [])) {
		const c = card.config ?? {};
		if (card.type === 'buttons' && Array.isArray(c.buttons)) c.buttons = c.buttons.map(toSkyfin);
		else if (card.type === 'device') card.config = toSkyfin(c);
		// Die Müllkarte stand im alten Horizon zu zweit nebeneinander
		else if (card.type === 'waste' && c.columns === undefined && (c.types?.length ?? 0) > 2) c.columns = 2;
	}
	return JSON.stringify(d) !== before;
}
