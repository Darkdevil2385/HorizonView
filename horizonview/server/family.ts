import { applyFamily, tidyFamily, type Family, type FamilyAnswer } from '../src/lib/family/family.ts';
import { HttpError, type Store } from './store.ts';

/** Essensplan, Haken und Punkte. Der Stand liegt im Speicher, geschrieben wird nur bei Änderungen. */
class FamilyBook {
	private store: Store;
	private state?: Family;
	private loading?: Promise<void>;
	constructor(store: Store) {
		this.store = store;
	}
	private load(): Promise<void> {
		this.loading ??= this.store.family().then((f) => void (this.state = f));
		return this.loading;
	}
	/** `rev`: diesen Stand kennt das Gerät schon */
	async get(rev?: number): Promise<FamilyAnswer> {
		await this.load();
		return rev === this.state!.rev ? { rev, same: true } : tidyFamily(this.state!, Date.now());
	}
	async change(sent: unknown): Promise<Family> {
		await this.load();
		const now = Date.now();
		const next = applyFamily(this.state!, sent, now, `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`);
		if ('error' in next) throw new HttpError(400, next.error);
		this.state = next;
		await this.store.saveFamily(next);
		return next;
	}
}
const all = new WeakMap<Store, FamilyBook>();
export function familyBook(store: Store): FamilyBook {
	const one = all.get(store) ?? new FamilyBook(store);
	all.set(store, one);
	return one;
}
