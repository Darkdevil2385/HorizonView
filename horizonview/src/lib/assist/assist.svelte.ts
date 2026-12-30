/** Das Gespräch mit dem Assistenten von Home Assistant, geschrieben oder gesprochen */
import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { wakeScreen } from '$lib/wake';
import { answerOf, earOf, hearing, MAX_ASK, MUTE, readsAloud, reasonOf, streamed, tidy, type AssistConfig, type Line, type Pipeline, type PipelineEvent } from './assist';
import type { Seat } from './luna';
import { loudness, micHere, openMic, packet } from './voice';

export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
/** Kurze Stille: Nach einem Tipp damit begonnen, darf derselbe Spieler später von selbst sprechen */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

class Assist {
	config = $derived<AssistConfig>(app.dash?.assist ?? {});
	on = $derived(Boolean(this.config.on));
	open = $state(false);
	/** Solange ein Motiv freigestellt wird, stört nichts den Blick aufs Bild */
	cutting = $state(false);
	lines = $state.raw<Line[]>([]);
	phase = $state<Phase>('idle');
	/** Lautstärke beim Zuhören, 0 bis 1 */
	level = $state(0);
	pipelines = $state.raw<Pipeline[]>();
	private preferred = $state('');
	/** Hier sitzt die Gestalt, solange das Fenster offen ist */
	seat = $state.raw<Seat>();
	/** Zuletzt benutzt, für das Schließen von selbst */
	used = $state(0);

	pipeline = $derived(this.pipelines?.find((p) => p.id === (this.config.pipeline || this.preferred)));
	name = $derived(this.config.name?.trim() || this.pipeline?.name || t('Assistent'));
	private satellite = $derived(ha.get(this.config.satellite));
	/** Das Sprachgerät hört zu, überlegt oder spricht */
	afar = $derived.by((): Phase => {
		const s = this.on ? this.satellite?.state : undefined;
		return s === 'listening' ? 'listening' : s === 'processing' ? 'thinking' : s === 'responding' ? 'speaking' : 'idle';
	});
	mood = $derived(this.phase !== 'idle' ? this.phase : this.afar);
	ear = $derived(
		ha.demo ? 'here' as const : earOf(this.config, {
			mic: micHere(),
			secure: window.isSecureContext,
			stt: !this.pipeline || Boolean(this.pipeline.stt_engine),
			satellite: Boolean(this.satellite && this.satellite.state !== 'unavailable')
		})
	);

	/** Beim Zuhören kommt nichts an, siehe `hearing` */
	silent = $state<'' | 'none' | 'low'>('');
	private sense = hearing();
	private since = 0;
	private conversation?: string;
	private count = 0;
	private round = 0;
	private stopRun?: () => void;
	private stopMic?: () => void;
	private player?: HTMLAudioElement;

