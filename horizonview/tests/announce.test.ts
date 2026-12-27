import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { announcer } from '../server/announce';
import { Store } from '../server/store';
import { announcement, isFor, speechId, voiceFor } from '../src/lib/announce/announce';
import { lengthOf, SOUNDS } from '../src/lib/shared/sound';

const dir = mkdtempSync(join(tmpdir(), 'hv-announce-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const never = new Promise<void>(() => {});
const desk = (hold = 300) => announcer(new Store(dir), hold);

describe('Prüfen', () => {
	it('säubert Text, Absender und Ziele', () => {
		expect(announcement({ text: '  Essen\n ist   fertig ', by: 'Sam', to: ['wall', 5], from: 'abc' }, 7, 9)).toEqual({ id: 7, text: 'Essen ist fertig', by: 'Sam', to: ['wall'], from: 'abc', at: 9 });
		expect(announcement({ text: '\n ' }, 1, 1)).toHaveProperty('error');
		expect(announcement(null, 1, 1)).toHaveProperty('error');
		expect((announcement({ text: 'x'.repeat(999) }, 1, 1) as any).text).toHaveLength(300);
	});
	it('gilt für alle anderen oder nur für die gewählten Dashboards', () => {
		const a = { id: 1, text: 'x', from: 'ich', at: 0 };
		expect([isFor(a, 'ich', 'web'), isFor(a, 'du', 'web'), isFor({ ...a, to: ['wall'] }, 'du', 'web'), isFor({ ...a, to: ['wall'] }, 'du', 'wall')]).toEqual([false, true, false, true]);
	});
});

describe('Stimme', () => {
	const voices = [{ engine_id: 'tts.google', supported_languages: ['en', 'de'] }, { engine_id: 'tts.piper', supported_languages: ['de_DE', 'en_US'] }, { engine_id: 'tts.nur_englisch', supported_languages: ['en'] }];
	it('nimmt von selbst die im Haus, sonst eine passende', () => {
		expect(voiceFor(voices, undefined, 'de')?.engine_id).toBe('tts.piper');
		expect(voiceFor(voices.slice(0, 1), undefined, 'de')?.engine_id).toBe('tts.google');
		expect(voiceFor(voices.slice(2), undefined, 'de')).toBeUndefined();
		expect(voiceFor(voices, 'tts.google', 'de')?.engine_id).toBe('tts.google');
		expect(voiceFor(voices, 'text', 'de')).toBeUndefined();
	});
	it('baut die Adresse mit Sonderzeichen richtig', () => {
		expect(speechId(voices[1], 'Tür & Tor?', 'de')).toBe('media-source://tts/tts.piper?message=T%C3%BCr%20%26%20Tor%3F&language=de_DE');
	});
});

describe('Zustellen', () => {
	it('weckt alle Wartenden sofort, Neue hören nichts Altes', async () => {
		const d = desk(5000);
		const { last } = await d.after(undefined, never);
		const both = Promise.all([d.after(last, never), d.after(last, never)]);
		d.say({ text: 'Essen' });
		const [a, b] = await both;
		expect(a.list.map((x) => x.text)).toEqual(['Essen']);
		expect(b).toEqual(a);
		expect((await d.after(undefined, never)).list).toEqual([]);
		// Zwischen zwei Anfragen verpasst: kommt mit der nächsten
		d.say({ text: 'Eins' });
		d.say({ text: 'Zwei' });
		expect((await d.after(a.last, never)).list.map((x) => x.text)).toEqual(['Eins', 'Zwei']);
	});
	it('antwortet nach der Wartezeit leer, bremst zu viele und vergisst alte', async () => {
		const d = desk(50);
		const { last } = await d.after(undefined, never);
		expect((await d.after(last, never)).list).toEqual([]);
		for (let i = 0; i < 10; i++) d.say({ text: `x${i}` });
		expect(() => d.say({ text: 'zu viel' })).toThrow('sehr viele');
		expect(() => desk().say({ text: '' })).toThrow('leer');
		vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
		expect((await d.after(last, never)).list).toEqual([]);
		vi.useRealTimers();
	});
});

it('jeder Ton hat eine Länge', () => {
	for (const [id] of SOUNDS) expect(lengthOf(id) > 0).toBe(id !== 'none');
});
