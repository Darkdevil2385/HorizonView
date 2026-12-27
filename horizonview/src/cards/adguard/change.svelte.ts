import type { HassEntity } from 'home-assistant-js-websocket';
import { app } from '$lib/app.svelte';
import { ha, Refused } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { listName } from './pro';

const refresh = () => ha.quiet('adguard_pro.refresh').catch(() => {});

/** Wartet, bis Home Assistant den neuen Stand kennt. Die Antwort der Aktion allein sagt nicht, ob AdGuard mitgemacht hat. */
export async function arrives(check: () => boolean, ms = 5000): Promise<boolean> {
	for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) if (check()) return true;
	return check();
}

/** Filterlisten, die gerade umgestellt werden, mit dem Wunsch */
export const pending = $state<Record<string, boolean>>({});

/**
 * Filterliste ein- oder ausschalten. Der Schalter von „AdGuard Pro“ wird von AdGuard beim Einschalten abgelehnt (400),
 * deshalb zuerst über die Integration von Home Assistant, der Schalter ist die zweite Wahl (z. B. für Freigabelisten).
 */
export async function setList(list: HassEntity, on: boolean) {
	const id = list.entity_id;
	if (id in pending) return;
	pending[id] = on;
	const done = () => ha.get(id)?.state === (on ? 'on' : 'off');
	const url = list.attributes.url as string | undefined;
	const word = on ? 'enable' : 'disable';
	const ways = [
		...(url ? [() => ha.call(`adguard.${word}_url`, { url })] : []),
		() => ha.call(`switch.turn_${on ? 'on' : 'off'}`, {}, { entity_id: id })
	];
	try {
		for (const way of ways) {
			const failed = await way().then(() => false, (error) => (error instanceof Refused ? undefined : (console.warn('AdGuard:', error?.message ?? error), true)));
			if (failed === undefined) return;
			await refresh();
			if (await arrives(done, failed ? 600 : 5000)) return;
		}
		app.say(t('AdGuard konnte „{name}“ nicht umstellen. Bitte direkt in AdGuard prüfen.', { name: listName(list) }), true);
	} finally {
		delete pending[id];
	}
}

/** Dienste sperren. AdGuard ab 1.0 kennt den alten Weg mancher Integrationen nicht mehr, deshalb wird nachgesehen. */
export async function setServices(ids: string[], current: () => string[], latest: () => boolean): Promise<void> {
	const want = [...ids].sort().join();
	const failed = await ha.call('adguard_pro.set_blocked_services', { ids }).then(() => false, (error) => (error instanceof Refused ? undefined : (console.warn('AdGuard:', error?.message ?? error), true)));
	if (failed === undefined) return;
	await refresh();
	const ok = await arrives(() => !latest() || [...current()].sort().join() === want, failed ? 600 : 5000);
	if (!ok) app.say(t('AdGuard hat die Dienste nicht übernommen. Vermutlich passt die Integration „AdGuard Pro“ noch nicht zu deiner AdGuard-Version.'), true);
}
