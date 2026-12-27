/** Innenabstand links und rechts, den die Grenzwerte der Karten nicht mitzählen */
const PAD = 36;

/**
 * Breite, nach der eine Karte ihren Aufbau wählt. Gemessen wird der Platz um die Karte, nicht ihr Inhalt:
 * Der wird zum Einpassen verkleinert (siehe fit.ts) und hält sich dann für breiter. Wechselt die Karte
 * deshalb ihren Aufbau, passt sie ohne Verkleinern, wird wieder schmal, und alles beginnt von vorn.
 */
export const cardWidth = (set: (width: number) => void) => (el: HTMLElement) => {
	const card = el.closest<HTMLElement>('[data-card]') ?? el;
	const place = card.parentElement!;
	const watch = new ResizeObserver(() => {
		const css = getComputedStyle(place);
		const size = Number(getComputedStyle(card).getPropertyValue('--size')) || 1;
		set((place.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)) / size - PAD);
	});
	watch.observe(place);
	// Die eigene Größe der Karte ändert nur sie selbst
	watch.observe(card);
	return () => watch.disconnect();
};
