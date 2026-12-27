/** Livebild: welcher Weg zur Kamera führt und was geschieht, wenn einer nicht klappt. Ohne Svelte, damit es sich prüfen lässt. */

export type Way = 'web_rtc' | 'hls';
export interface Player {
	/** Beginnt zu spielen. `ended` meldet, dass es nicht (mehr) geht. Die Rückgabe räumt auf. */
	start(ended: (why: string) => void): () => void;
	/** Woran es gerade hängt, falls die Geduld zu Ende ist */
	where?(): string;
}
export interface Live {
	/** Auf diesem Weg ist ein Bild zu sehen */
	playing(way: Way): void;
	stop(): void;
}

/** So lange hat der schnelle Weg das Feld für sich, danach läuft der Film nebenher an */
export const HEAD = 2_500;
/** Kameras müssen oft erst aufwachen, und Home Assistant öffnet den Zugang erst beim ersten Zuschauer */
export const LIMIT = 50_000;
/** Hier ging es zuletzt nicht schnell: dann gibt es keinen Vorsprung */
const slow = new Set<string>();
export const forget = () => slow.clear();

export const waysOf = (types: string[], rtc: boolean): Way[] => (['web_rtc', 'hls'] as const).filter((w) => types.includes(w) && (w !== 'web_rtc' || rtc));

/** Warum das Bild nicht ohne Verzögerung kommt */
export const WHY: Record<string, string> = {
	format: 'Dieser Browser kann das Videoformat der Kamera nicht direkt zeigen, meist H.265. Firefox kann es zum Beispiel nicht, Chrome und Edge meistens schon. Überall geht es, wenn die Kamera in H.264 sendet.',
	answer: 'Home Assistant bekommt von der Kamera keine Antwort.',
	path: 'Dieses Gerät erreicht Home Assistant nicht direkt. Nötig ist der Port 18555 (TCP).',
	picture: 'Die Verbindung steht, aber es kommt kein Bild an.'
};

/** Beide Wege laufen nebeneinander. Gezeigt wird, was zuerst da ist, und sobald es geht das schnellere. */
export function live(id: string, ways: Way[], players: Record<Way, Player>, tell: (way: Way | undefined, why?: string) => void): Live {
	const lanes = new Map<Way, () => void>();
	let shown: Way | undefined;
	let why: string | undefined;
	let tries = 0;
	let later: ReturnType<typeof setTimeout> | undefined;
	let waiting: ReturnType<typeof setTimeout> | undefined;

	function open(way: Way) {
		if (lanes.has(way)) return;
		let over = false;
		let stop = () => {};
		const close = () => {
			over = true;
			clearTimeout(limit);
			lanes.delete(way);
			stop();
		};
		const ended = (reason: string) => {
			if (over) return;
			close();
			const played = shown === way;
			if (played) shown = undefined;
			else {
				console.warn('Kein Livebild:', id, way, reason);
				if (way === 'web_rtc') {
					slow.add(id);
					why = reason;
				}
			}
			if (played || way === 'web_rtc') tell(shown, why);
			// Der Film wartet noch auf seinen Einsatz: jetzt
			if (waiting && way === 'web_rtc') return film();
			if (lanes.size) return;
			// Abgerissen: gleich noch einmal. Geht gar nichts, mit immer größerem Abstand.
			if (played) tries = 0;
			later = setTimeout(round, played ? 1000 : Math.min(300_000, 15_000 * 2 ** tries++));
		};
		const limit = setTimeout(() => shown !== way && ended(players[way].where?.() ?? 'picture'), LIMIT);
		lanes.set(way, close);
		stop = players[way].start(ended);
		// Kann schon beim Starten gescheitert sein
		if (over) stop();
	}
	function film() {
		clearTimeout(waiting);
		waiting = undefined;
		open('hls');
	}
	function round() {
		if (ways.includes('web_rtc')) open('web_rtc');
		if (!ways.includes('hls')) return;
		if (!lanes.has('web_rtc') || slow.has(id)) film();
		else waiting = setTimeout(film, HEAD);
	}
	round();
	return {
		playing(way) {
			if (!lanes.has(way) || shown === way || shown === 'web_rtc') return;
			shown = way;
			tries = 0;
			if (way === 'web_rtc') {
				why = undefined;
				clearTimeout(waiting);
				if (waiting) slow.delete(id);
				waiting = undefined;
				lanes.get('hls')?.();
			}
			tell(way, why);
		},
		stop() {
			clearTimeout(later);
			clearTimeout(waiting);
			for (const close of [...lanes.values()]) close();
		}
	};
}

type Message = { type: 'session'; session_id: string } | { type: 'answer'; answer: string } | { type: 'candidate'; candidate: RTCIceCandidateInit } | { type: 'error'; code?: string; message?: string };
export interface Link {
	send<T = any>(message: Record<string, unknown>): Promise<T>;
	subscribe<T = any>(message: Record<string, unknown>, onData: (data: T) => void, onError?: (error: any) => void): () => void;
}

/** Die Antwort lehnt das Video ab, wenn Kamera und Browser kein gemeinsames Format haben */
export function hasVideo(sdp: string): boolean {
	const part = sdp.split(/\r?\nm=/).find((x) => x.startsWith('video'));
	return part === undefined || !(/^video 0 /.test(part) || /\na=(inactive|recvonly)/.test(part));
}

