/** Was selbst etwas tut oder Inhalt ist. Alles andere gilt als freie Fläche. */
const BUSY = 'button, input, select, textarea, a, label, header, .slot, .glass.empty, .rows, .mode, .bar, .tools, .foot, .zone > *, h2';
export const isEmpty = (el: EventTarget | null): boolean => el instanceof Element && !el.closest(BUSY);

/**
 * Tippen auf freie Fläche. Gezählt wird nur, was dort auch begonnen hat:
 * Nach dem Ziehen einer Karte meldet der Browser sonst einen Klick auf die Fläche darunter.
 */
export const tapEmpty = (fn: () => void) => (el: HTMLElement) => {
	const stop = new AbortController();
	let from: { x: number; y: number } | undefined;
	el.addEventListener('pointerdown', (e) => (from = isEmpty(e.target) && !e.button ? { x: e.clientX, y: e.clientY } : undefined), { signal: stop.signal });
	el.addEventListener('click', (e) => {
		if (from && isEmpty(e.target) && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8) fn();
		from = undefined;
	}, { signal: stop.signal });
	return () => stop.abort();
};
