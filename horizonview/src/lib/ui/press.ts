import type { Attachment } from 'svelte/attachments';

/** Tippen und langes Drücken unterscheiden. Nach dem langen Drücken folgt kein Tippen mehr. */
export function press(tap: () => void, hold?: () => void): Attachment<HTMLElement | SVGElement> {
	return (host) => {
		const node = host as HTMLElement;
		let timer = 0;
		let held = false;
		const down = (e: PointerEvent) => {
			held = false;
			if (!hold || e.button) return;
			timer = window.setTimeout(() => {
				held = true;
				hold();
			}, 500);
		};
		const cancel = () => clearTimeout(timer);
		const click = (e: MouseEvent) => {
			cancel();
			e.stopPropagation();
			if (!held) tap();
			held = false;
		};
		const menu = (e: Event) => hold && e.preventDefault();
		node.addEventListener('pointerdown', down);
		for (const name of ['pointerup', 'pointerleave', 'pointercancel'] as const) node.addEventListener(name, cancel);
		node.addEventListener('click', click);
		node.addEventListener('contextmenu', menu);
		return () => {
			cancel();
			node.removeEventListener('pointerdown', down);
			for (const name of ['pointerup', 'pointerleave', 'pointercancel'] as const) node.removeEventListener(name, cancel);
			node.removeEventListener('click', click);
			node.removeEventListener('contextmenu', menu);
		};
	};
}
