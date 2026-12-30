/** Bekannte Apps am Fernseher: Name, Erkennung, Logo-Datei, Ersatzsymbol */
export const APPS: [name: string, match: RegExp, logo: string, icon: string][] = [
	['Netflix', /netflix/i, 'netflix.png', 'mdi:netflix'],
	['Disney+', /disney/i, 'Disney.svg', 'mdi:movie-open-star-outline'],
	['Prime Video', /primevideo|prime video|amazonvideo|amazon\.avod/i, 'prime.png', 'mdi:amazon'],
	['MagentaTV', /magenta/i, 'magenta.svg', 'mdi:television'],
	['WOW', /\bwow\b|sky\.online/i, 'WOW.png', 'mdi:satellite-variant'],
	['Skyfin', /skyfin/i, 'Skyfin.svg', 'mdi:jellyfish'],
	['Jellyfin', /jellyfin|wholphin/i, 'Jellyfin.png', 'mdi:jellyfish'],
	['Spotify', /spotify/i, '', 'mdi:spotify'],
	['YouTube', /youtube/i, '', 'mdi:youtube'],
	['waipu.tv', /waipu|exaring/i, '', 'mdi:television-classic'],
	['Plex', /plex/i, '', 'mdi:plex'],
	['Apple TV', /apple.?tv|apple\.android\.videos/i, '', 'mdi:apple'],
	['Paramount+', /paramount/i, '', 'mdi:movie-open'],
	['Crunchyroll', /crunchyroll/i, '', 'mdi:youtube-tv'],
	['Kodi', /kodi/i, '', 'mdi:kodi']
];

export interface AppInfo {
	name: string;
	logo: string;
	icon: string;
}

export function appOf(attributes: Record<string, any> | undefined): AppInfo | undefined {
	const text = `${attributes?.app_id ?? ''} ${attributes?.app_name ?? ''} ${attributes?.client ?? ''}`;
	const hit = APPS.find(([, match]) => match.test(text));
	if (hit) return { name: hit[0], logo: hit[2], icon: hit[3] };
	const name = String(attributes?.app_name ?? '');
	// Technische Paketnamen wie com.beispiel.app sagen niemandem etwas
	return name && !/^\w+(\.\w+)+$/.test(name) ? { name, logo: '', icon: 'mdi:application' } : undefined;
}

/** Dieselbe App heißt je Gerät anders: `…magentatv.mobile` am Handy, `…magentatv.tv` am Fernseher */
const family = (id: string) => id.toLowerCase().replace(/\.(tv|mobile|livingroom|android|androidtv|firetv)$/, '');

/** Ist diese App gerade offen? Ein ausgeschaltetes Gerät meldet oft noch die letzte. */
export function appRuns(player: { state: string; attributes: Record<string, any> } | undefined, app: string): boolean {
	const open = family(String(player?.attributes.app_id ?? ''));
	return Boolean(app && open && !['off', 'standby', 'unavailable', 'unknown'].includes(player!.state) && open === family(app));
}

export interface Source {
	entity: string;
	kind?: string;
	state?: string;
	attributes?: Record<string, any>;
	last_changed?: string;
}
/** Apps, deren Medienserver selbst meldet, was läuft */
const SERVER_APPS = /skyfin|jellyfin|wholphin/i;
const RANK: Record<string, number> = { playing: 0, buffering: 0, paused: 1, idle: 2, standby: 3, on: 4 };
const OFF = 9;
const rank = (state?: string) => RANK[state ?? ''] ?? OFF;
export const isOff = (state?: string) => !state || ['off', 'unavailable'].includes(state);
/** Ein Verstärker, den HA nicht erreicht, ist nicht aus. Sonst bliebe die Karte leer, obwohl der Fernseher läuft. */
export const receiverOff = (state?: string) => state === 'off' || state === 'standby';

/** Wie viel eine Quelle über sich verrät. Eine offene App oder ein Titel sagt mehr als ein leerer Cast-Empfänger. */
function told({ attributes: a = {} }: Source): number {
	const app = String(a.app_id ?? '');
	const title = String(a.media_title || a.media_series_title || '');
	// Medienserver nennen die App als `client`, auch wenn dort nur ein Fenster offen steht
	const known = APPS.some(([, match]) => match.test(`${app} ${a.app_name ?? ''} ${title ? (a.client ?? '') : ''}`));
	return (title && known ? 200 : 0) + (title ? 100 + Math.min(200, title.length) : 0) + (known ? 450 : app || a.app_name ? 50 : 0) + (known && app.includes('.') ? 120 : 0) + (a.entity_picture ? 10 : 0);
}

