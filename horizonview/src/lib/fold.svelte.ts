import type { Row } from './types';

const KEY = 'horizonview-fold';
/** Auf- und zugeklappte Bereiche. Was jemand hier antippt, gilt nur auf diesem Gerät. */
class Folds {
	private own = $state<Record<string, boolean>>(this.read());
	private read(): Record<string, boolean> {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
			return saved && typeof saved === 'object' ? (saved as Record<string, boolean>) : {};
		} catch {
			return {};
		}
	}
	/** Ohne Überschrift gäbe es nichts zum Antippen, dann steht der Bereich immer offen */
	can = (r: Row) => Boolean(r.fold && r.title);
	open = (r: Row, phone: boolean) => !this.can(r) || (this.own[r.id] ?? (r.fold === 'open' || (r.fold === 'phone' && !phone)));
	flip(r: Row, phone: boolean) {
		// Nur die letzten merken, gelöschte Bereiche blieben sonst für immer stehen
		const { [r.id]: _, ...rest } = this.own;
		this.own = Object.fromEntries([...Object.entries(rest), [r.id, !this.open(r, phone)]].slice(-200)) as Record<string, boolean>;
		try {
			localStorage.setItem(KEY, JSON.stringify(this.own));
		} catch {
			// Privater Modus: dann gilt es bis zum Neuladen
		}
	}
	/** Nach dem Ändern der Einstellung zählt wieder sie */
	forget(id: string) {
		const { [id]: _, ...rest } = this.own;
		this.own = rest;
		try {
			localStorage.setItem(KEY, JSON.stringify(rest));
		} catch {
			// siehe oben
		}
	}
}
export const folds = new Folds();
