import { describe, expect, it } from 'vitest';
import { zoomFor } from '../src/lib/layout/zoom';

const pc = { scale: 90, screen: { w: 1920, h: 950, fit: 'whole' as const } };
describe('Zoom für andere Bildschirme', () => {
	it('ändert ohne Einstellung nichts', () => {
		expect(zoomFor(undefined, 1920, 1080)).toEqual({ scale: 0.9, by: 1 });
		expect(zoomFor({ scale: 110 }, 1280, 800)).toEqual({ scale: 1.1, by: 1 });
	});
	it('zeigt am eigenen Bildschirm alles wie vorher', () => expect(zoomFor(pc, 1920, 950).scale).toBe(0.9));
	it('die Fläche für die Karten bleibt überall gleich', () => {
		for (const [w, h] of [[1280, 800], [2560, 1440], [1024, 600]]) expect(zoomFor(pc, w, h).area).toEqual({ width: 1920 / 0.9, height: 950 / 0.9 });
	});
	it('ganze Seite passt hinein, Breite füllt', () => {
		expect(zoomFor(pc, 3840, 950).by).toBe(1);
		expect(zoomFor(pc, 960, 2000).by).toBe(0.5);
		expect(zoomFor({ ...pc, screen: { ...pc.screen, fit: 'width' } }, 3840, 950).by).toBe(2);
	});
	it('automatisch: füllt beide Richtungen, aber verzerrt nicht', () => {
		const auto = { ...pc, screen: { w: 1920, h: 1080, fit: 'auto' as const } };
		for (const [w, h] of [[1920, 1080], [1280, 800], [1366, 768], [2560, 1080], [1024, 768]]) {
			const { scale, area } = zoomFor(auto, w, h);
			expect(area!.width * scale).toBeCloseTo(w, 5);
			expect(area!.height * scale).toBeCloseTo(h, 5);
		}
		const tall = zoomFor(auto, 1080, 1920);
		expect(tall.area!.height).toBeCloseTo((1080 / 0.9) * 1.35, 5);
	});
	it('lässt das Handy in Ruhe', () => expect(zoomFor(pc, 390, 800)).toEqual({ scale: 0.9, by: 1 }));
});