/** Quelle, die gerade läuft. Ist alles aus, die eingestellte oder die oberste. */
export function activeSource<T extends Source>(sources: T[], fallback?: string): T | undefined {
	const score = (s: T) => {
		const [base, info] = [rank(s.state), told(s)];
		// Fernseher melden mit offener App oft nur „an“, das zählt mehr als ein leerer Empfänger
		return { s, base: info >= 400 ? Math.min(base, 1) : info >= 100 ? Math.min(base, 1.5) : base, info };
	};
	/** Skyfin steht nach dem Verlassen noch Minuten auf Pause, obwohl am Fernseher längst etwas anderes offen ist */
	const left = (s: T) => {
		const device = String(s.attributes?.device_name ?? '').toLowerCase();
		if (!s.attributes?.client || !device || s.state === 'playing') return false;
		const tv = sources.find((x) => x !== s && String(x.attributes?.friendly_name ?? '').toLowerCase() === device);
		return Boolean(tv && (isOff(tv.state) || (tv.attributes?.app_id && !SERVER_APPS.test(String(tv.attributes.app_id)))));
	};
	const on = sources.filter((s) => rank(s.state) < OFF && !left(s)).map(score);
	on.sort((a, b) => a.base - b.base || b.info - a.info || Number(Boolean(b.s.kind)) - Number(Boolean(a.s.kind)) || Date.parse(b.s.last_changed ?? '') - Date.parse(a.s.last_changed ?? '') || 0);
	return on[0]?.s ?? sources.find((s) => s.entity === fallback) ?? sources[0];
}

interface Player {
	state?: string;
	attributes?: Record<string, any>;
}
/**
 * Der Fernseher verrät bei Skyfin und Jellyfin nur die App. Was läuft, meldet der Medienserver als eigenen Player.
 * Zusammen gehören sie, wenn dessen Gerätename der des Fernsehers ist.
 */
export function companion<T extends Player>(tv: T | undefined, name: string | undefined, all: () => (T | undefined)[]): T | undefined {
	if (!tv || isOff(tv.state) || titleOf(tv.attributes) || !SERVER_APPS.test(String(tv.attributes?.app_id ?? ''))) return undefined;
	const names = [name, tv.attributes?.friendly_name].map((x) => String(x ?? '').toLowerCase()).filter(Boolean);
	const found = all().filter((p) => p && p !== tv && p.attributes?.client && ['playing', 'paused', 'buffering'].includes(p.state ?? '') && titleOf(p.attributes) && names.includes(String(p.attributes?.device_name ?? '').toLowerCase()));
	// Melden zwei Integrationen dasselbe Gerät, weiß die von Skyfin mehr: Radio, Spotify und Podcasts kennt nur sie
	return found.find((p) => 'profile' in p!.attributes! && 'kind' in p!.attributes!) ?? found[0];
}

/** Verstärker, von dem „aus“ abhängt. Ohne Angabe der, zu dem der Lautstärkeregler gehört. */
export function receiverOf(receiver: string | undefined, volume: string | undefined, known: (id: string) => boolean): string | undefined {
	if (receiver) return receiver;
	if (!volume) return undefined;
	const id = volume.startsWith('media_player.') ? volume : `media_player.${volume.split('.')[1]?.replace(/_volume(_db)?$/, '')}`;
	return known(id) ? id : undefined;
}

/** Titel des Films oder Lieds, nie der Name der App */
export function titleOf(a: Record<string, any> | undefined): string {
	let title = String(a?.media_title || a?.media_series_title || a?.media_channel || '').trim();
	// JellyHA schreibt bei Musik „Interpret - Titel“, der Interpret steht schon in der Zeile darunter
	const by = `${a?.media_artist ?? ''} - `;
	if (a?.media_artist && title.length > by.length && title.toLowerCase().startsWith(by.toLowerCase())) title = title.slice(by.length).trim();
	const plain = title.toLowerCase();
	const app = [a?.app_name, a?.app_id, 'android tv', 'unknown', 'none', 'idle', 'home'].map((x) => String(x ?? '').toLowerCase());
	return app.includes(plain) || APPS.some(([name]) => name.toLowerCase() === plain) || /^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(title) ? '' : title;
}

export function runtime(seconds: number): string {
	const [h, m, s] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)];
	return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
}
