/** Mikrofon für die Spracherkennung von Home Assistant: 16 kHz, eine Spur, 16 Bit */
export const RATE = 16_000;

/** Rechnet die Abtastrate des Geräts herunter. Merkt sich den Rest, damit an den Nahtstellen nichts knackt. */
export function sampler(rate: number, to = RATE) {
	const step = rate / to;
	let rest = new Float32Array(0);
	let at = 0;
	return (chunk: Float32Array): Int16Array => {
		const all = new Float32Array(rest.length + chunk.length);
		all.set(rest);
		all.set(chunk, rest.length);
		const count = Math.max(0, Math.floor((all.length - at) / step));
		const out = new Int16Array(count);
		for (let i = 0; i < count; i++) {
			const [from, until] = [at + i * step, at + (i + 1) * step];
			const [a, b] = [Math.floor(from), Math.max(Math.floor(from) + 1, Math.floor(until))];
			let sum = 0;
			for (let k = a; k < b; k++) sum += all[k] ?? 0;
			out[i] = Math.max(-1, Math.min(1, sum / (b - a))) * 32767;
		}
		const used = at + count * step;
		rest = all.slice(Math.floor(used));
		at = used - Math.floor(used);
		return out;
	};
}
/** So laut ist es, 0 bis 1, dem Gehör angepasst */
export function loudness(samples: Int16Array): number {
	let sum = 0;
	for (const s of samples) sum += (s / 32768) ** 2;
	return Math.min(1, Math.sqrt(Math.sqrt(sum / Math.max(1, samples.length))) * 1.9);
}
/** Paket für die offene Verbindung: vorn die Nummer des Empfängers */
export function packet(handler: number, samples?: Int16Array): Uint8Array {
	const out = new Uint8Array(1 + (samples?.byteLength ?? 0));
	out[0] = handler;
	if (samples) out.set(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength), 1);
	return out;
}

export const micHere = (): boolean => Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioWorkletNode !== 'undefined';

const WORKLET = `registerProcessor('hv-ear',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}
process(i){const c=i[0][0];if(c)for(const v of c){this.b[this.n++]=v;if(this.n===2048){this.port.postMessage(this.b.slice());this.n=0}}return true}})`;

/** Öffnet das Mikrofon und liefert laufend Ton. Die Rückgabe schließt es wieder. */
export async function openMic(onSound: (samples: Int16Array) => void): Promise<() => void> {
	const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
	const audio = new AudioContext();
	const close = () => {
		for (const track of stream.getTracks()) track.stop();
		void audio.close().catch(() => {});
	};
	const file = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
	try {
		await audio.audioWorklet.addModule(file);
		await audio.resume();
		const node = new AudioWorkletNode(audio, 'hv-ear', { numberOfOutputs: 0 });
		const down = sampler(audio.sampleRate);
		node.port.onmessage = (e) => onSound(down(e.data as Float32Array));
		audio.createMediaStreamSource(stream).connect(node);
		return close;
	} catch (error) {
		close();
		throw error;
	} finally {
		URL.revokeObjectURL(file);
	}
}
