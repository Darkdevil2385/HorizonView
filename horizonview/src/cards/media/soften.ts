/** So breit wird das unscharfe Bild gerechnet. Mehr sieht man ihm nicht an. */
const WIDTH = 240;

/** Zeichnet `img` weich in die Fläche. `amount` 0 bis 1. */
export function soften(canvas: HTMLCanvasElement, img: HTMLImageElement, amount: number) {
	const ratio = img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : 9 / 16;
	[canvas.width, canvas.height] = [WIDTH, Math.max(1, Math.round(WIDTH * ratio))];
	const [w, h] = [canvas.width, canvas.height];
	const c = canvas.getContext('2d', { willReadFrequently: true });
	if (!c) return;
	// Entspricht 6 bis 24 Punkten auf einer üblichen Kartenbreite
	const radius = 2 + amount * 6;
	c.imageSmoothingQuality = 'high';
	if ('filter' in c) {
		c.filter = `blur(${radius}px)`;
		// Der Filter macht die Ränder durchsichtig: darunter liegt dasselbe Bild, etwas größer
		const over = radius * 3;
		c.drawImage(img, -over, -over, w + 2 * over, h + 2 * over);
		c.drawImage(img, 0, 0, w, h);
		return;
	}
	// Ältere Safari kennen keinen Filter: stark verkleinern und wieder vergrößern
	const small = document.createElement('canvas');
	[small.width, small.height] = [Math.max(4, Math.round(w / radius / 1.5)), Math.max(4, Math.round(h / radius / 1.5))];
	small.getContext('2d')?.drawImage(img, 0, 0, small.width, small.height);
	(c as CanvasRenderingContext2D).drawImage(small, 0, 0, w, h);
}
