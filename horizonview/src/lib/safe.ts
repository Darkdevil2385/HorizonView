import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, nameOf } from './ha/format';
import { t } from './i18n';

/** Schlösser, Tore und Alarmanlagen schaltet niemand aus Versehen */
export const guarded = (e: HassEntity | undefined, id: string) => domainOf(id) === 'lock' || domainOf(id) === 'alarm_control_panel' || (domainOf(id) === 'cover' && ['garage', 'gate', 'door'].includes(String(e?.attributes.device_class ?? '')));

/** Frage vor dem Schalten, `undefined`: keine nötig */
export function question(e: HassEntity | undefined, id: string): string | undefined {
	if (!guarded(e, id)) return;
	const name = nameOf(e, id);
	if (domainOf(id) === 'lock') return e?.state === 'locked' ? t('{name} wirklich entriegeln?', { name }) : t('{name} verriegeln?', { name });
	return e?.state === 'closed' ? t('{name} wirklich öffnen?', { name }) : t('{name} wirklich schließen?', { name });
}
