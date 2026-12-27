import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runsLive } from '../src/cards/cameras/logic';
import { forget, hasVideo, HEAD, LIMIT, live, waysOf, webrtc, type Way } from '../src/lib/entity/live';

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	forget();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/** Nachgebaute Wege, die mitschreiben, was mit ihnen geschieht */
function stage(ways: Way[]) {
	const log: string[] = [];
	const ended: Partial<Record<Way, (why: string) => void>> = {};
	const player = (way: Way) => ({ where: () => 'path', start: (end: (why: string) => void) => (log.push(`+${way}`), (ended[way] = end), () => void log.push(`-${way}`)) });
	const run = live('camera.a', ways, { web_rtc: player('web_rtc'), hls: player('hls') }, (way, why) => log.push(`=${way ?? 'nichts'}${why ? ` (${why})` : ''}`));
	return { log, ended, run };
}

describe('Weg zum Livebild', () => {
	it('nur was Kamera und Browser können', () => {
		expect(waysOf(['hls', 'web_rtc'], true)).toEqual(['web_rtc', 'hls']);
		expect(waysOf(['hls', 'web_rtc'], false)).toEqual(['hls']);
		expect(waysOf([], true)).toEqual([]);
	});
	it('kommt das schnelle Bild gleich, läuft der Film gar nicht erst an', () => {
		const { log, run } = stage(['web_rtc', 'hls']);
		run.playing('web_rtc');
		vi.advanceTimersByTime(600_000);
		expect(log).toEqual(['+web_rtc', '=web_rtc']);
	});
	it('braucht es länger, überbrückt der Film und wird dann abgelöst', () => {
		const { log, run } = stage(['web_rtc', 'hls']);
		vi.advanceTimersByTime(HEAD);
		run.playing('hls');
		vi.advanceTimersByTime(20_000);
		run.playing('web_rtc');
		// Ein Nachzügler vom Film darf nicht zurückschalten
		run.playing('hls');
		expect(log).toEqual(['+web_rtc', '+hls', '=hls', '-hls', '=web_rtc']);
	});
	it('geht es nicht direkt, bleibt der Film und sagt warum', () => {
		const { log, ended, run } = stage(['web_rtc', 'hls']);
		ended.web_rtc!('format');
		run.playing('hls');
		vi.advanceTimersByTime(600_000);
		expect(log).toEqual(['+web_rtc', '-web_rtc', '=nichts (format)', '+hls', '=hls (format)']);
		// Beim nächsten Öffnen gleich beides, aber versucht wird es wieder
		expect(stage(['web_rtc', 'hls']).log).toEqual(['+web_rtc', '+hls']);
	});
	it('nach Ablauf der Geduld nennt es die Stelle, an der es hängt', () => {
		const { log, run } = stage(['web_rtc', 'hls']);
		vi.advanceTimersByTime(HEAD);
		run.playing('hls');
		vi.advanceTimersByTime(LIMIT);
		expect(log.slice(-2)).toEqual(['-web_rtc', '=hls (path)']);
	});
	it('reißt ein laufendes Bild ab, verbindet es sich gleich neu', () => {
		const { log, ended, run } = stage(['web_rtc', 'hls']);
		run.playing('web_rtc');
		ended.web_rtc!('path');
		// Ein Nachzügler vom alten Bild darf den neuen Versuch nicht aufhalten
		run.playing('web_rtc');
		vi.advanceTimersByTime(1000);
		run.playing('web_rtc');
		expect(log).toEqual(['+web_rtc', '=web_rtc', '-web_rtc', '=nichts', '+web_rtc', '=web_rtc']);
	});
	it('geht gar nichts, wird der Abstand der Versuche immer größer', () => {
		const { log, ended } = stage(['hls']);
		const starts = () => log.filter((x) => x === '+hls').length;
		ended.hls!('nein');
		vi.advanceTimersByTime(14_999);
		expect(starts()).toBe(1);
		vi.advanceTimersByTime(1);
		expect(starts()).toBe(2);
		ended.hls!('nein');
		vi.advanceTimersByTime(29_999);
		expect(starts()).toBe(2);
		vi.advanceTimersByTime(1);
		expect(starts()).toBe(3);
	});
	it('nach dem Schließen rührt sich nichts mehr', () => {
		const { log, ended, run } = stage(['web_rtc', 'hls']);
		run.stop();
		ended.web_rtc!('zu spät');
		run.playing('web_rtc');
		vi.advanceTimersByTime(600_000);
		expect(log).toEqual(['+web_rtc', '-web_rtc']);
		const none = stage([]);
		none.run.playing('hls');
		none.run.stop();
		expect(none.log).toEqual([]);
	});
	it('auf der Karte nur, wenn eingestellt', () => {
		expect([runsLive(undefined, true), runsLive('still', true), runsLive('event', false), runsLive('event', true), runsLive('always', false)]).toEqual([false, false, false, true, true]);
	});
});

