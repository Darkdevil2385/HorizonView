import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());
async function page(dark: boolean) {
	const target = new EventTarget();
	vi.stubGlobal('window', target);
	vi.resetModules();
	if (dark) target.addEventListener('hv-wake', (e) => e.preventDefault());
	return { target, ...(await import('../src/lib/wake')) };
}
it('wartet nach dem Aufwecken, bis der Ton da ist', async () => {
	const { target, wakeScreen } = await page(true);
	let heard = 0;
	void wakeScreen().then(() => heard++);
	void wakeScreen().then(() => heard++);
	await new Promise((r) => setTimeout(r, 30));
	expect(heard).toBe(0);
	target.dispatchEvent(new Event('hv-sound'));
	await new Promise((r) => setTimeout(r));
	expect(heard).toBe(2);
});
it('wartet im Browser und bei hellem Bild nicht', async () => {
	const { wakeScreen } = await page(false);
	await wakeScreen();
});
