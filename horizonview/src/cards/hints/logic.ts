import type { Hint } from '$lib/hints/find';
import type { Config } from '$lib/types';

/** Was diese Karte davon zeigt */
export const hintsOf = (list: Hint[], c: Config): Hint[] => {
	const only = (c.only ?? []) as string[];
	return only.length ? list.filter((h) => only.includes(h.kind)) : list;
};
