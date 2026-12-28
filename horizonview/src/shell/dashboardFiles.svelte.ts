import { app } from '$lib/app.svelte';
import type { Dashboard } from '$lib/types';

/** Alle Dashboards. Beim offenen zählt, was gerade zu sehen ist, auch ungespeichert. */
export function listed(): Dashboard[] {
	const open = $state.snapshot(app.dash) as Dashboard;
	return app.list.some((d) => d.id === open.id) ? app.list.map((d) => (d.id === open.id ? open : d)) : [open, ...app.list];
}
export function downloadYaml(name: string, content: string) {
	const url = URL.createObjectURL(new Blob([content], { type: 'application/yaml' }));
	Object.assign(document.createElement('a'), { href: url, download: `horizonview-${name}.yaml` }).click();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
