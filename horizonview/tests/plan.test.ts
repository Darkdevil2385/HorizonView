import { describe, expect, it } from 'vitest';
import { place, planOf, projection } from '../src/cards/vacuum/plan';

const points = [{ vacuum: { x: 0, y: 0 }, map: { x: 658, y: 657 } }, { vacuum: { x: 1000, y: 0 }, map: { x: 738, y: 657 } }, { vacuum: { x: 0, y: 1000 }, map: { x: 658, y: 577 } }];
const rooms = { 1: { room_id: 1, x0: -4000, y0: 0, x1: 0, y1: 4000, x: -2000, y: 2000 }, 2: { room_id: 2, x0: -4000, y0: -4000, x1: 0, y1: 0 } };
const names = [{ id: 1, name: 'Wohnzimmer' }, { id: 2, name: 'Küche' }, { id: 9, name: 'Andere Etage' }];

describe('Raumkarte', () => {
	it('rechnet auf das Bild um, auch gedreht', () => {
		expect(projection(points)!({ x: 500, y: -1000 })).toEqual({ x: 698, y: 737 });
		const turned = projection([points[0], { vacuum: { x: 1000, y: 0 }, map: { x: 658, y: 737 } }, { vacuum: { x: 0, y: 1000 }, map: { x: 738, y: 657 } }])!;
		expect(turned({ x: 500, y: 1000 })).toEqual({ x: 738, y: 697 });
	});
	it('ohne brauchbare Angaben keine Lage', () => {
		expect(planOf(undefined)).toBeUndefined();
		expect(planOf({ rooms })).toBeUndefined();
		expect(planOf({ calibration_points: points, rooms: { 1: { room_id: 1, name: 'Bad' } } })).toBeUndefined();
		expect(projection([points[0], points[0], points[0]])).toBeUndefined();
	});
	it('passt den Ausschnitt ein und verteilt nur bekannte Räume', () => {
		const plan = planOf({ calibration_points: points, rooms, vacuum_position: { x: 0, y: 0 } })!;
		expect(plan).toMatchObject({ x: 312, y: 311, w: 372, h: 692 });
		const at = place(plan, names, 400, 346);
		expect(at.scale).toBeCloseTo(0.5);
		expect(at.tags.map((r) => r.id)).toEqual([1, 2]);
		expect(at.tags[0]).toMatchObject({ x: 200 - 0, y: 173 - 80 });
		expect(at.robot).toEqual({ x: 280, y: 173 });
		expect(at.look).toBe('names');
		const small = names.map((r) => ({ ...r, icon: 'mdi:sofa' }));
		expect(place(plan, small, 90, 160).look).toBe('icons');
		expect(place(plan, names, 90, 160).look).toBe('bare');
		expect(place(plan, small, 30, 40).look).toBe('bare');
	});
});
