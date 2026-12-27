/**
 * Bildschirm am Wandgerät einschalten. Das macht die Kiosk-App, im Browser passiert nichts.
 * War er dunkel, meldet sie mit `hv-sound`, ab wann man etwas hört: HDMI-Ton kommt erst mit dem Bild zurück.
 */
let ready: Promise<void> = Promise.resolve();
export function wakeScreen(): Promise<void> {
	const dark = !window.dispatchEvent(new Event('hv-wake', { cancelable: true }));
	if (dark)
		ready = new Promise((done) => {
			const timer = setTimeout(done, 8000);
			window.addEventListener('hv-sound', () => (clearTimeout(timer), done()), { once: true });
		});
	return ready;
}
