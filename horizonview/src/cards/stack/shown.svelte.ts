import { isVisible } from '$lib/frame';
import { ha } from '$lib/ha/ha.svelte';
import { house } from '$lib/house.svelte';
import { inside } from '$lib/layout/tree';
import type { Card, Config } from '$lib/types';
import { MediaQuery } from 'svelte/reactivity';
import { cardDef } from '../index';

let phone: MediaQuery | undefined;
export const cardsIn = (config: Config): Card[] => inside({ id: '', type: 'stack', config });
/** Karten des Stapels, die gerade zu sehen sein sollen */
export function shownIn(config: Config): Card[] {
	phone ??= new MediaQuery('max-width: 820px');
	const small = phone.current;
	return cardsIn(config).filter((c) => isVisible(c, (id) => ha.get(id), small, house.moment) && !cardDef(c.type)?.hidden?.(c.config));
}
