import type { View } from './types';

/** War das ein Wischen zur Seite? `1`: nächste Seite, `-1`: vorige, `0`: nein */
export function swipeOf(dx: number, dy: number, ms: number): -1 | 0 | 1 {
	if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || ms > 700) return 0;
	return dx < 0 ? 1 : -1;
}
/** Nachbarseite in der Leiste. Am Ende ist Schluss, ausgeblendete Seiten zählen nicht. */
export function neighbour(views: View[], current: string | undefined, by: -1 | 1): View | undefined {
	const list = views.filter((v) => !v.hidden);
	const at = list.findIndex((v) => v.id === current);
	return at < 0 ? undefined : list[at + by];
}

/** Hier heißt Ziehen etwas anderes: Regler, Kurven, Landkarten und alles, was sich selbst zur Seite rollen lässt */
export function ownsDrag(target: EventTarget | null, until: Element): boolean {
	for (let el = target instanceof Element ? target : null; el && el !== until; el = el.parentElement) {
		if (el.matches('input, textarea, select, iframe, video, [role="slider"], .maplibregl-map')) return true;
		const style = getComputedStyle(el);
		if (/none|pan-y/.test(style.touchAction)) return true;
		if (/auto|scroll/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 2) return true;
	}
	return false;
}

/** Wischen auf einem Bereich erkennen. Zwei Finger und der Bildschirmrand (Zurück-Geste) zählen nicht. */
export const swipe = (enabled: () => boolean, go: (by: -1 | 1, area: HTMLElement) => void) => (area: HTMLElement) => {
	let from: { x: number; y: number; at: number } | undefined;
	const start = (e: TouchEvent) => {
		const { clientX: x, clientY: y } = e.touches[0];
		from = e.touches.length === 1 && x > 22 && x < innerWidth - 22 && enabled() && !ownsDrag(e.target, area) ? { x, y, at: Date.now() } : undefined;
	};
	const end = (e: TouchEvent) => {
		if (!from) return;
		const { clientX, clientY } = e.changedTouches[0];
		const by = swipeOf(clientX - from.x, clientY - from.y, Date.now() - from.at);
		from = undefined;
		if (by) go(by, area);
	};
	const cancel = () => (from = undefined);
	area.addEventListener('touchstart', start, { passive: true });
	area.addEventListener('touchend', end, { passive: true });
	area.addEventListener('touchcancel', cancel);
	return () => {
		area.removeEventListener('touchstart', start);
		area.removeEventListener('touchend', end);
		area.removeEventListener('touchcancel', cancel);
	};
};
