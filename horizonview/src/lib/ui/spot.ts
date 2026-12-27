/** Eine gesuchte Stelle ins Bild holen und kurz aufleuchten lassen */
export function flash(el: HTMLElement) {
	const timer = setTimeout(() => {
		el.scrollIntoView({ block: 'center' });
		// Vorleser springen mit, die Tastatur am Handy bleibt zu
		el.tabIndex = -1;
		el.style.outline = 'none';
		el.focus({ preventScroll: true });
		const lit = { boxShadow: '0 0 0 9px color-mix(in srgb, var(--accent) 38%, transparent)', borderRadius: '8px' };
		el.animate([lit, { ...lit, offset: 0.6 }, { boxShadow: '0 0 0 9px transparent', borderRadius: '8px' }], 2200);
	}, 80);
	return () => clearTimeout(timer);
}
