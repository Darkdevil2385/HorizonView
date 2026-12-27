/** Empfängt Durchsagen, zeigt sie und liest sie vor */
import { app, server } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { inTimeRange } from '$lib/panel';
import { deviceId } from '$lib/screen.svelte';
import { lengthOf, play } from '$lib/shared/sound';
import { wakeScreen } from '$lib/wake';
import { isFor, speechId, voiceFor, type AnnounceConfig, type Announcement, type Voice } from './announce';

const MUTE_KEY = 'horizonview-announce-mute';
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

class Announcing {
	config = $derived<AnnounceConfig>(app.settings.announce ?? {});
	on = $derived(Boolean(this.config.on));
	showing = $state.raw<Announcement[]>([]);
	/** Auf diesem Gerät keine */
	muted = $state(localStorage.getItem(MUTE_KEY) === 'on');
	private voices?: Promise<Voice[]>;
	/** Eine nach der anderen, sonst redeten zwei durcheinander */
	private queue = Promise.resolve();
	private speaker?: HTMLAudioElement;

	setMuted(on: boolean) {
		this.muted = on;
		localStorage.setItem(MUTE_KEY, on ? 'on' : 'off');
	}
	listVoices(): Promise<Voice[]> {
		this.voices ??= (ha.send({ type: 'tts/engine/list' }) as Promise<{ providers?: Voice[] }>).then((r) => r.providers ?? []).catch(() => ((this.voices = undefined), []));
		return this.voices;
	}

	/** Einmal beim Aufbau der Seite aufrufen */
	start() {
		$effect(() => {
			if (!this.on || this.muted || ha.demo || ha.status !== 'ready') return;
			const stop = new AbortController();
			void this.listen(stop.signal);
			return () => stop.abort();
		});
	}
	private async listen(stop: AbortSignal) {
		let last: number | undefined;
		while (!stop.aborted) {
			const asked = Date.now();
			try {
				const next = await server.announced(last, AbortSignal.any([stop, AbortSignal.timeout(40_000)]));
				last = next.last;
				for (const a of next.list) if (isFor(a, deviceId, app.dash?.id)) void this.receive(a);
				// Eine sehr schnelle Antwort ohne Inhalt darf keine Dauerschleife werden
				if (!next.list.length && Date.now() - asked < 500) await wait(1000);
			} catch {
				if (!stop.aborted) await wait(5000);
			}
		}
	}
	/** Ein dunkles Wandgerät wacht dabei auf. Ein Tab im Hintergrund bleibt still, sonst redete der PC mit. */
	private async receive(a: Announcement) {
		const audible = wakeScreen();
		// Auf das Ereignis warten: Zeitgeber laufen in einer dunklen Seite nur noch einmal je Minute
		if (document.visibilityState !== 'visible') await Promise.race([new Promise((r) => document.addEventListener('visibilitychange', r, { once: true })), wait(5000)]);
		if (document.visibilityState === 'visible') this.show(a, audible);
	}
	/** Der Text steht sofort da, der Ton wartet, bis man ihn hört */
	show(a: Announcement, audible = Promise.resolve()) {
		this.showing = [...this.showing.filter((x) => x.id !== a.id), a].slice(-4);
		const seconds = this.config.seconds ?? 30;
		const quiet = inTimeRange(new Date(), this.config.quietFrom, this.config.quietTo);
		const heard = quiet ? Promise.resolve() : (this.queue = this.queue.then(() => audible).then(() => this.sound(a)).catch(() => {}));
		// Die Zeit zählt erst, wenn sie fertig vorgelesen ist
		if (seconds) void heard.then(() => wait(seconds * 1000)).then(() => this.dismiss(a));
	}
	dismiss(a: Announcement) {
		if (!this.showing.includes(a)) return;
		this.showing = this.showing.filter((x) => x !== a);
		if (!this.showing.length) this.speaker?.pause();
	}
	private async sound(a: Announcement) {
		if (!this.showing.includes(a)) return;
		const [kind, volume] = [this.config.sound ?? 'gong', this.config.volume ?? 70];
		const url = this.speech(a.text);
		play(kind, volume);
		await wait(Math.min(1800, lengthOf(kind) * 0.8));
		const found = await Promise.race([url, wait(8000)]);
		if (found && this.showing.includes(a)) await this.speak(found, volume);
	}
	private async speech(text: string): Promise<string | undefined> {
		try {
			const voice = voiceFor(await this.listVoices(), this.config.voice, app.language);
			if (!voice) return;
			const { url } = (await ha.send({ type: 'media_source/resolve_media', media_content_id: speechId(voice, text, app.language) })) as { url: string };
			return ha.url(url);
		} catch (error) {
			console.warn('Durchsage lässt sich nicht vorlesen:', error);
		}
	}
	private speak(url: string, volume: number) {
		return new Promise<void>((done) => {
			const player = (this.speaker = new Audio(url));
			player.volume = Math.min(1, Math.max(0, volume / 100));
			const timer = setTimeout(done, 60_000);
			const end = () => (clearTimeout(timer), done());
			for (const type of ['ended', 'error', 'pause']) player.addEventListener(type, end, { once: true });
			// Ohne eine Berührung vorher verbietet der Browser den Ton, der Text steht trotzdem da
			player.play().catch(end);
		});
	}
	/** Hier ausprobieren, ohne die anderen zu stören */
	test(text: string) {
		this.show({ id: Date.now(), text, by: ha.userName || undefined, at: Date.now() });
	}
	async send(text: string, to: string[]): Promise<boolean> {
		try {
			if (ha.demo) this.test(text);
			else await server.announce({ text, to, by: ha.userName, from: deviceId });
			return true;
		} catch (error) {
			app.say((error as Error).message, true);
			return false;
		}
	}
}
export const announce = new Announcing();
