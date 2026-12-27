import { expect, it } from 'vitest';
import { soft } from '$lib/ui/soft';

const cut = (s: string) => soft(s).replaceAll('\u00AD', '-');
it('Trennt lange deutsche Wörter an Sprechsilben', () => {
	expect(cut('Kaffeemaschine')).toBe('Kaf-fee-ma-schine');
	expect(cut('Deckenlampe')).toBe('Decken-lampe');
	expect(cut('Geschirrspüler')).toBe('Geschirr-spü-ler');
	expect(cut('Haustürlampe')).toBe('Haus-tür-lampe');
	expect(cut('Schlafzimmer')).toBe('Schlaf-zim-mer');
	expect(cut('Balkon-Steckdose')).toBe('Balkon-Steck-dose');
});
it('Kurze Wörter und der Text selbst bleiben, wie sie sind', () => {
	expect(soft('Haustür')).toBe('Haustür');
	expect(soft('Licht im Wohnzimmer 2').replaceAll('\u00AD', '')).toBe('Licht im Wohnzimmer 2');
});
