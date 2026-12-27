import type { Look } from '$lib/types';

/** Bis zu dieser Breite gilt der Bildschirm als Handy: Karten stehen untereinander, gezoomt wird nicht */
export const PHONE = 820;

/** So viel dürfen die Karten beim automatischen Einpassen breiter oder höher werden. Mehr sähe verzerrt aus, dann bleibt ein Rand. */
export const STRETCH = 1.35;

export interface Zoom {
	/** Vergrößerung der ganzen Seite */
	scale: number;
	/** Fläche, für die das Dashboard eingerichtet ist, in Bildpunkten vor dem Vergrößern. Ohne Angabe breiten sich die Karten aus. */
	area?: { width: number; height: number };
	/** nur der Anteil, der vom anderen Bildschirm kommt */
	by: number;
}

/**
 * Das Dashboard wird für einen Bildschirm eingerichtet und auf jedem anderen im Ganzen größer oder kleiner gezeigt.
 * `auto`: wie `whole`, was an Rand übrig bliebe, verteilt sich auf die Karten.
 * `whole`: die ganze Seite passt hinein, `width`: die Breite ist immer gefüllt.
 */
export function zoomFor(look: Pick<Look, 'scale' | 'screen'> | undefined, width: number, height: number): Zoom {
	const own = (Number(look?.scale) || 90) / 100;
	const s = look?.screen;
	if (!s?.w || !s.h || width <= PHONE || !height) return { scale: own, by: 1 };
	const by = s.fit === 'width' ? width / s.w : Math.min(width / s.w, height / s.h);
	// Immer nur eine Richtung hat Platz übrig, die andere füllt der Zoom schon genau
	const more = (space: number, size: number) => (s.fit === 'auto' ? size * Math.min(STRETCH, Math.max(1, space / by / size)) : size);
	return { scale: own * by, by, area: { width: more(width, s.w) / own, height: more(height, s.h) / own } };
}
