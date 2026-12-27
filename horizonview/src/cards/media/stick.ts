import { isOff } from './apps';

interface Player {
	entity_id: string;
	state: string;
	attributes: Record<string, any>;
}
const known = (state: string | undefined) => ['playing', 'paused', 'buffering'].includes(state ?? '');

/**
 * „Android TV Remote“ meldet nur die offene App, nie ob sie läuft oder pausiert. Ist derselbe Stick auch über
 * „Android Debug Bridge“ eingebunden, weiß der andere Eintrag das. Zusammen gehören sie, wenn beide dieselbe App zeigen.
 */
export function twinOf<T extends Player>(tv: T | undefined, own: T | undefined, all: () => (T | undefined)[]): T | undefined {
	if (!tv || isOff(tv.state)) return undefined;
	if (own) return isOff(own.state) ? undefined : own;
	if ('adb_response' in tv.attributes) return tv;
	if (known(tv.state) || !tv.attributes.app_id) return undefined;
	const same = all().filter((p) => p && 'adb_response' in p.attributes && !isOff(p.state) && p.attributes.app_id === tv.attributes.app_id);
	return same.length === 1 ? same[0] : undefined;
}

/** Fragt den Stick, was die Apps als Titel angeben. Nur das, was sich selten ändert, sonst schreibt HA bei jeder Abfrage mit. */
export const TITLE_COMMAND = "dumpsys media_session | grep -oE 'package=[^ ]+|description=.*'";
/** Titel aus der Antwort, nur von der offenen App */
export function titleFrom(response: unknown, app: string | undefined): string {
	if (typeof response !== 'string' || !app) return '';
	const block = response.split('package=').find((x) => x.split(/\s/, 1)[0] === app && /description=/.test(x));
	// Aufbau: Titel, Untertitel, Beschreibung. Fehlendes heißt „null“.
	const title = (/description=([^\r\n]*)/.exec(block ?? '')?.[1] ?? '').replace(/,[^,]*,[^,]*$/, '').trim();
	return /^(null|unknown|undefined|https?:.*|)$/i.test(title) ? '' : title.slice(0, 150);
}
