const known = new Map<string, Promise<string | undefined>>();

/** Kräftigste Farbe aus Bildpunkten, hell genug für dunklen Grund. Ohne Farbe im Bild leer. */
export function strongest(data: ArrayLike<number>): string | undefined {
	const bins = Array.from({ length: 12 }, () => ({ weight: 0, x: 0, y: 0, s: 0 }));
	for (let i = 0; i < data.length; i += 4) {
		const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
		const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
		const range = max - min;
		if (max < 0.18 || range < 0.12) continue;
		const hue = (60 * (max === r ? (g - b) / range : max === g ? (b - r) / range + 2 : (r - g) / range + 4) + 360) % 360;
		const weight = (range / max) * range;
		const bin = bins[Math.floor(hue / 30) % 12];
		bin.weight += weight;
		bin.x += Math.cos((hue * Math.PI) / 180) * weight;
		bin.y += Math.sin((hue * Math.PI) / 180) * weight;
		bin.s += (range / max) * weight;
	}
	const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
	if (best.weight < data.length / 4 / 60) return undefined;
	const hue = Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
	return `hsl(${hue} ${Math.round(Math.min(90, 45 + (best.s / best.weight) * 45))}% 74%)`;
}

/** Farbe passend zum Bild. Erlaubt der Server das Auslesen nicht, bleibt es bei der üblichen. */
export function tintOf(url: string): Promise<string | undefined> {
	let job = known.get(url);
	if (!job) {
		job = (async () => {
			const img = new Image();
			img.crossOrigin = 'anonymous';
			img.src = url;
			await img.decode();
			const canvas = document.createElement('canvas');
			canvas.width = canvas.height = 28;
			const c = canvas.getContext('2d', { willReadFrequently: true })!;
			c.drawImage(img, 0, 0, 28, 28);
			return strongest(c.getImageData(0, 0, 28, 28).data);
		})().catch(() => undefined);
		if (known.size > 40) known.delete(known.keys().next().value!);
		known.set(url, job);
	}
	return job;
}
