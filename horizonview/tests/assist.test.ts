import { answerOf, colorsOf, earOf, hearing, inked, readsAloud, reasonOf, streamed, tidy } from '$lib/assist/assist';
import { loudness, packet, sampler } from '$lib/assist/voice';
import { describe, expect, it } from 'vitest';

describe('Ton', () => {
	it('rechnet auf 16 kHz um, ohne an den Nahtstellen etwas zu verlieren', () => {
		for (const rate of [48_000, 44_100, 16_000]) {
			const down = sampler(rate);
			const wave = Float32Array.from({ length: rate }, (_, i) => Math.sin((i / rate) * 2 * Math.PI * 440) * 0.5);
			const parts: number[] = [];
			for (let i = 0; i < wave.length; i += 2048) parts.push(...down(wave.subarray(i, i + 2048)));
			expect(Math.abs(parts.length - 16_000)).toBeLessThan(3);
			let jump = 0;
			for (let i = 1; i < parts.length; i++) jump = Math.max(jump, Math.abs(parts[i] - parts[i - 1]));
			// 440 Hz mit halber Lautstärke steigt je Schritt höchstens um 2830
			expect(jump).toBeLessThan(4200);
			expect(Math.max(...parts)).toBeGreaterThan(15_500);
		}
	});
	it('setzt die Nummer des Empfängers davor', () => {
		expect([...packet(7, Int16Array.of(1, -1))]).toEqual([7, 1, 0, 255, 255]);
		expect([...packet(7)]).toEqual([7]);
	});
	it('misst die Lautstärke', () => {
		expect(loudness(new Int16Array(100))).toBe(0);
		expect(loudness(new Int16Array(100).fill(20_000))).toBe(1);
		expect(loudness(new Int16Array(0))).toBe(0);
	});
});

describe('Gespräch', () => {
	it('liest die Antwort von Home Assistant', () => {
		const data = { intent_output: { conversation_id: 'x', continue_conversation: true, response: { response_type: 'action_done', speech: { plain: { speech: '**Licht** ist an.' } } } } };
		expect(answerOf(data)).toEqual({ text: 'Licht ist an.', conversation: 'x', again: true, bad: false });
		expect(answerOf(undefined)).toEqual({ text: '', conversation: undefined, again: false, bad: false });
	});
	it('setzt Stücke zusammen und beginnt nach einem Werkzeug neu', () => {
		let text = '';
		for (const chat_log_delta of [{ role: 'assistant' }, { content: 'Ich ' }, { content: 'schaue.' }, { tool_calls: [] }, { role: 'assistant', content: 'Fertig' }, { content: '.' }]) text = streamed(text, { chat_log_delta });
		expect(text).toBe('Fertig.');
		expect(streamed('a', {})).toBe('a');
	});
	it('zeigt Text ohne Zeichen zum Formatieren', () => expect(tidy('# Titel\n- eins\n* zwei\n\n\n\nEnde')).toBe('Titel\n• eins\n• zwei\n\nEnde'));
	it('kennt häufige Fehler', () => {
		expect(reasonOf('stt-no-text-recognized')).toContain('verstanden');
		expect(reasonOf('irgendwas')).toBeUndefined();
	});
	it('wählt das Mikrofon', () => {
		const can = { mic: true, secure: true, stt: true, satellite: true };
		expect(earOf({}, can)).toBe('here');
		expect(earOf({ ear: 'device' }, can)).toBe('device');
		expect(earOf({ ear: 'device' }, { ...can, satellite: false })).toBe('none');
		expect(earOf({}, { ...can, mic: false, secure: false })).toBe('device');
		expect(earOf({}, { mic: false, secure: false, stt: true, satellite: false })).toBe('https');
		expect(earOf({}, { ...can, stt: false, satellite: false })).toBe('none');
	});
	it('merkt, wenn vom Mikrofon nichts kommt', () => {
		const run = (levels: number[], step = 128) => {
			const h = hearing();
			return levels.map((l, i) => h.check(l, (i + 1) * step)).at(-1);
		};
		const quiet = Array.from({ length: 40 }, () => 0.07);
		expect(run(quiet)).toBe('none');
		expect(run(quiet.slice(0, 20))).toBe('');
		// Ein Knacken beim Einschalten ändert nichts, Reden schon
		expect(run([0.6, ...quiet])).toBe('none');
		expect(run([...quiet, 0.3, 0.4, 0.5, 0.4])).toBe('low');
		// Vorher angehalten: auch dann gesagt bekommen, warum nichts kam
		expect([hearing().mute(4000), hearing().mute(900)]).toEqual([true, false]);
		const h = hearing();
		h.heard();
		expect([h.check(0.07, 9000), h.mute(9000)]).toEqual(['', false]);
	});
	it('liest vor, wenn es soll', () => {
		expect([readsAloud({}, true), readsAloud({}, false), readsAloud({ speak: 'always' }, false), readsAloud({ speak: 'never' }, true)]).toEqual([true, false, true, false]);
	});
	it('nimmt Farben aus Design, Vorlage oder eigener Wahl', () => {
		expect(colorsOf({})[0]).toBe('#5f8dff');
		expect(colorsOf({}, ['#112233', '#445566', '#778899'])[0]).toBe('#112233');
		expect(colorsOf({ palette: 'silver' }, ['#112233', '#445566', '#778899'])[0]).toBe('#5f8dff');
		expect(colorsOf({ palette: 'own', color: '#ff0000' })[1]).toBe('#ff0000');
		expect(colorsOf({ palette: 'own', color: 'unsinn' })[1]).toBe('#5f8dff');
		for (const c of [...inked(['#9fd8ff', '#ffffff', '#ffffff']), ...inked(['#ffffff', '#ffffff', '#ffffff'])]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
	});
});