describe('WebRTC über Home Assistant', () => {
	class Peer {
		static last: Peer;
		log: any[] = [];
		remoteDescription: any = null;
		localDescription: any = null;
		connectionState = 'new';
		onicecandidate: any;
		onconnectionstatechange: any;
		ontrack: any;
		constructor(public config: any) {
			Peer.last = this;
		}
		createDataChannel = (name: string) => this.log.push(['channel', name]);
		addTransceiver = (kind: string, o: any) => this.log.push([kind, o.direction]);
		createOffer = async () => ({ type: 'offer', sdp: 'ANGEBOT' });
		setLocalDescription = async (d: any) => void (this.localDescription = d);
		setRemoteDescription = async (d: any) => void (this.remoteDescription = d);
		addIceCandidate = async (c: any) => void this.log.push(['ihr', c]);
		close = () => this.log.push(['zu']);
	}
	function camera(send = async (m: any): Promise<any> => (m.type.endsWith('config') ? { configuration: { iceServers: [] }, dataChannel: 'x' } : undefined)) {
		vi.stubGlobal('RTCPeerConnection', Peer);
		vi.stubGlobal('MediaStream', class { addTrack() {} });
		const sent: any[] = [];
		const why: string[] = [];
		const hear: { tell?: (m: any) => void; refuse?: (e: any) => void; left: boolean } = { left: false };
		const stop = webrtc('camera.a', {
			send: (m: any) => (sent.push(m), send(m)),
			subscribe: (m: any, tell: any, refuse: any) => (sent.push(m), Object.assign(hear, { tell, refuse }), () => void (hear.left = true))
		}, () => {}).start((w) => why.push(w));
		return { sent, why, hear, stop };
	}
	const settle = () => vi.advanceTimersByTimeAsync(0);
	const own = (candidate: string) => Peer.last.onicecandidate({ candidate: { candidate, toJSON: () => ({ candidate, sdpMid: '0' }) } });

	it('Angebot, Antwort und Wege in der richtigen Reihenfolge', async () => {
		const { sent, hear, stop, why } = camera();
		await settle();
		const peer = Peer.last;
		expect(peer.log).toEqual([['channel', 'x'], ['audio', 'recvonly'], ['video', 'recvonly']]);
		expect(sent.at(-1)).toEqual({ type: 'camera/webrtc/offer', entity_id: 'camera.a', offer: 'ANGEBOT' });
		// Eigene Wege warten auf die Sitzung, fremde auf die Antwort
		own('ich-1');
		expect(sent).toHaveLength(2);
		hear.tell!({ type: 'candidate', candidate: { candidate: 'du-1' } });
		hear.tell!({ type: 'session', session_id: 'S' });
		own('ich-2');
		expect(sent.slice(2).map((m) => [m.type, m.session_id, m.candidate.candidate])).toEqual([['camera/webrtc/candidate', 'S', 'ich-1'], ['camera/webrtc/candidate', 'S', 'ich-2']]);
		expect(peer.log).toHaveLength(3);
		hear.tell!({ type: 'answer', answer: 'ANTWORT' });
		await settle();
		expect(peer.remoteDescription).toEqual({ type: 'answer', sdp: 'ANTWORT' });
		hear.tell!({ type: 'candidate', candidate: { candidate: 'du-2', sdpMid: '1' } });
		expect(peer.log.slice(3)).toEqual([['ihr', { candidate: 'du-1', sdpMid: '0' }], ['ihr', { candidate: 'du-2', sdpMid: '1' }]]);
		stop();
		expect([hear.left, peer.log.at(-1), why]).toEqual([true, ['zu'], []]);
	});
	it('meldet jede Art von Fehler genau so weiter', async () => {
		const no = camera(async () => Promise.reject({ code: 'x', message: 'kann kein WebRTC' }));
		await settle();
		expect(no.why).toEqual(['kann kein WebRTC']);
		const bad = camera();
		await settle();
		bad.hear.tell!({ type: 'error', code: 'webrtc_offer_failed', message: 'Kamera weg' });
		expect(bad.why).toEqual(['Kamera weg']);
		const refused = camera();
		await settle();
		refused.hear.refuse!(new Error('abgelehnt'));
		expect(refused.why).toEqual(['abgelehnt']);
	});
	it('ein kurzer Aussetzer zählt nicht, ein langer schon', async () => {
		const { why } = camera();
		await settle();
		const to = (state: string) => ((Peer.last.connectionState = state), Peer.last.onconnectionstatechange());
		to('disconnected');
		vi.advanceTimersByTime(4000);
		to('connected');
		vi.advanceTimersByTime(4000);
		expect(why).toEqual([]);
		to('disconnected');
		vi.advanceTimersByTime(5000);
		expect(why).toEqual(['picture']);
	});
	it('erkennt, wenn Kamera und Browser kein gemeinsames Videoformat haben', async () => {
		const sdp = (video: string) => `v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendonly\r\nm=${video}\r\n`;
		expect([hasVideo(sdp('video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendonly')), hasVideo(sdp('video 0 UDP/TLS/RTP/SAVPF 0')), hasVideo(sdp('video 9 UDP/TLS/RTP/SAVPF 96\r\na=inactive')), hasVideo('ANTWORT')]).toEqual([true, false, false, true]);
		// So antwortet go2rtc einem Firefox, wenn die Kamera H.265 schickt: Ton ja, Bild nein
		const mute = camera();
		await settle();
		mute.hear.tell!({ type: 'answer', answer: sdp('video 9 UDP/TLS/RTP/SAVPF 102 108 118\r\na=rtpmap:102 H264/90000\r\na=inactive') });
		expect(mute.why).toEqual(['format']);
		const { hear, why } = camera();
		await settle();
		hear.tell!({ type: 'error', message: 'webrtc/offer: codecs not matched: video:H265 => video:VP8, video:H264' });
		expect(why).toEqual(['format']);
	});
	it('schon geschlossen, bevor es losging: keine Verbindung', async () => {
		const { sent, stop, why } = camera();
		stop();
		await settle();
		expect([sent.length, why]).toEqual([1, []]);
	});
});
