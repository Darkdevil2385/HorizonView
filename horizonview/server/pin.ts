import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { HttpError, type Store } from './store.ts';

const derive = (pin: string, salt: string) => new Promise<Buffer>((resolve, reject) => scrypt(pin, Buffer.from(salt, 'hex'), 32, (error, key) => (error ? reject(error) : resolve(key))));
const FREE = 5;

/** Die PIN des Tippschutzes. Gespeichert ist nur eine Prüfsumme, und niemand darf lange raten. */
class PinBook {
	private wrong = new Map<string, { count: number; until: number }>();
	constructor(private store: Store) {}

	async has(): Promise<boolean> {
		return Boolean(await this.store.pin());
	}
	/** Leer entfernt sie */
	async set(pin: string) {
		if (pin && !/^\d{4,8}$/.test(pin)) throw new HttpError(400, 'Die PIN braucht 4 bis 8 Ziffern');
		const salt = randomBytes(16).toString('hex');
		await this.store.savePin(pin ? { salt, hash: (await derive(pin, salt)).toString('hex') } : undefined);
		this.wrong.clear();
	}
	async check(who: string, pin: string) {
		const saved = await this.store.pin();
		// Ab hier bis zum Zählen ohne Warten, sonst sähen gleichzeitige Versuche denselben Stand
		const seen = this.wrong.get(who) ?? { count: 0, until: 0 };
		if (Date.now() < seen.until) throw new HttpError(429, 'Zu viele Versuche. Bitte kurz warten.');
		if (!saved) throw new HttpError(404, 'Es ist keine PIN eingerichtet');
		const count = seen.count + 1;
		this.wrong.set(who, { count, until: count >= FREE ? Date.now() + Math.min(300, 30 * 2 ** (count - FREE)) * 1000 : 0 });
		if (!/^\d{4,8}$/.test(pin) || !timingSafeEqual(await derive(pin, saved.salt), Buffer.from(saved.hash, 'hex'))) throw new HttpError(403, 'Falsche PIN');
		this.wrong.delete(who);
	}
}
const books = new WeakMap<Store, PinBook>();
export function pinBook(store: Store): PinBook {
	const book = books.get(store) ?? new PinBook(store);
	books.set(store, book);
	return book;
}
