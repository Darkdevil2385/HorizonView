/**
 * Dieselbe Liste, aber jeder Schlüssel nur einmal. Svelte bricht sonst die ganze Karte ab, wenn ein Gerät doppelt vorkommt,
 * z. B. aus dem Energie-Dashboard oder aus dem YAML. `vite.config.ts` setzt das um jede Liste mit Schlüssel.
 */
export function once<T>(list: Iterable<T> | ArrayLike<T> | null | undefined, key: (item: T, index: number) => unknown): T[] {
	const all = (Array.isArray(list) ? list : list ? Array.from(list) : []) as T[];
	const seen = new Set<unknown>();
	const keep = all.map((item, i) => {
		const k = key(item, i);
		return seen.has(k) ? false : (seen.add(k), true);
	});
	return seen.size === all.length ? all : all.filter((_, i) => keep[i]);
}
