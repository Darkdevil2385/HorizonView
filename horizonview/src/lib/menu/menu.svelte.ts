import { app } from '$lib/app.svelte';
import { MediaQuery } from 'svelte/reactivity';
import { menuShape, menuTree } from './tree';

/** Was das Menü gerade zeigt */
class Menu {
	phone = new MediaQuery('max-width: 820px');
	shape = $derived(menuShape(app.dash?.look));
	entries = $derived(menuTree(app.dash?.views ?? [], app.dash?.groups, app.editing));
	/** Das Menü liegt hinter einem Knopf */
	button = $derived(this.phone.current ? app.dash?.look.navPhone === 'button' : this.shape.form === 'button');
	/** Ausgeklapptes Menü */
	open = $state(false);
	/** Aufgeklappter Eintrag mit Unterpunkten */
	unfolded = $state('');
	groupOf = (viewId: string | undefined) => this.entries.find((e) => e.children.some((v) => v.id === viewId))?.id ?? '';
}
export const menu = new Menu();
