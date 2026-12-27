/** Bilder des Regenradars: woher sie kommen und welche Zeiten es gibt */
export type Source = 'dwd' | 'rainviewer';
export interface Shot {
	time: number;
	/** Kacheln oder ein Bild für das ganze Land */
	tiles?: string;
	image?: string;
	/** Vorhersage statt Messung */
	ahead: boolean;
}
export const SOURCES: Record<Source, { name: string; url: string; maxzoom: number }> = {
	dwd: { name: 'Deutscher Wetterdienst', url: 'https://www.dwd.de/', maxzoom: 10 },
	rainviewer: { name: 'RainViewer', url: 'https://www.rainviewer.com/', maxzoom: 7 }
};
/** In Deutschland der Wetterdienst mit Vorhersage, sonst RainViewer */
export const sourceFor = (lat: number, lng: number): Source => (lat > 47.2 && lat < 55.1 && lng > 5.8 && lng < 15.1 ? 'dwd' : 'rainviewer');

export const MINUTE = 60_000;
/** Ganz Deutschland in Metern (Web Mercator). Der Dienst ist oft langsam, deshalb ein Bild je Zeitpunkt statt vieler Kacheln. */
const BOX = [600_000, 5_900_000, 1_750_000, 7_337_500] as const;
const WMS = `https://maps.dwd.de/geoserver/dwd/wms?service=WMS&version=1.3.0&request=GetMap&layers=dwd:Niederschlagsradar&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=960&height=1200&bbox=${BOX.join()}&time=`;
const R = 6_378_137;
const lngLat = (x: number, y: number): [number, number] => [((x / R) * 180) / Math.PI, (Math.atan(Math.sinh(y / R)) * 180) / Math.PI];
/** Ecken des Bilds: oben links, oben rechts, unten rechts, unten links */
export const CORNERS: [[number, number], [number, number], [number, number], [number, number]] = [lngLat(BOX[0], BOX[3]), lngLat(BOX[2], BOX[3]), lngLat(BOX[2], BOX[1]), lngLat(BOX[0], BOX[1])];
/**
 * Eine Stunde zurück bis `ahead` Minuten voraus. Außer der jüngsten Messung liegen alle auf der Viertelstunde,
 * so passen schon geladene Bilder auch nach dem Auffrischen. Die jüngste Messung braucht ein paar Minuten, bis sie da ist.
 */
export function dwdShots(now: number, ahead = 90): Shot[] {
	const last = Math.floor((now - 10 * MINUTE) / (5 * MINUTE)) * 5 * MINUTE;
	const quarter = 15 * MINUTE;
	const times = [last];
	for (let at = Math.ceil(last / quarter) * quarter - quarter; at >= last - 60 * MINUTE; at -= quarter) times.unshift(at);
	for (let at = Math.floor(last / quarter) * quarter + quarter; at <= last + Math.min(110, ahead) * MINUTE; at += quarter) times.push(at);
	return times.map((time) => ({ time, image: WMS + encodeURIComponent(new Date(time).toISOString()), ahead: time > last }));
}
/** Was als Nächstes geladen wird: das gezeigte Bild zuerst, dann die folgenden */
export const nextToLoad = (shots: Shot[], index: number, has: (shot: Shot) => boolean, all: boolean): Shot | undefined =>
	(all ? [...shots.slice(index), ...shots.slice(0, index)] : shots.slice(index, index + 1)).find((s) => s.image && !has(s));
interface Answer {
	host?: string;
	radar?: { past?: { time: number; path: string }[]; nowcast?: { time: number; path: string }[] };
}
const PATH = /^\/v2\/radar\/[\w/-]+$/;
export function rainviewerShots(raw: Answer): Shot[] {
	const host = /^https:\/\/[\w.-]+\.rainviewer\.com$/.test(raw?.host ?? '') ? raw.host : undefined;
	if (!host) return [];
	const make = (list: { time: number; path: string }[] | undefined, ahead: boolean): Shot[] => (list ?? []).filter((f) => PATH.test(f.path)).map((f) => ({ time: f.time * 1000, tiles: `${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, ahead }));
	return [...make(raw.radar?.past?.slice(-7), false), ...make(raw.radar?.nowcast?.slice(0, 6), true)];
}
/** Das Bild, das einem Zeitpunkt am nächsten liegt */
export const nearest = (shots: Shot[], time: number) => shots.reduce((best, s, i) => (Math.abs(s.time - time) < Math.abs(shots[best].time - time) ? i : best), 0);
/** Das jüngste gemessene Bild */
export const latest = (shots: Shot[]) => Math.max(0, shots.findLastIndex((s) => !s.ahead));