/** WebRTC: Home Assistant vermittelt nur, Bild und Ton kommen danach direkt, fast ohne Verzögerung. */
export function webrtc(id: string, link: Link, show: (stream: MediaStream) => void): Player {
	let stage = 'answer';
	return {
		where: () => stage,
		start(ended) {
			stage = 'answer';
			let stopped = false;
			let pc: RTCPeerConnection | undefined;
			let leave = () => {};
			let session = '';
			let wobble: ReturnType<typeof setTimeout> | undefined;
			let frozen: ReturnType<typeof setTimeout> | undefined;
			const mine: RTCIceCandidateInit[] = [];
			const theirs: RTCIceCandidateInit[] = [];
			const fail = (e: any) => {
				const text = String(e?.message ?? e);
				if (!stopped) ended(/codecs? not match|h265|hevc/i.test(text) ? 'format' : text);
			};
			const offer = (candidate: RTCIceCandidateInit) => void link.send({ type: 'camera/webrtc/candidate', entity_id: id, session_id: session, candidate }).catch(() => {});
			const add = (c: RTCIceCandidateInit) => void pc?.addIceCandidate(c.sdpMid == null && c.sdpMLineIndex == null ? { ...c, sdpMid: '0' } : c).catch(() => {});

			(async () => {
				const { configuration, dataChannel } = await link.send<{ configuration?: RTCConfiguration; dataChannel?: string }>({ type: 'camera/webrtc/get_client_config', entity_id: id });
				if (stopped) return;
				const peer = (pc = new RTCPeerConnection(configuration));
				// Nest verlangt einen Datenkanal, auch wenn ihn niemand nutzt
				if (dataChannel) peer.createDataChannel(dataChannel);
				peer.addTransceiver('audio', { direction: 'recvonly' });
				peer.addTransceiver('video', { direction: 'recvonly' });
				const stream = new MediaStream();
				peer.ontrack = ({ track }) => {
					stream.addTrack(track);
					show(stream);
					// Die Verbindung steht, aber es kommt nichts mehr: das Bild wäre eingefroren
					if (track.kind !== 'video') return;
					track.onmute = () => (frozen = setTimeout(() => fail('picture'), 10_000));
					track.onunmute = () => clearTimeout(frozen);
				};
				peer.onicecandidate = ({ candidate }) => {
					if (!candidate?.candidate) return;
					if (session) offer(candidate.toJSON());
					else mine.push(candidate.toJSON());
				};
				peer.onconnectionstatechange = () => {
					clearTimeout(wobble);
					if (peer.connectionState === 'connected') stage = 'picture';
					if (peer.connectionState === 'failed') fail(stage);
					// Ein kurzer Aussetzer im WLAN fängt sich meist von selbst
					if (peer.connectionState === 'disconnected') wobble = setTimeout(() => fail(stage), 5000);
				};
				await peer.setLocalDescription(await peer.createOffer());
				if (stopped) return;
				leave = link.subscribe<Message>(
					{ type: 'camera/webrtc/offer', entity_id: id, offer: peer.localDescription!.sdp },
					(m) => {
						if (stopped) return;
						if (m.type === 'session') {
							session = m.session_id;
							mine.splice(0).forEach(offer);
						} else if (m.type === 'answer') {
							if (!hasVideo(m.answer)) return fail('format');
							stage = 'path';
							peer.setRemoteDescription({ type: 'answer', sdp: m.answer }).then(() => theirs.splice(0).forEach(add), fail);
						} else if (m.type === 'candidate') {
							if (peer.remoteDescription) add(m.candidate);
							else theirs.push(m.candidate);
						} else if (m.type === 'error') fail(m.message ?? m.code);
					},
					fail
				);
			})().catch(fail);

			return () => {
				stopped = true;
				clearTimeout(wobble);
				clearTimeout(frozen);
				leave();
				if (!pc) return;
				pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null;
				pc.close();
			};
		}
	};
}

/** Der übliche Film von Home Assistant: läuft fast überall, hängt aber einige Sekunden hinterher. */
export function hls(id: string, link: Link, full: (path: string) => string, el: HTMLVideoElement): Player {
	return {
		start(ended) {
			let stopped = false;
			let stop = () => {};
			const fail = (e: any) => !stopped && ended(String(e?.message ?? e));
			const broken = () => fail(el.error?.message || 'Film lässt sich nicht abspielen');
			(async () => {
				const { url } = await link.send<{ url: string }>({ type: 'camera/stream', entity_id: id });
				if (stopped) return;
				const { default: Hls } = await import('hls.js');
				if (stopped) return;
				// Erst hls.js: Der eingebaute Abspieler von Chrome bricht am Anfang des Films ab, solange der noch entsteht
				if (!Hls.isSupported()) {
					if (!el.canPlayType('application/vnd.apple.mpegurl')) return fail('Der Browser kann keinen Film abspielen');
					el.addEventListener('error', broken);
					el.src = full(url);
					return;
				}
				const film = new Hls({ backBufferLength: 30, lowLatencyMode: true, maxLiveSyncPlaybackRate: 1.5 });
				stop = () => film.destroy();
				let repaired = 0;
				film.on(Hls.Events.ERROR, (_, data) => {
					if (!data.fatal) return;
					if (data.type === Hls.ErrorTypes.MEDIA_ERROR && Date.now() - repaired > 10_000) {
						repaired = Date.now();
						film.recoverMediaError();
					} else fail(data.details);
				});
				film.loadSource(full(url));
				film.attachMedia(el);
			})().catch(fail);
			return () => {
				stopped = true;
				el.removeEventListener('error', broken);
				stop();
			};
		}
	};
}
