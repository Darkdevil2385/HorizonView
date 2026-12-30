/** Wann die Gestalt fliegt, ruht oder verborgen ist: gilt für alle Gestalten gleich */
import { app } from '$lib/app.svelte';
import { theme } from '$lib/theme.svelte';
import { assist } from './assist.svelte';

/** Nur beim Aufbau einer Komponente aufrufen */
export function airOf() {
	const still = $derived(app.dash?.look.effects === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches);
	/** Der Bildschirmschoner ist immer dunkel */
	const ink = $derived(theme.light && !app.resting);
	const hidden = $derived(app.dark || assist.cutting || (app.resting && assist.config.saver === false));
	/** Bei „ab und zu“: gerade auf einem Rundflug */
	let touring = $state(true);
	const roam = $derived(!hidden && !still && (!assist.config.fly || (assist.config.fly === 'sometimes' && touring)));
	$effect(() => {
		if (assist.config.fly !== 'sometimes') return;
		const timer = setTimeout(() => (touring = !touring), touring ? 40_000 : Math.max(1, assist.config.every ?? 5) * 60_000);
		return () => clearTimeout(timer);
	});
	return {
		get still() { return still; },
		get ink() { return ink; },
		get hidden() { return hidden; },
		get roam() { return roam; }
	};
}
