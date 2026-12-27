import type { HassEntity } from 'home-assistant-js-websocket';
import { app } from '$lib/app.svelte';
import { t } from '$lib/i18n';

export const canSetPosition = (e: HassEntity | undefined) => Boolean((e?.attributes.supported_features ?? 0) & 4);
export const position = (e: HassEntity | undefined): number =>
	e?.attributes.current_position ?? (e?.state === 'closed' ? 0 : 100);
export const coverText = (e: HassEntity | undefined) => {
	if (!e || e.state === 'unavailable') return t('Nicht erreichbar');
	if (e.state === 'opening') return t('Öffnet …');
	if (e.state === 'closing') return t('Schließt …');
	const p = position(e);
	return p <= 0 ? t('Geschlossen') : p >= 100 ? t('Offen') : t('{p} % offen', { p });
};
export const cover = (id: string | string[], what: 'open' | 'close' | 'stop') =>
	app.call(`cover.${what}_cover`, {}, { entity_id: id });
