/** Durchsagen zustellen. Sie liegen nur kurz im Speicher, nichts davon wird aufgeschrieben. */
import { ANNOUNCE_FRESH, announcement, type Announced, type Announcement } from '../src/lib/announce/announce.ts';
import { HttpError, type Store } from './store.ts';

class Announcer {
	private list: Announcement[] = [];
	private waiting = new Set<() => void>();
	/** Beginnt bei der Uhrzeit, damit sie nach einem Neustart nicht hinter dem liegt, was die Geräte kennen */
	private last = Date.now();
	private sent: number[] = [];
	private hold: number;
	constructor(hold: number) {
		this.hold = hold;
	}
	private fresh(now = Date.now()) {
		return (this.list = this.list.filter((a) => now - a.at < ANNOUNCE_FRESH));
	}
	say(sent: unknown) {
		const now = Date.now();
		this.sent = this.sent.filter((at) => now - at < 30_000);
		if (this.sent.length >= 10) throw new HttpError(429, 'Gerade kamen sehr viele Durchsagen. Bitte kurz warten.');
		const next = announcement(sent, Math.max(this.last + 1, now), now);
		if ('error' in next) throw new HttpError(400, next.error);
		this.sent.push(now);
		this.last = next.id;
		this.fresh(now).push(next);
		for (const ring of this.waiting) ring();
	}
	/** Ohne `after` nur der Anfangsstand: Wer gerade erst öffnet, hört nichts Altes */
	async after(after: number | undefined, gone: Promise<void>): Promise<Announced> {
		if (after === undefined || !Number.isFinite(after) || after > this.last) return { list: [], last: this.last };
		const news = () => this.fresh().filter((a) => a.id > after);
		if (!news().length && this.last <= after) {
			let ring!: () => void;
			const rung = new Promise<void>((r) => (ring = r));
			const timer = setTimeout(ring, this.hold);
			this.waiting.add(ring);
			await Promise.race([rung, gone]);
			clearTimeout(timer);
			this.waiting.delete(ring);
		}
		return { list: news(), last: this.last };
	}
}
const all = new WeakMap<Store, Announcer>();
export function announcer(store: Store, hold = 25_000): Announcer {
	const one = all.get(store) ?? new Announcer(hold);
	all.set(store, one);
	return one;
}
