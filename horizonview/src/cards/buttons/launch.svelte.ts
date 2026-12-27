import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import type { Config } from '$lib/types';
import { appRuns } from '../media/apps';
import { launchResult } from './logic';

/** Erst Verstärker und Fernseher an, dann die App: das dauert */
const WAIT = 45_000;

/** Merkt sich, welche App je Gerät gerade startet, und meldet sich, wenn sie nicht aufgeht */
class Launch {
	private open = $state<Record<string, string>>({});
	private timers = new Map<string, number>();

	waits(button: Config) {
		return Boolean(button.app) && this.open[button.player] === button.app && !appRuns(ha.get(button.player), button.app);
	}

	async start(button: Config, name: string) {
		const { app: id, player, script } = button;
		if (player) {
			this.end(player);
			if (!appRuns(ha.get(player), id)) {
				this.open[player] = id;
				this.timers.set(player, window.setTimeout(() => this.check(button, name), WAIT));
			}
		}
		const ok = script
			? await app.call('script.turn_on', { variables: { app_id: id } }, { entity_id: script })
			: await app.call('media_player.play_media', { media_content_type: 'app', media_content_id: id }, { entity_id: player });
		if (!ok && this.open[player] === id) this.end(player);
	}

	/** Aufgegangen. Wer danach die App wechselt, soll keine Meldung bekommen. */
	opened(button: Config) {
		if (this.open[button.player] === button.app) this.end(button.player);
	}

	private end(player: string) {
		clearTimeout(this.timers.get(player));
		this.timers.delete(player);
		delete this.open[player];
	}

	private check(button: Config, name: string) {
		this.end(button.player);
		const result = launchResult(ha.get(button.player), button.app);
		if (result === 'off') app.say(t('{name} ließ sich nicht starten, das Gerät ist aus.', { name }), true);
		else if (result === 'other') app.say(t('{name} hat sich nicht geöffnet. Ist die App installiert und die App-Kennung richtig?', { name }), true);
	}
}
export const launch = new Launch();
