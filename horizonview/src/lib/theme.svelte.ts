import { app } from './app.svelte';
import { ha } from './ha/ha.svelte';
import { inTimeRange } from './panel';
import { ownWorlds } from './layout/ownWorlds.svelte';
import type { Look } from './types';

const KEY = 'hv-mode';

/** Hell oder dunkel. Eine Wahl an diesem Gerät geht der Einstellung des Dashboards vor. */
class Theme {
	device = $state<Look['mode'] | ''>((localStorage.getItem(KEY) as Look['mode']) ?? '');
	/** Vorschau im geführten Start, geht allem vor */
	trial = $state<Look['mode'] | ''>('');
	/** Farbwelt zum Ausprobieren, `''` ist das Standarddesign */
	trialWorld = $state<string>();
	world = $derived(ownWorlds.find(this.trialWorld ?? app.dash?.look.world));
	private system = $state(matchMedia('(prefers-color-scheme: light)').matches);
	mode = $derived(this.trial || this.device || app.dash?.look.mode || 'auto');
	light = $derived.by(() => {
		if (this.mode === 'time') return !inTimeRange(app.now, app.dash?.look.darkFrom || '20:00', app.dash?.look.darkTo || '07:00');
		if (this.mode === 'system') return this.system;
		if (this.mode !== 'auto') return this.mode === 'light';
		const sun = ha.get('sun.sun')?.state;
		return sun ? sun === 'above_horizon' : this.system;
	});

	constructor() {
		matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => (this.system = e.matches));
	}
	set(mode: Look['mode'] | '') {
		this.device = mode;
		if (mode) localStorage.setItem(KEY, mode);
		else localStorage.removeItem(KEY);
	}
}
export const theme = new Theme();
