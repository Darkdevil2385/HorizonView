import type { Attachment } from 'svelte/attachments';

export interface Range {
	value: number;
	min: number;
	max: number;
	step: number;
}
/** Neuer Wert, wenn der Finger um `share` der Breite gewandert ist. Es zählt der Weg, nicht die Stelle: Nichts springt beim Antippen. */
export function glideTo({ value, min, max, step }: Range, share: number): number {
	const raw = value + share * (max - min);
	const steps = Math.round((raw - min) / step);
	// 0,1 + 0,2 soll 0,3 bleiben
	return Math.min(max, Math.max(min, Number((min + steps * step).toFixed(6))));
}

interface Hands {
	tap: () => void;
	hold: () => void;
	/** Ohne Bereich bleibt es ein gewöhnlicher Knopf */
	range: () => Range | undefined;
	/** beim Ziehen, ohne Wert: abgebrochen */
	move: (value?: number) => void;
	set: (value: number) => void;
}
/** Tippen, langes Drücken und Ziehen zur Seite auf derselben Fläche. Rollen nach oben und unten bleibt beim Browser. */
export function glide(hands: Hands): Attachment<HTMLElement> {
	return (node) => {
		let from: { x: number; y: number; range?: Range } | undefined;
		let value: number | undefined;
		let timer = 0;
		let done = false;
		const down = (e: PointerEvent) => {
			done = false;
			value = undefined;
			if (e.button || !e.isPrimary) return;
			from = { x: e.clientX, y: e.clientY, range: hands.range() };
			timer = window.setTimeout(() => {
				done = true;
				from = undefined;
				hands.hold();
			}, 500);
		};
		const move = (e: PointerEvent) => {
			if (!from || !e.isPrimary) return;
			const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
			if (value === undefined) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
				clearTimeout(timer);
				if (!from.range || Math.abs(dy) >= Math.abs(dx)) return void (from = undefined);
				done = true;
				node.setPointerCapture(e.pointerId);
			}
			value = glideTo(from.range!, dx / (node.getBoundingClientRect().width || 1));
			hands.move(value);
		};
		const up = () => {
			clearTimeout(timer);
			if (from && value !== undefined) hands.set(value);
			from = undefined;
		};
		const cancel = () => {
			clearTimeout(timer);
			if (from && value !== undefined) hands.move();
			from = undefined;
		};
		const leave = () => value === undefined && cancel();
		const click = (e: MouseEvent) => {
			e.stopPropagation();
			// `detail` 0: mit der Tastatur ausgelöst
			if (!done || !e.detail) hands.tap();
			done = false;
		};
		const menu = (e: Event) => e.preventDefault();
		const all: [string, (e: any) => void][] = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', cancel], ['pointerleave', leave], ['click', click], ['contextmenu', menu]];
		for (const [name, fn] of all) node.addEventListener(name, fn);
		return () => {
			clearTimeout(timer);
			for (const [name, fn] of all) node.removeEventListener(name, fn);
		};
	};
}
