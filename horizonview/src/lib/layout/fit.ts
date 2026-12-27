/**
 * Frei angeordnete Karten haben eine feste Höhe. Passt der Inhalt nicht hinein, wird er Stufe für Stufe knapper:
 * `data-fit="0 1 2"` heißt Stufe 2, was darin wegfällt, steht als `[data-fit~='2']` in der jeweiligen Karte.
 * Hilft auch die letzte Stufe nicht, wird der Inhalt verkleinert und zuletzt rollbar.
 */
export const LEVELS = ['0', '0 1', '0 1 2', '0 1 2 3', '0 1 2 3 4'];
const ZOOMS = [0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6];

const cardOf = (slot: HTMLElement) => slot.querySelector<HTMLElement>('[data-card]');
const over = (el: HTMLElement) => el.scrollHeight - el.clientHeight > 1;

/**
 * Ragt der Inhalt in den unteren Rand der Karte? `scrollHeight` merkt das nicht, es zählt erst, was ganz hinausragt.
 * Gemessen wird ohne Vergrößerung beim Zeigen oder Antippen. Was mit Absicht am Rand liegt, hat dort einen negativen Abstand.
 */
export function crowded(card: HTMLElement): boolean {
	const boxes = card.classList.contains('parts') ? ([...card.children] as HTMLElement[]) : [card];
	return boxes.some((box) => sticksOut(box, box.offsetHeight - (parseFloat(getComputedStyle(box).paddingBottom) || 0) - box.clientTop));
}
/** Höhen und Abstände kommen gerundet an, jeder für sich */
const SLACK = 2;
function sticksOut(box: HTMLElement, limit: number): boolean {
	for (const x of box.children as unknown as HTMLElement[]) {
		// Ausgeblendetes und die Teile von Bildern haben keinen Platz im Layout
		if (!x.offsetParent) continue;
		const top = x.offsetParent === box ? x.offsetTop + box.clientTop : x.offsetTop - box.offsetTop;
		const deep = over(x);
		if (top + x.offsetHeight <= limit + SLACK && !deep) continue;
		const style = getComputedStyle(x);
		if (/absolute|fixed/.test(style.position)) continue;
		const room = limit + Math.max(0, -parseFloat(style.marginBottom) || 0);
		if (top + x.offsetHeight > room + SLACK || (deep && style.overflowY === 'visible' && sticksOut(x, room - top))) return true;
	}
	return false;
}

/** Listen in der Karte, die gerade gerollt werden müssten */
const rolling = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('*')].filter((x) => over(x) && x.clientHeight > 0 && /auto|scroll/.test(getComputedStyle(x).overflowY) && !x.closest('textarea'));

/** `complete`: Auch Listen sollen ganz zu sehen sein. Erst was selbst verkleinert nicht passt, wird gerollt. */
export const fitter = (complete: boolean) => (slot: HTMLElement) => fit(slot, complete);

export function fit(slot: HTMLElement, complete = false) {
	let frame = 0;
	let whole = false;
	/** Die Liste ist zu lang, sie wird gerollt */
	let rolled = false;
	/** Auch knapp gehalten bleibt unten kein Rand */
	let tight = false;
	function run() {
		frame = 0;
		const el = cardOf(slot);
		// Im Kartenstapel richtet sich jede Karte selbst ein
		if (!el || el.dataset.card === 'stack') return void (slot.dataset.fit = '0');
		// Ändert sich nur eine Zahl, reicht der Blick, ob noch alles passt
		if (!whole && !over(el) && (tight || !crowded(el)) && !(complete && !rolled && rolling(el).length)) return;
		whole = false;
		rolled = tight = false;
		el.style.zoom = el.style.overflowY = '';
		el.querySelectorAll('[data-rolls]').forEach((x) => x.removeAttribute('data-rolls'));
		if (complete) {
			if (roomy(el, () => !over(el) && !rolling(el).length)) return;
			rolled = true;
			el.style.zoom = '';
		}
		if (!roomy(el, () => !over(el))) el.style.overflowY = 'auto';
		// Platz für den Rollbalken, sonst liegt er auf den Werten
		for (const x of rolling(el)) x.dataset.rolls = '';
	}
	/** Erst mit Rand rundum. Müsste die Schrift dafür viel kleiner werden, lieber ohne. */
	function roomy(el: HTMLElement, fits: () => boolean): boolean {
		tight = false;
		if (squeeze(el, () => fits() && !crowded(el), ZOOMS.slice(0, 3))) return true;
		tight = true;
		el.style.zoom = '';
		return squeeze(el, fits);
	}
	function squeeze(el: HTMLElement, fits: () => boolean, zooms = ZOOMS): boolean {
		for (const level of LEVELS) {
			slot.dataset.fit = level;
			if (fits()) return true;
		}
		for (const zoom of zooms) {
			el.style.zoom = `calc(var(--size, 1) * ${zoom})`;
			if (fits()) return true;
		}
		return false;
	}
	const plan = (all: boolean) => {
		whole ||= all;
		frame ||= requestAnimationFrame(run);
	};
	const again = () => plan(true);
	slot.dataset.fit = '0';
	const size = new ResizeObserver(again);
	size.observe(slot);
	const content = new MutationObserver((list) => plan(list.some((m) => m.type !== 'characterData')));
	content.observe(slot, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-look'] });
	// Bilder und Schriften kommen später
	slot.addEventListener('load', again, true);
	document.fonts?.addEventListener('loadingdone', again);
	return () => {
		cancelAnimationFrame(frame);
		size.disconnect();
		content.disconnect();
		slot.removeEventListener('load', again, true);
		document.fonts?.removeEventListener('loadingdone', again);
		delete slot.dataset.fit;
		const el = cardOf(slot);
		if (el) el.style.zoom = el.style.overflowY = '';
	};
}

/** Kleinste Höhe, in der die Karte noch lesbar ist, in px */
export function smallest(slot: HTMLElement): number {
	const el = cardOf(slot);
	if (!el) return 0;
	const [level, style] = [slot.dataset.fit, el.style.cssText];
	slot.dataset.fit = LEVELS.at(-1);
	Object.assign(el.style, { zoom: '', overflowY: '', flex: 'none', height: 'auto' });
	// `offsetHeight` zählt ohne die eigene Vergrößerung der Karte
	const height = el.offsetHeight * (Number(getComputedStyle(el).getPropertyValue('--size')) || 1);
	el.style.cssText = style;
	if (level === undefined) delete slot.dataset.fit;
	else slot.dataset.fit = level;
	return height;
}
