/** Kurze Töne ohne Klangdateien. Der Browser erlaubt sie erst, wenn auf dem Gerät einmal getippt wurde. */
export const SOUNDS: [string, string][] = [['bell', 'Glocke'], ['ding', 'Türklingel'], ['gong', 'Gong'], ['soft', 'Sanft'], ['beep', 'Wecker'], ['none', 'Kein Ton']];

/** Tonhöhe, Beginn und Länge in Sekunden */
const TUNES: Record<string, { type: OscillatorType; notes: [hz: number, at: number, long: number][] }> = {
	bell: { type: 'sine', notes: [[1318, 0, 0.9], [1047, 0.28, 1.2]] },
	ding: { type: 'sine', notes: [[659, 0, 1.3], [1318, 0, 0.5], [523, 0.55, 1.8], [1047, 0.55, 0.6]] },
	gong: { type: 'sine', notes: [[392, 0, 1.1], [523, 0.3, 1.1], [659, 0.6, 1.9]] },
	soft: { type: 'triangle', notes: [[523, 0, 0.7], [659, 0.22, 0.7], [784, 0.44, 1.1]] },
	beep: { type: 'square', notes: [[1900, 0, 0.09], [1900, 0.16, 0.09], [1900, 0.32, 0.09], [1900, 0.48, 0.09]] }
};
let audio: AudioContext | undefined;
const ready = () => {
	try {
		audio ??= new AudioContext();
		if (audio.state === 'suspended') void audio.resume().catch(() => {});
	} catch {
		// Kein Ton auf diesem Gerät
	}
	return audio;
};
/** Beim Tippen aufrufen, dann darf später auch ohne Tippen etwas klingen */
export const unlockSound = () => void ready();

/** So lange dauert ein Ton, in Millisekunden */
export const lengthOf = (kind: string) => Math.max(0, ...(TUNES[kind]?.notes ?? []).map(([, at, long]) => (at + long) * 1000));

export function play(kind: string, volume = 70) {
	const tune = TUNES[kind];
	const out = tune && ready();
	if (!out) return;
	if (out.state === 'running') return strike(out, tune, volume);
	// Ganz frisch läuft er erst einen Moment später. Darf er noch nicht, soll nichts erst beim nächsten Tippen klingen.
	const asked = Date.now();
	void out.resume().then(() => Date.now() - asked < 1000 && strike(out, tune, volume)).catch(() => {});
}
function strike(out: AudioContext, tune: (typeof TUNES)[string], volume: number) {
	const loud = Math.min(1, Math.max(0, volume / 100)) * (tune.type === 'square' ? 0.16 : 0.5);
	if (!loud) return;
	for (const [hz, at, long] of tune.notes) {
		const start = out.currentTime + 0.02 + at;
		const tone = out.createOscillator();
		const gain = out.createGain();
		tone.type = tune.type;
		tone.frequency.value = hz;
		gain.gain.setValueAtTime(0, start);
		gain.gain.linearRampToValueAtTime(loud, start + 0.01);
		gain.gain.exponentialRampToValueAtTime(0.0008, start + long);
		tone.connect(gain).connect(out.destination);
		tone.start(start);
		tone.stop(start + long + 0.05);
	}
}