	async load() {
		if (this.pipelines) return;
		try {
			const { pipelines, preferred_pipeline } = await ha.send<{ pipelines: Pipeline[]; preferred_pipeline?: string }>({ type: 'assist_pipeline/pipeline/list' });
			this.preferred = preferred_pipeline ?? '';
			this.pipelines = pipelines;
		} catch {
			// Ohne Liste gilt der bevorzugte Assistent, den kennt Home Assistant selbst
			this.pipelines = [];
		}
	}
	/** Muss direkt auf einen Tipp folgen, sonst verbietet der Browser später den Ton */
	private warm() {
		if (this.player) return;
		this.player = new Audio(SILENCE);
		void this.player.play().catch(() => {});
	}
	show() {
		this.used = Date.now();
		this.warm();
		if (this.open) return;
		this.open = true;
		if (this.config.listen && this.ear === 'here') void this.listen();
	}
	hide() {
		this.open = false;
		this.stop();
	}
	toggle() {
		if (this.open) this.hide();
		else this.show();
	}
	/** Neues Gespräch: vorher Gesagtes ist vergessen */
	fresh() {
		this.stop();
		this.lines = [];
		this.conversation = undefined;
	}
	/** Hört auf zuzuhören, zu überlegen und zu sprechen */
	stop() {
		this.round++;
		this.quiet();
		this.stopRun?.();
		this.stopRun = undefined;
		this.player?.pause();
		this.phase = 'idle';
		this.lines = this.lines.flatMap((l) => (!l.open ? [l] : l.text ? [{ ...l, open: false }] : []));
	}
	private quiet() {
		this.stopMic?.();
		this.stopMic = undefined;
		this.level = 0;
		this.silent = '';
	}
	/** Der Knopf zum Anhalten: hat er nichts gehört, soll man wissen, warum */
	cease() {
		const mute = this.phase === 'listening' && Boolean(this.stopMic) && this.sense.mute(Date.now() - this.since);
		this.stop();
		if (mute) this.put('it', t(MUTE), { bad: true });
	}
	private put(who: Line['who'], text: string, more: Partial<Line> = {}): number {
		const id = ++this.count;
		this.lines = [...this.lines, { id, who, text, ...more }].slice(-60);
		return id;
	}
	private change(id: number, next: Partial<Line>) {
		this.lines = this.lines.map((l) => (l.id === id ? { ...l, ...next } : l));
	}
	/** Verbindung weg, während noch eine Antwort aussteht: Sie kommt nicht mehr, Home Assistant hat die Frage vergessen */
	lost() {
		if (this.phase === 'idle' || this.phase === 'speaking') return;
		this.stop();
		this.put('it', t('Die Verbindung war weg, bevor die Antwort da war. Schau nach, ob es geklappt hat, oder frag noch einmal.'), { bad: true });
	}

	ask(text: string) {
		const clean = text.trim().slice(0, MAX_ASK);
		if (!clean) return;
		this.stop();
		this.warm();
		this.put('me', clean);
		this.run({ start_stage: 'intent', input: { text: clean } }, false);
	}

	async listen() {
		this.stop();
		this.warm();
		this.used = Date.now();
		if (this.ear === 'device') return this.afield();
		if (this.ear !== 'here') return;
		const round = this.round;
		this.since = Date.now();
		this.sense = hearing();
		this.phase = 'listening';
		if (ha.demo) return this.run({ start_stage: 'stt', input: { sample_rate: 16_000 } }, true);
		let handler: number | undefined;
		/** Schon Gesprochenes, bis Home Assistant bereit ist */
		let early: Int16Array[] = [];
		const send = (samples?: Int16Array) => handler !== undefined && ha.sendAudio(packet(handler, samples));
		try {
			const close = await openMic((samples) => {
				if (round !== this.round) return;
				this.level = loudness(samples);
				this.silent = this.sense.check(this.level, Date.now() - this.since);
				if (handler === undefined) early = [...early, samples].slice(-60);
				else send(samples);
			});
			if (round !== this.round) return close();
			this.stopMic = () => {
				close();
				send();
				handler = undefined;
			};
		} catch (error) {
			if (round !== this.round) return;
			this.phase = 'idle';
			const denied = (error as Error).name === 'NotAllowedError';
			this.put('it', denied ? t('Das Mikrofon ist für diese Seite gesperrt. Erlaube es im Browser und versuche es noch einmal.') : t('An diesem Gerät ist kein Mikrofon zu finden.'), { bad: true });
			return;
		}
		this.run({ start_stage: 'stt', input: { sample_rate: 16_000 } }, true, (id) => {
			handler = id;
			for (const samples of early.splice(0)) send(samples);
		});
	}
	/** Das Sprachgerät fragt nach und hört dann selbst zu */
	private async afield() {
		try {
			await ha.call('assist_satellite.start_conversation', { start_message: t('Ja?'), preannounce: false }, { entity_id: this.config.satellite });
		} catch (error) {
			this.put('it', (error as Error).message, { bad: true });
		}
	}

