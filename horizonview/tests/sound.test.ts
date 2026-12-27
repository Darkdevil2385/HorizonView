import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let started = 0;
let allow: () => void;
beforeEach(() => {
	started = 0;
	vi.resetModules();
	const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
	vi.stubGlobal('AudioContext', class {
		state = 'suspended';
		currentTime = 0;
		private running = new Promise<void>((r) => (allow = () => ((this.state = 'running'), r())));
		resume = () => this.running;
		createGain = () => ({ gain: param, connect: (x: unknown) => x });
		createOscillator = () => ({ frequency: param, connect: (x: unknown) => x, start: () => started++, stop() {} });
	});
});
afterEach(() => (vi.useRealTimers(), vi.unstubAllGlobals()));

it('verschluckt den ersten Ton nach dem Laden nicht', async () => {
	const { play } = await import('../src/lib/shared/sound');
	play('gong');
	expect(started).toBe(0);
	allow();
	await vi.waitFor(() => expect(started).toBe(3));
	play('gong');
	expect(started).toBe(6);
});
it('holt einen verbotenen Ton nicht erst beim nächsten Tippen nach', async () => {
	const { play } = await import('../src/lib/shared/sound');
	vi.useFakeTimers({ toFake: ['Date'] });
	play('gong');
	vi.setSystemTime(Date.now() + 5000);
	allow();
	await new Promise((r) => setTimeout(r, 20));
	expect(started).toBe(0);
});
