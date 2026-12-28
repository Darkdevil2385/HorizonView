import { sure } from '$lib/guard/sure';
import { app } from '$lib/app.svelte';
import { chargeId } from '$lib/charge/charge';
import { charges } from '$lib/charge/charge.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { isGone } from '$lib/ha/format';
import { t } from '$lib/i18n';
import type { Config } from '$lib/types';
import { minutesLeft } from '../appliance/logic';
import { commands, phaseOf, troubleOf, wordOf, PHASES } from './logic';

/** Alles, was Karte und Fenster gemeinsam wissen */
export function boxOf(config: () => Config) {
	const get = (id: string | undefined) => ha.get(id);
	const any = $derived([config().status, config().charging, config().power, config().plug, config().limit].find(Boolean) as string | undefined);
	const watts = $derived(ha.watts(config().power));
	const phase = $derived(phaseOf(config(), get, watts));
	const does = $derived(commands(config(), get, ha.registry.get(any ?? '')?.platform));
	const plan = $derived(any ? charges.of(chargeId(any)) : undefined);
	return {
		get any() { return any; },
		get watts() { return watts; },
		/** Ladeplan dieser Wallbox */
		get plan() { return plan; },
		get phase() { return phase; },
		/** „Lädt“ oder die eigenen Worte der Wallbox */
		get text() { return phase === 'ready' && wordOf(config(), get) ? wordOf(config(), get) : t(PHASES[phase][0]); },
		get trouble() { return troubleOf(config(), get); },
		get left() { return phase === 'charge' ? minutesLeft(get(config().left), app.now.getTime()) : undefined; },
		/** Der Knopf, der gerade Sinn hat. Ohne Auto gibt es nichts zu starten. */
		get action(): 'start' | 'stop' | undefined {
			if (phase === 'gone') return undefined;
			if (phase === 'charge') return does.stop ? 'stop' : undefined;
			return does.start && phase !== 'free' ? 'start' : undefined;
		},
		async run(what: 'start' | 'stop') {
			const command = does[what];
			if (!command || (config().ask && !sure(what === 'start' ? t('Laden wirklich starten?') : t('Laden wirklich beenden?')))) return;
			// Läuft ein Plan, muss er davon wissen. Sonst hielte er das Laden gleich wieder an.
			if (plan?.on) await charges.hold(plan.plan.id, what === 'start' ? 'charge' : 'stop');
			else await app.call(...command);
		},
		mode: (option: string) => app.call(`${config().mode.split('.')[0]}.select_option`, { option }, { entity_id: config().mode }),
		amps: (value: number) => app.call(`${config().limit.split('.')[0]}.set_value`, { value }, { entity_id: config().limit }),
		has: (key: string) => !isGone(get(config()[key]))
	};
}
