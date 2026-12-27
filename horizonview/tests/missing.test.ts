import { expect, it } from 'vitest';
import { column, dashboard, row, view } from '../src/lib/layout/tree';
import { findMissing, replaceEntity } from '../src/lib/missing';

const make = () => {
	const col = column();
	col.cards.push(
		{ id: 'a', type: 'buttons', config: { buttons: [{ entity: 'switch.alt', name: 'sensor.kein_geraet', tap: { type: 'service', service: 'light.turn_on', target: { entity_id: 'light.da' } } }] } },
		{ id: 'b', type: 'graph', config: { entities: ['sensor.weg', 'switch.alt'], image: 'image.png', url: 'www.seite' }, frame: { when: 'binary_sensor.weg' } as any }
	);
	return { ...dashboard('d', 'D', [view('Start', 'mdi:home', [row([col])])]), weather: 'weather.da' };
};
const exists = (id: string) => id.endsWith('.da');

it('findet Geräte, die es nicht mehr gibt, und wo sie stehen', () => {
	const found = findMissing(make() as any, exists);
	expect(found.map((m) => [m.id, m.uses.map((u) => u.card)])).toEqual([['binary_sensor.weg', ['b']], ['sensor.weg', ['b']], ['switch.alt', ['a', 'b']]]);
});
it('tauscht ein Gerät überall aus, aber keine Aktionen', () => {
	const d = make() as any;
	replaceEntity(d, 'switch.alt', 'switch.da');
	replaceEntity(d, 'light.turn_on', 'light.falsch');
	expect(findMissing(d, exists).map((m) => m.id)).not.toContain('switch.alt');
	expect(JSON.stringify(d)).toContain('light.turn_on');
});
