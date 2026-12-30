import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Config } from '../src/config.js';
import { candidates, cleanScreen, Crashes, isText, judge, mayListen, memoryAdvice, memoryLimit, ownOrigins, plain, returnTo, waitFor } from '../src/rules.js';

const HOME = 'http://10.0.0.2:8099/';
test('Adresse ohne Port: übliche Ports nacheinander', () => {
	assert.deepEqual(candidates(' 10.0.0.2 '), ['http://10.0.0.2:8099/', 'https://10.0.0.2/', 'http://10.0.0.2:8123/']);
	assert.deepEqual(candidates('10.0.0.2:80'), ['http://10.0.0.2/']);
	assert.deepEqual(candidates('ha.local:8099/wall?x=1#y'), ['http://ha.local:8099/wall?x=1']);
	assert.deepEqual(candidates('https://haus.example'), ['https://haus.example/']);
});
test('Unbrauchbare Adressen', () => {
	for (const bad of ['', null, 'a b', 'file:///etc/passwd', 'javascript://x', 'http://a:b@c', 'http://']) assert.deepEqual(candidates(bad), [], String(bad));
});
test('Wohin das Fenster darf', () => {
	assert.equal(judge('http://10.0.0.2:8099/wall', HOME), 'home');
	assert.equal(judge('http://10.0.0.2:8123/auth/authorize?x', HOME), 'home');
	assert.equal(judge(`https://ha.example/auth/authorize?client_id=${encodeURIComponent(HOME)}`, HOME), 'home');
	assert.equal(judge(`https://ha.example/auth/authorize?client_id=${encodeURIComponent('http://boese.example/')}`, HOME), 'extern');
	assert.equal(judge('https://example.org/', HOME), 'extern');
	for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,x', '']) assert.equal(judge(bad, HOME), 'no');
});
test('Mikrofon nur für das eigene Dashboard und nur Ton', () => {
	assert.deepEqual(ownOrigins(HOME), ['http://10.0.0.2:8099', 'http://10.0.0.2:8123']);
	assert.deepEqual(ownOrigins('http://ha.local:8123/'), ['http://ha.local:8123', 'http://ha.local:8099']);
	for (const x of ['https://haus.example/', '', undefined]) assert.deepEqual(ownOrigins(x), []);
	assert.equal(mayListen('http://10.0.0.2:8099/wall', HOME, ['audio']), true);
	assert.equal(mayListen('http://10.0.0.2:8123', HOME, ['audio']), true);
	for (const kinds of [['video'], ['audio', 'video'], ['unknown'], [], undefined]) assert.equal(mayListen(HOME, HOME, kinds), false);
	for (const page of ['https://example.org/', 'http://10.0.0.3:8099/', '', undefined]) assert.equal(mayListen(page, HOME, ['audio']), false);
	assert.equal(mayListen(HOME, '', ['audio']), false);
});
test('Wiederherstellen ohne Reste der Anmeldung', () => {
	assert.equal(returnTo(`${HOME}wall?dashboard=2`, HOME), `${HOME}wall?dashboard=2`);
	assert.equal(returnTo(`${HOME}?auth_callback=1&code=geheim`, HOME), HOME);
	assert.equal(returnTo('https://example.org/', HOME), HOME);
	assert.equal(plain(`${HOME}?code=geheim`), HOME);
});
test('Wartezeiten, Abstürze und Speicher', () => {
	assert.deepEqual([0, 1, 4, 5, 99].map(waitFor), [1000, 2000, 16000, 30000, 30000]);
	const c = new Crashes(3, 60_000);
	assert.deepEqual([0, 1, 2, 3].map((t) => c.add(t * 1000)), [300, 3000, 3000, 30000]);
	assert.equal(c.add(200_000), 300);
	assert.equal(memoryLimit(1000), 700);
	assert.equal(memoryLimit(12_000), 3000);
	assert.equal(memoryAdvice(500, 1000, 0), 'fine');
	assert.equal(memoryAdvice(1100, 1000, 0), 'later');
	assert.equal(memoryAdvice(1100, 1000, 600_000), 'now');
	assert.equal(memoryAdvice(1700, 1000, 0), 'now');
});
test('Tastatur nimmt nur einzelne Zeichen', () => {
	assert.ok(isText('ß') && isText(' ') && isText('€'));
	for (const bad of ['', 'ab', '\n', '\u0000', 5, null]) assert.ok(!isText(bad));
});
test('Einstellungen überstehen eine kaputte Datei', () => {
	const dir = mkdtempSync(join(tmpdir(), 'hvk-'));
	new Config(dir).set({ url: HOME });
	assert.equal(new Config(dir).data.url, HOME);
	writeFileSync(join(dir, 'config.json'), '{"url":');
	assert.equal(new Config(dir).data.url, '');
	writeFileSync(join(dir, 'config.json'), '{"url":5,"keyboard":"x"}');
	assert.deepEqual(new Config(dir).data, { url: '', keyboard: 'touch', certs: {}, screen: cleanScreen(), link: undefined });
	rmSync(dir, { recursive: true });
});
test('Installation und App meinen dieselbe Fassung von Electron', () => {
	const want = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).devDependencies.electron;
	assert.match(readFileSync(new URL('../installieren.sh', import.meta.url), 'utf8'), new RegExp(`^ELECTRON=${want}$`, 'm'));
});
