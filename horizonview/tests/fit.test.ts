import { afterEach, describe, expect, it, vi } from 'vitest';
import { crowded } from '../src/lib/layout/fit';

/** Nachgebautes Element: Platz im Layout wie im Browser, `at` zählt ab der Karte */
interface Box { at?: number; h: number; content?: number; style?: Record<string, string>; kids?: Box[]; parts?: boolean; hidden?: boolean }
function build(b: Box, card?: any): any {
	const el: any = { offsetTop: b.at ?? 0, offsetHeight: b.h, clientHeight: b.h, scrollHeight: b.content ?? b.h, clientTop: 0, css: { position: 'static', overflowY: 'visible', marginBottom: '0px', paddingBottom: '0px', ...b.style }, offsetParent: b.hidden ? null : (card ?? {}), classList: { contains: (c: string) => c === 'parts' && Boolean(b.parts) } };
	el.children = (b.kids ?? []).map((k) => build(k, card ?? el));
	return el;
}
const card = (h: number, kids: Box[]) => build({ h, style: { paddingBottom: '12px' }, kids });

describe('Rand unten in der Karte', () => {
	vi.stubGlobal('getComputedStyle', (el: any) => el.css);
	afterEach(() => vi.stubGlobal('getComputedStyle', (el: any) => el.css));
	it('merkt, wenn der Inhalt in den Rand ragt', () => {
		expect(crowded(card(131, [{ at: 12, h: 21 }, { at: 37, h: 94 }]))).toBe(true);
		expect(crowded(card(131, [{ at: 12, h: 21 }, { at: 37, h: 82 }]))).toBe(false);
	});
	it('auch weiter innen, aber nicht in Listen zum Rollen', () => {
		const inner = (overflowY: string): Box => ({ at: 12, h: 107, content: 118, style: { overflowY }, kids: [{ at: 12, h: 118 }] });
		expect(crowded(card(131, [inner('visible')]))).toBe(true);
		expect(crowded(card(131, [inner('auto')]))).toBe(false);
	});
	it('Hintergründe, Ausgeblendetes, Absicht und Rundung zählen nicht', () => {
		expect(crowded(card(131, [{ h: 131, style: { position: 'absolute' } }, { at: 12, h: 140, hidden: true }, { at: 12, h: 119, style: { marginBottom: '-12px' } }]))).toBe(false);
		expect(crowded(card(131, [{ at: 12, h: 109 }]))).toBe(false);
	});
});
