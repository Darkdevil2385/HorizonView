import { expect, it, vi } from 'vitest';
import { isLocal, locate, loginFacts, partOf, tell, type LogEntry } from '../src/lib/notices';

vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
const at = '2026-12-29T18:32:32.832185+00:00';
const note = (message: string, notification_id = 'http-login', title = 'Login attempt failed') => ({ notification_id, title, message, created_at: at });
const from = (who: string) => `Login attempt or request with invalid authentication from ${who}. See the log for details.`;
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36 Edg/155.0.0.0";
const line = (who: string, url = '/api/config') => `Login attempt or request with invalid authentication from ${who}. Requested URL: '${url}'. (${AGENT})`;
const entry = (message: string[], minutes = 0, name = 'homeassistant.components.http.ban'): LogEntry => ({ name, message, level: 'WARNING', timestamp: (Date.parse(at) - minutes * 60_000) / 1000 });

it('erklärt fremde Zugriffe und nennt das Rechenzentrum', () => {
	const x = tell(note(from('7.113.0.203.bc.googleusercontent.com (203.0.113.7)')));
	expect(x.title).toBe('Fremder Zugriff abgewiesen');
	expect(x.text).toContain('203.0.113.7 gehört zu einem Rechenzentrum von Google');
	expect(x.log?.text).toBe('(203.0.113.7)');
	expect(tell(note(from('203.0.113.7 (203.0.113.7)'))).text).toContain('Adresse: 203.0.113.7.');
});
it('erkennt das eigene Netz', () => {
	expect(tell(note(from('tablet.local (192.168.1.57)'))).title).toBe('Anmeldung im Heimnetz fehlgeschlagen');
	for (const ip of ['10.0.0.2', '172.30.32.1', '::1', 'fd00::5', 'fe80::1', '100.101.2.3', '::ffff:192.168.1.2']) expect(isLocal(ip), ip).toBe(true);
	for (const ip of ['34.97.51.182', '172.32.0.1', '100.128.0.1', '2a01:4f8::1', '11.0.0.1']) expect(isLocal(ip), ip).toBe(false);
});
it('erklärt Sperren und fehlende Integrationen, der Rest bleibt', () => {
	expect(tell(note('Too many login attempts from 203.0.113.7', 'ip-ban', 'Banning IP address'))).toMatchObject({ title: 'Adresse gesperrt', log: { text: '203.0.113.7' } });
	const broken = tell(note('The following integrations and platforms could not be set up:\n\n - [caldav](https://example.org) ([Show logs](/config/logs?filter=caldav))\n - met\n\nPlease check your config and [logs](/config/logs).', 'invalid_config', 'Invalid config'));
	expect(broken).toMatchObject({ title: '2 Integrationen starten nicht' });
	expect(broken.text).toMatch(/^caldav, met\n/);
	const other = tell(note('**Müll** morgen, siehe [Kalender](/calendar)', 'x', 'Tonne'));
	expect(other).toMatchObject({ title: 'Tonne', text: 'Müll morgen, siehe Kalender' });
	expect(other.log).toBeUndefined();
	expect(tell(note('Something broke. See logs.', 'y')).log?.at).toBe(Date.parse(at));
});
it('findet die Stelle im Protokoll', () => {
	const list = [entry(['x'], 1, 'caldav'), entry([line('a (203.0.113.7)'), line('b (203.0.113.70)')], 0), entry([line('a (203.0.113.7)')], 90)];
	expect(locate(list, tell(note(from('a (203.0.113.7)'))).log)).toEqual({ entry: 1, line: 0 });
	expect(locate(list, { text: '(203.0.113.70)' })).toEqual({ entry: 1, line: 1 });
	expect(locate(list, { text: '(198.51.100.1)', at: Date.parse(at) })).toBeUndefined();
	expect(locate(list, { at: Date.parse(at) - 61_000 })).toEqual({ entry: 0, line: 0 });
	expect(locate(list, { at: Date.parse(at) - 30 * 60_000 })).toBeUndefined();
	expect(locate(list, undefined)).toBeUndefined();
});
it('liest die Einzelheiten aus', () => {
	const facts = Object.fromEntries(loginFacts(line('a.example (203.0.113.7)')));
	expect(facts).toEqual({ Woher: 'Internet, 203.0.113.7, a.example', Aufgerufen: 'Schnittstelle für Programme, ohne gültige Anmeldung (/api/config)', 'Gibt sich aus als': 'Edge, Windows' });
	expect(Object.fromEntries(loginFacts(line('x (192.168.1.5)', '/auth/login_flow/abc'))).Aufgerufen).toMatch(/^Anmeldeseite/);
	expect(loginFacts('Setup failed')).toEqual([]);
	expect([partOf('homeassistant.components.http.ban'), partOf('custom_components.dreame_vacuum.dreame.protocol'), partOf('caldav'), partOf('homeassistant.components.sensor.recorder')]).toEqual(['Anmeldung', 'dreame vacuum', 'caldav', 'sensor']);
});