	private run(stage: Record<string, unknown>, spoken: boolean, ready?: (handler: number) => void) {
		const round = this.round;
		this.used = Date.now();
		if (!spoken) this.phase = 'thinking';
		const aloud = readsAloud(this.config, spoken) && (ha.demo || !this.pipeline || Boolean(this.pipeline.tts_engine));
		let answer = 0;
		let text = '';
		let again = false;
		let speech = '';
		let heard: Promise<void> | undefined;
		const own = () => round === this.round;
		const reply = (next: Partial<Line>) => {
			if (!answer) answer = this.put('it', '', { open: true });
			this.change(answer, next);
		};
		const fail = (code: string | undefined, message: string) => {
			if (!own()) return;
			const mute = this.phase === 'listening' && Boolean(this.stopMic) && this.sense.mute(Date.now() - this.since);
			this.quiet();
			this.phase = 'idle';
			// Steht die Antwort schon da, fehlt nur die Stimme
			if (text && code?.startsWith('tts')) return;
			const known = mute && code?.startsWith('stt') ? MUTE : reasonOf(code);
			reply({ text: known ? t(known) : message || t('Das hat nicht geklappt.'), open: false, bad: true });
		};
		const say = (url: string) => (heard ??= this.speak(url, own));
		const end = async () => {
			this.stopRun?.();
			this.stopRun = undefined;
			await heard;
			if (!own()) return;
			this.used = Date.now();
			this.phase = 'idle';
			if (again && spoken && this.open && this.config.again !== false && this.ear === 'here' && !ha.demo) void this.listen();
		};
		const onEvent = ({ type, data }: PipelineEvent) => {
			if (!own()) return;
			this.used = Date.now();
			if (type === 'run-start') {
				speech = data?.tts_output?.url ?? '';
				const id = data?.runner_data?.stt_binary_handler_id;
				if (typeof id === 'number') ready?.(id);
			} else if (type === 'stt-vad-start') {
				this.sense.heard();
				this.silent = '';
			} else if (type === 'stt-vad-end' || type === 'stt-end') {
				this.quiet();
				this.phase = 'thinking';
				const said = String(data?.stt_output?.text ?? '').trim();
				if (type === 'stt-end' && said) this.put('me', said);
			} else if (type === 'intent-progress') {
				text = streamed(text, data);
				if (text.trim()) reply({ text: tidy(text) });
				if (aloud && data?.tts_start_streaming && speech) void say(speech);
			} else if (type === 'intent-end') {
				const got = answerOf(data);
				this.conversation = got.conversation ?? this.conversation;
				again = got.again;
				text = got.text || tidy(text) || t('Erledigt.');
				reply({ text, open: false, bad: got.bad });
				void wakeScreen();
			} else if (type === 'tts-end') {
				if (aloud && data?.tts_output?.url) void say(data.tts_output.url);
			} else if (type === 'error') fail(data?.code, String(data?.message ?? ''));
			else if (type === 'run-end') void end();
		};
		const stop = ha.subscribe<PipelineEvent>(
			{ type: 'assist_pipeline/run', ...stage, end_stage: aloud ? 'tts' : 'intent', ...(this.config.pipeline ? { pipeline: this.config.pipeline } : {}), ...(this.conversation ? { conversation_id: this.conversation } : {}) },
			onEvent,
			(error) => fail(error?.code, String(error?.message ?? ''))
		);
		this.stopRun = stop;
	}
	private speak(path: string, own: () => boolean): Promise<void> {
		const player = this.player;
		const url = ha.url(path);
		if (!player || !url || !own()) return Promise.resolve();
		return new Promise((done) => {
			const finish = () => {
				clearTimeout(timer);
				for (const type of ['ended', 'error', 'pause']) player.removeEventListener(type, finish);
				done();
			};
			const timer = setTimeout(finish, 120_000);
			player.pause();
			player.src = url;
			player.volume = Math.min(1, Math.max(0, (this.config.volume ?? 80) / 100));
			this.phase = 'speaking';
			player.play().then(() => {
				for (const type of ['ended', 'error', 'pause']) player.addEventListener(type, finish, { once: true });
			}, finish);
		});
	}
}
export const assist = new Assist();
