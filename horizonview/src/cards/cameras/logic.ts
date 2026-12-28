import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone } from '$lib/ha/format';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import { matesOf, plainKey } from '../device';

/** Was UniFi Protect zu jeder Kamera anlegt, erkennbar am Ende der festen Kennung */
const PARTS: [string, string, RegExp][] = [
	['recording', 'select', /_recording_mode$/],
	['motion', 'binary_sensor', /_motion$/],
	['person', 'binary_sensor', /_smart_obj_person$/],
	['vehicle', 'binary_sensor', /_smart_obj_vehicle$/],
	['animal', 'binary_sensor', /_smart_obj_animal$/],
	['package', 'binary_sensor', /_smart_obj_package$/],
	['bell', 'binary_sensor', /_doorbell$/],
	['bell', 'event', /_doorbell$/],
	['privacy', 'switch', /_privacy_mode$/]
];

/** Dasselbe bei Reolink, Frigate, Ring, Eufy, Tapo, Hikvision, Dahua, Nest und anderen: Schlüssel der Integration oder Ende des Namens */
const OTHERS: [string, string, RegExp][] = [
	['recording', 'select', /(^|_)recording_mode$/],
	['motion', 'binary_sensor', /(^|_)(motion|motion_?detected|motion_?detection|motion_alarm|cell_motion_detection|bewegung|bewegung_erkannt)$/],
	['person', 'binary_sensor', /(^|_)(person|people|human|mensch)(_?detected|_?detection|_detector|_occupancy|_erkannt)?$/],
	['vehicle', 'binary_sensor', /(^|_)(vehicle|car|fahrzeug)(_?detected|_?detection|_detector|_occupancy|_erkannt)?$/],
	['animal', 'binary_sensor', /(^|_)(animal|pet|dog|cat|tier|haustier)(_?detected|_?detection|_detector|_occupancy|_erkannt)?$/],
	['package', 'binary_sensor', /(^|_)(package|paket)(_?detected|_?delivered|_occupancy|_erkannt)?$/],
	['bell', 'binary_sensor', /(^|_)(visitor|ringing|doorbell|doorbell_pressed|button_pressed|ding|klingel|besucher)$/],
	// Ring, Nest und Hikvision melden Ereignisse mit Zeitpunkt statt an und aus
	['bell', 'event', /(^|_)(ding|chime|doorbell|visitor|klingel)$/],
	['motion', 'event', /(^|_)(motion|bewegung)$/],
	['battery', 'sensor', /(^|_)(battery|battery_level|battery_percentage|battery_percent|akku|akkustand|batterie)$/],
	['privacy', 'switch', /(^|_)(privacy_mode|privacy|privatsphare|privatspharemodus)$/]
];
/** Reolink meldet Personen auch je Linie und Zone, gemeint ist die einfache Erkennung */
const ZONES = /crossline|intrusion|linger/;

/** Zugehörige Sensoren und Schalter: alles, was zum selben Gerät wie die Kamera gehört */
export function companions(camera: string, registry: Map<string, EntityEntry>): Record<string, string> {
	const own = registry.get(camera);
	if (!own?.device_id) return {};
	const same = matesOf(camera, registry);
	const protect = own.platform === 'unifiprotect';
	const names = (e: EntityEntry) => (protect ? [e.unique_id ?? ''] : [e.translation_key, e.unique_id, e.entity_id].filter(Boolean).map((n) => plainKey(n!)));
	// Umgekehrt, damit das Erste gewinnt
	return Object.fromEntries(
		(protect ? PARTS : OTHERS).slice().reverse().flatMap(([key, domain, end]) => {
			const hit = same.find((e) => e.entity_id.startsWith(`${domain}.`) && names(e).some((n) => end.test(n)) && (protect || !names(e).some((n) => ZONES.test(n))));
			return hit ? [[key, hit.entity_id]] : [];
		})
	);
}

export type Sight = 'bell' | 'person' | 'package' | 'vehicle' | 'animal' | 'motion';
/** Wichtigstes zuerst */
export const SIGHTS: [key: Sight, icon: string, label: string][] = [['bell', 'mdi:bell-ring', 'Es klingelt'], ['person', 'mdi:walk', 'Person'], ['package', 'mdi:package-variant-closed', 'Paket'], ['vehicle', 'mdi:car', 'Fahrzeug'], ['animal', 'mdi:paw', 'Tier'], ['motion', 'mdi:motion-sensor', 'Bewegung']];
const KINDS: [Sight, RegExp][] = [['person', /person|human|people|face/], ['vehicle', /vehicle|car(_|$)/], ['animal', /animal|pet|dog|cat(_|$)/], ['package', /package/]];
/** Ein Ereignis sagt selbst, ob es ein Mensch oder ein Auto war */
export const sightOf = (key: Sight, e: HassEntity): Sight => (key === 'motion' ? (KINDS.find(([, test]) => test.test(String(e.attributes.event_type ?? '')))?.[0] ?? key) : key);
/** So lange gilt ein Ereignis ohne Ende, in Sekunden */
export const HOLD = 30;
/** Wann ein Ereignis abläuft. Sensoren mit an und aus haben kein Ende. */
export const endOf = (e: HassEntity | undefined, hold = HOLD): number | undefined => (e && ['event', 'input_button'].includes(domainOf(e.entity_id)) && !isGone(e) ? Date.parse(e.state) + hold * 1000 || undefined : undefined);
/** Was an einer Kamera gerade zu sehen ist */
export function sightings(c: Config, get: (id: string | undefined) => HassEntity | undefined, now: number, hold = HOLD): Sight[] {
	const seen = new Set<Sight>();
	for (const [key] of SIGHTS) {
		const e = get(c[key]);
		const end = endOf(e, hold);
		if (end === undefined ? e?.state !== 'on' : end <= now) continue;
		seen.add(end === undefined ? key : sightOf(key, e!));
	}
	return SIGHTS.map(([key]) => key).filter((key) => seen.has(key));
}

const MODES: Record<string, string> = { always: 'Dauerhaft', detections: 'Bei Erkennung', never: 'Aus', schedule: 'Zeitplan', adaptive: 'Adaptiv' };
export const modeName = (mode: string) => MODES[mode.toLowerCase()] ?? mode;

/** Zeigt die Karte gerade das Livebild? */
export const runsLive = (mode: unknown, seen: boolean) => mode === 'always' || (mode === 'event' && seen);
