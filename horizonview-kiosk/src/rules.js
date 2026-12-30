/** Regeln ohne Electron, damit sie sich einzeln testen lassen */

/** Eingabe zu möglichen Adressen. Ohne Port und http(s) kommen die üblichen nacheinander dran. */
export function candidates(input) {
	const text = String(input ?? '').trim();
	if (!text || /\s/.test(text)) return [];
	const scheme = /^[a-z][a-z\d+.-]*:\/\//i.exec(text)?.[0].toLowerCase();
	if (scheme && scheme !== 'http://' && scheme !== 'https://') return [];
	let url;
	try {
		url = new URL(scheme ? text : `http://${text}`);
	} catch {
		return [];
	}
	if (!url.hostname || url.username || url.password) return [];
	url.hash = '';
	const port = /^(?:\[[^\]]*\]|[^/:]*):\d+/.test(text.replace(/^[a-z]+:\/\//i, ''));
	if (scheme || port) return [url.href];
	const rest = url.pathname + url.search;
	return [`http://${url.hostname}:8099${rest}`, `https://${url.hostname}${rest}`, `http://${url.hostname}:8123${rest}`];
}

const web = (href) => {
	try {
		const url = new URL(href);
		return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
	} catch {
		return undefined;
	}
};

/**
 * Wohin darf das Dashboard-Fenster wechseln?
 * `home`: bleibt im Fenster, `extern`: eigenes Fenster mit Zurück-Knopf, `no`: gar nicht
 */
export function judge(target, home) {
	const [to, from] = [web(target), web(home)];
	if (!to) return 'no';
	if (!from) return 'extern';
	if (to.origin === from.origin || to.hostname === from.hostname) return 'home';
	// Die Anmeldeseite von Home Assistant kann unter einer anderen Adresse liegen. Sie kommt hierher zurück.
	if (to.pathname === '/auth/authorize' && web(to.searchParams.get('client_id') ?? '')?.origin === from.origin) return 'home';
	return 'extern';
}

/**
 * Adressen, denen Chromium das Mikrofon auch über http gibt: nur das eigene Dashboard.
 * Beide Ports, weil HorizonView auch in einer Seite von Home Assistant stecken kann.
 */
export function ownOrigins(home) {
	const url = web(home);
	if (url?.protocol !== 'http:') return [];
	return [...new Set([url.origin, `http://${url.hostname}:8099`, `http://${url.hostname}:8123`])];
}
/** Darf diese Seite das Mikrofon öffnen? Nur das eigene Dashboard, und nur Ton. */
export function mayListen(page, home, kinds) {
	const [to, from] = [web(page), web(home)];
	return Boolean(to && from && to.hostname === from.hostname && kinds?.length && kinds.every((k) => k === 'audio'));
}

/** Adresse ohne alles, was geheim sein kann */
export function plain(href) {
	const url = web(href);
	return url ? url.origin + url.pathname : '(keine)';
}

/** Zum Wiederherstellen: dieselbe Seite, aber ohne Reste einer Anmeldung */
export function returnTo(current, home) {
	const url = web(current);
	if (!url || url.origin !== web(home)?.origin) return home;
	return url.searchParams.has('code') || url.searchParams.has('auth_callback') ? home : url.href;
}

/** Wartezeit bis zum nächsten Versuch: schnell anfangen, höchstens alle 30 Sekunden */
export const waitFor = (attempt) => Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5));

/** Zählt Abstürze. Kommen sie zu dicht, wird erst gewartet, statt im Kreis neu zu laden. */
export class Crashes {
	#times = [];
	constructor(limit = 3, within = 60_000) {
		this.limit = limit;
		this.within = within;
	}
	/** Gibt die Wartezeit in Millisekunden zurück */
	add(now = Date.now()) {
		this.#times = [...this.#times.filter((t) => now - t < this.within), now];
		return this.#times.length > this.limit ? 30_000 : this.#times.length > 1 ? 3000 : 300;
	}
}

/** Ab wann die Seite zu viel Speicher hält, in MB */
export const memoryLimit = (totalMb) => Math.round(Math.min(3000, Math.max(700, totalMb * 0.35)));
/** `later`: neu laden, sobald niemand davor steht. `now`: sofort, sonst bricht es ab. */
export function memoryAdvice(usedMb, limitMb, idleMs) {
	if (usedMb > limitMb * 1.6) return 'now';
	return usedMb > limitMb && idleMs > 5 * 60_000 ? 'now' : usedMb > limitMb ? 'later' : 'fine';
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (text) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
const within = (value, low, high, other) => (typeof value === 'number' && value >= low && value <= high ? value : other);

/** Anzeige-Einstellungen prüfen. `off`: Minuten ohne Berührung, 0 heißt nie. */
export function cleanScreen(raw) {
	const night = raw?.night ?? {};
	return {
		off: within(raw?.off, 0, 240, 5),
		brightness: Math.round(within(raw?.brightness, 10, 100, 100)),
		night: {
			on: night.on === true,
			from: CLOCK.test(night.from) ? night.from : '22:00',
			to: CLOCK.test(night.to) ? night.to : '06:00',
			off: within(night.off, 0, 240, 1),
			brightness: Math.round(within(night.brightness, 10, 100, 40))
		}
	};
}
/** Gilt gerade die Nacht? Sie darf über Mitternacht gehen. */
export function isNight(night, date = new Date()) {
	if (!night.on || night.from === night.to) return false;
	const [now, from, to] = [date.getHours() * 60 + date.getMinutes(), minutes(night.from), minutes(night.to)];
	return from < to ? now >= from && now < to : now >= from || now < to;
}
/** Was jetzt gilt: Minuten bis dunkel und Helligkeit */
export function screenNow(screen, date) {
	const { off, brightness } = isNight(screen.night, date) ? screen.night : screen;
	return { off, brightness };
}

/** Tasten der Bildschirmtastatur, die das Hauptprogramm annimmt */
export const KEYS = { Backspace: 'Backspace', Enter: 'Return', Left: 'Left', Right: 'Right' };
export const isText = (text) => typeof text === 'string' && text.length > 0 && [...text].length === 1 && !/[\u0000-\u001f\u007f]/.test(text);
