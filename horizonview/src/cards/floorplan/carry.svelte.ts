/** Aus einer Liste auf den Plan ziehen. Mit dem Finger rollt man die Liste, dort genügt Antippen. */
export interface Drop {
	clientX: number;
	clientY: number;
}
export class Carry<T> {
	/** Hängt gerade an der Maus */
	ghost = $state.raw<{ what: T; x: number; y: number }>();
	private held: { what: T; x: number; y: number } | undefined;
	private dropped = -1000;
	private add: (what: T, at?: Drop) => void;
	constructor(add: (what: T, at?: Drop) => void) {
		this.add = add;
	}
	down = (what: T) => (e: PointerEvent) => {
		if (e.pointerType === 'touch' || e.button) return;
		e.preventDefault();
		this.held = { what, x: e.clientX, y: e.clientY };
	};
	/** Nach dem Ziehen kommt noch ein Klick, wenn die Maus über dem Knopf losgelassen wird */
	tap = (what: T) => (e: MouseEvent) => e.timeStamp - this.dropped > 60 && this.add(what);
	private move = (e: PointerEvent) => {
		const h = this.held;
		if (h && (this.ghost || Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8)) this.ghost = { what: h.what, x: e.clientX, y: e.clientY };
	};
	private up = (e: PointerEvent) => {
		const h = this.held;
		if (this.ghost && h) ((this.dropped = e.timeStamp), this.add(h.what, e));
		this.cancel();
	};
	private cancel = () => (this.held = this.ghost = undefined);
	/** `{@attach carry.listen}` */
	listen = () => {
		addEventListener('pointermove', this.move);
		addEventListener('pointerup', this.up);
		addEventListener('pointercancel', this.cancel);
		return () => {
			removeEventListener('pointermove', this.move);
			removeEventListener('pointerup', this.up);
			removeEventListener('pointercancel', this.cancel);
		};
	};
}
/** Schwebt über allem, auch über dem Rand der Liste */
export const afloat = (node: HTMLElement) => {
	document.body.append(node);
	return () => node.remove();
};
