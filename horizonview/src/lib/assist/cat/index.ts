/** Die sitzende Katze: Bild und Maße. Eine eigene liegt mit denselben Angaben in `private/cat`, sie kommt nur ins Paket für den eigenen Server. */
import type { Body } from '$lib/assist/body';
import sit from './sit.webp?url';

export { sit };
export const CAT: Body = {
	px: 370, x: 485, ground: 1178, tall: 3.15, left: 0.8, right: 2, tint: 0.24, tips: true,
	eyes: { at: [[429, 218], [541, 218]], wide: 25, high: 21 },
	tail: { from: 0.46, top: 1.1, long: 1.5 }
};
