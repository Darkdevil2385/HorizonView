import { afterAll, describe, expect, it, vi } from 'vitest';
import { DemoBackend, demoDashboard, demoFamily, demoShared } from '../src/lib/ha/demo';
import { setLanguage } from '../src/lib/i18n';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});
afterAll(() => setLanguage('de'));

/** Alle Texte, auch die Namen in Tabellen */
function texts(value: unknown, out = new Set<string>()): Set<string> {
	if (typeof value === 'string') out.add(value.startsWith('data:') ? decodeURIComponent(value) : value);
	else if (Array.isArray(value)) value.forEach((v) => texts(v, out));
	else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => (out.add(k), texts(v, out)));
	return out;
}
async function everything() {
	vi.useFakeTimers();
	const demo = new DemoBackend(() => {});
	const asked = await Promise.all(['config/area_registry/list', 'config/auth/list', 'config/device_registry/list'].map((type) => demo.send({ type })));
	const events = await demo.send({ type: 'call_service', service: 'get_events', target: { entity_id: ['calendar.familie', 'calendar.arbeit', 'calendar.abfall'] } });
	const all = texts([(demo as any).states, (demo as any).items, (demo as any).spoken, asked, events, demoShared(Date.now()), demoFamily(new Date()), demoDashboard()]);
	vi.useRealTimers();
	return all;
}

describe('Vorschau auf Englisch', () => {
	it('lässt keinen deutschen Namen stehen und rührt Kennungen nicht an', async () => {
		setLanguage('de');
		const german = await everything();
		expect(german).toContain('Wohnzimmer Temperatur');
		setLanguage('en', {});
		const english = await everything();
		expect(english).toContain('Living room temperature');
		expect(english).toContain('light.wohnzimmer');
		expect(english).toContain('Kitchen');
		// Umlaute und typische Wörter gibt es in den Beispielen nur auf Deutsch
		expect([...english].filter((x) => !/^[a-z_]+\.\w+$/.test(x) && /[äöüßÄÖÜ]|(?<![\p{L}\d.])(und|der|die|das|mit|heute|Als)(?![\p{L}\d])/u.test(x))).toEqual([]);
		if (process.env.LISTE) console.log([...english].filter((x) => german.has(x) && /[A-Z]/.test(x) && x.length < 60).sort().join(' | '));
	});
});
