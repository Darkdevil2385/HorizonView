import {
	createConnection,
	ERR_INVALID_AUTH,
	getAuth,
	subscribeEntities,
	type Auth,
	type AuthData,
	type Connection,
	type HassEntities,
	type HassEntity
} from 'home-assistant-js-websocket';
import { SvelteMap } from 'svelte/reactivity';
import { t } from '$lib/i18n';
import type { Boot } from '$lib/types';
import { asText } from './format';

export interface Backend {
	send<T = any>(message: Record<string, unknown>): Promise<T>;
	/** Liefert eine Funktion zum Abmelden. `once`: nach einem Verbindungsabbruch nicht von selbst wiederholen */
	subscribe<T = any>(message: Record<string, unknown>, onData: (data: T) => void, once?: boolean): Promise<() => void>;
}

export interface Area {
	area_id: string;
	name: string;
	icon?: string | null;
	picture?: string | null;
	temperature_entity_id?: string | null;
	humidity_entity_id?: string | null;
	floor_id?: string | null;
}

export interface EntityEntry {
	entity_id: string;
	area_id?: string | null;
	device_id?: string | null;
	/** feste Kennung aus der Integration, ändert sich nie */
	unique_id?: string;
	platform?: string;
	/** Eintrag der Integration, gleich für alle Geräte, die sie anlegt */
	config_entry_id?: string | null;
	hidden_by?: string | null;
	disabled_by?: string | null;
	entity_category?: string | null;
	/** fester Schlüssel der Integration, in jeder Sprache gleich */
	translation_key?: string | null;
	original_name?: string | null;
	options?: Record<string, any> | null;
}

export interface DeviceEntry {
	id: string;
	area_id?: string | null;
	name?: string | null;
	name_by_user?: string | null;
	manufacturer?: string | null;
	model?: string | null;
}

export interface Notice {
	notification_id: string;
	title?: string | null;
	message: string;
	created_at?: string;
}

type ChangeListener = (id: string, before: HassEntity | undefined, after: HassEntity) => void;

const STORAGE = 'hv-auth';
const readTokens = () => {
	try {
		return JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as AuthData | null;
	} catch {
		return null;
	}
};

/** Anmeldung der umgebenden HA-Seite: gleiche Adresse, gleicher Benutzer, gleiche Rechte */
async function parentAuth(): Promise<Auth | undefined> {
	try {
		if (window.parent === window) return undefined;
		const parent = window.parent as any;
		const waiting = Promise.resolve(parent.hassConnection).then((c: any) => c?.auth as Auth);
		const timeout = new Promise<undefined>((r) => setTimeout(r, 5000));
		return (
			parent.document?.querySelector('home-assistant')?.hass?.auth ??
			(await Promise.race([waiting, timeout]))
		);
	} catch {
		// In eine fremde Seite eingebettet: kein Zugriff auf deren Anmeldung
		return undefined;
	}
}

/** Home Assistant schickt `null`, wenn ein Gerät etwas nicht kennt, z. B. ein Klimagerät ohne Fühler. Hier fehlt es dann einfach. */
export function filled(e: HassEntity): HassEntity {
	const all = Object.entries(e.attributes ?? {});
	return e.attributes && all.every(([, v]) => v !== null) ? e : { ...e, attributes: Object.fromEntries(all.filter(([, v]) => v !== null)) };
}

class HomeAssistant {
	/** Jede Entität ist einzeln beobachtbar: eine Karte zeichnet nur neu, wenn ihre sich ändert */
	private entities = new SvelteMap<string, HassEntity>();
	status = $state<'connecting' | 'ready' | 'lost' | 'denied' | 'sidebar'>('connecting');
	userName = $state('');
	userId = $state('');
	isAdmin = $state(false);
	demo = $state(false);
	notices = $state.raw<Notice[]>([]);
	areas = $state.raw<Area[]>([]);
	/** Raum je Entität, eigene Zuordnung vor der des Geräts */
	registry = $state.raw<Map<string, EntityEntry>>(new Map());
	devices = $state.raw<Map<string, DeviceEntry>>(new Map());
	/** Einstellungen des Energie-Dashboards von Home Assistant, leer ohne eins */
	energy = $state.raw<Record<string, any> | undefined>();
	/** Grundadresse für Bilder. Leer: Horizon und HA liegen auf derselben Adresse */
	base = '';
	/** Offene Verbindung, für eingebettete Karten aus HA */
	connection?: Connection;
	private backend?: Backend;
	private auth?: Auth;
	private readyWaiters: (() => void)[] = [];

	get(id: string | undefined | null): HassEntity | undefined {
		return id ? this.entities.get(id) : undefined;
	}

	/** Letzter Stand, bevor ein Gerät nicht mehr erreichbar war */
	private lost = new Map<string, { entity: HassEntity; at: number }>();
	before(id: string | undefined | null): { entity: HassEntity; at: number } | undefined {
		return id ? this.lost.get(id) : undefined;
	}

	/** Sind schon Geräte da? */
	get loaded(): boolean {
		return this.entities.size > 0;
	}

	/** Alle Entitäten. Nur in Auswahllisten benutzen, ändert sich bei jeder Zustandsänderung. */
	all(): HassEntity[] {
		return [...this.entities.values()];
	}

	ids(): string[] {
		return [...this.entities.keys()];
	}

	/** Zahl eines Sensors oder undefined */
	num(id: string | undefined | null): number | undefined {
		const value = Number.parseFloat(this.get(id)?.state ?? '');
		return Number.isFinite(value) ? value : undefined;
	}

	/** Leistung immer in Watt */
	watts(id: string | undefined | null): number | undefined {
		const value = this.num(id);
		if (value === undefined) return undefined;
		const unit = String(this.get(id)?.attributes.unit_of_measurement ?? '');
		return unit === 'kW' ? value * 1000 : unit === 'MW' ? value * 1e6 : value;
	}

	url(path: string | undefined | null): string | undefined {
		if (!path) return undefined;
		// Hochgeladenes liegt bei HorizonView selbst. Vollständig, sonst suchte es ein Stylesheet neben sich.
		if (path.startsWith('hv/')) return new URL(path, document.baseURI).href;
		return path.startsWith('/') && !path.startsWith('//') ? this.base + path : path;
	}

	area(id: string): string | undefined {
		return this.registry.get(id)?.area_id ?? undefined;
	}

	ready(): Promise<void> {
		if (this.status === 'ready') return Promise.resolve();
		return new Promise((resolve) => this.readyWaiters.push(resolve));
	}

	async send<T = any>(message: Record<string, unknown>): Promise<T> {
		await this.ready();
		return this.backend!.send<T>(message);
	}

	/** Ton vom Mikrofon über die offene Verbindung */
	sendAudio(data: Uint8Array) {
		const socket = this.connection?.socket;
		if (socket?.readyState === WebSocket.OPEN) socket.send(data as Uint8Array<ArrayBuffer>);
	}

	/** Dauerhafte Abfrage. Die Rückgabe beendet sie, auch wenn sie noch gar nicht läuft. Mit `onError` kümmert sich der Aufrufer selbst um Fehler und Wiederholung. */
	subscribe<T = any>(message: Record<string, unknown>, onData: (data: T) => void, onError?: (error: any) => void): () => void {
		let stop: (() => void) | undefined;
		let stopped = false;
		this.ready()
			.then(() => (stopped ? undefined : this.backend!.subscribe<T>(message, onData, Boolean(onError))))
			.then((end) => {
				if (stopped) end?.();
				else stop = end;
			})
			.catch((error) => (onError ? onError(error) : console.warn('Abfrage nicht möglich:', message.type, error)));
		return () => {
			stopped = true;
			stop?.();
		};
	}

	async call(
		service: string,
		data: Record<string, unknown> = {},
		target?: Record<string, unknown>,
		withResponse = false
	): Promise<any> {
		if (this.guard && !(await this.guard(service, data, target))) throw new Refused();
		return this.quiet(service, data, target, withResponse);
	}
	/** Entscheidet über jeden Aufruf, siehe `guard/guard.svelte.ts` */
	guard?: (service: string, data?: Record<string, unknown>, target?: Record<string, unknown>) => Promise<boolean>;

	/** Ohne Nachfrage. Nur für Werte, die HorizonView im Hintergrund holt. */
	async quiet(service: string, data: Record<string, unknown> = {}, target?: Record<string, unknown>, withResponse = false): Promise<any> {
		const dot = service.indexOf('.');
		if (dot < 1) throw new Error(`Unbekannte Aktion „${service}“`);
		return this.send({
			type: 'call_service',
			domain: service.slice(0, dot),
			service: service.slice(dot + 1),
			service_data: data,
			...(target ? { target } : {}),
			...(withResponse ? { return_response: true } : {})
		});
	}

	/** Anmeldung für den eigenen Server */
	async token(): Promise<string> {
		if (this.auth?.expired) await this.auth.refreshAccessToken().catch(() => {});
		return this.auth?.accessToken ?? '';
	}

	/** Kopfzeilen für Anfragen an den eigenen Server */
	async headers(): Promise<Record<string, string>> {
		return { 'x-hv': '1', 'x-hv-token': await this.token() };
	}

	/** Meldet jede einzelne Änderung, auch wenn sich ein Zustand schneller ändert, als gezeichnet wird */
	private changeListeners = new Set<ChangeListener>();
	onChange(listener: ChangeListener): () => void {
		this.changeListeners.add(listener);
		return () => this.changeListeners.delete(listener);
	}

	/** So kam jede Entität zuletzt an, um Änderungen zu erkennen */
	private came = new Map<string, HassEntity>();
	update(next: HassEntities) {
		for (const id in next) {
			if (this.came.get(id) === next[id]) continue;
			this.came.set(id, next[id]);
			const before = this.entities.get(id);
			const after = filled(next[id]);
			if (after.state === 'unavailable' && before && before.state !== 'unavailable') this.lost.set(id, { entity: before, at: Date.now() });
			this.entities.set(id, after);
			for (const listener of this.changeListeners) listener(id, before, after);
		}
		for (const id of this.entities.keys()) if (!next[id]) (this.entities.delete(id), this.came.delete(id));
	}

	async startDemo() {
		const { DemoBackend } = await import('./demo');
		const demo = new DemoBackend((states) => this.update(states));
		this.demo = true;
		this.isAdmin = true;
		this.userName = 'Alex';
		this.userId = '1';
		await this.use(demo);
		this.watchNotices();
	}

	private async use(backend: Backend) {
		this.backend = backend;
		this.status = 'ready';
		for (const go of this.readyWaiters.splice(0)) go();
		await this.loadRegistry();
	}

	/** `signedIn` läuft, sobald Home Assistant die Anmeldung angenommen hat */
	async connect(boot: Boot, signedIn?: () => void) {
		const onIngress = location.pathname.includes('/api/hassio_ingress/');
		try {
			let auth = await parentAuth();
			if (!auth && onIngress) {
				// HA lehnt die Rückkehr von der Anmeldeseite auf eine Ingress-Adresse ab
				this.status = 'sidebar';
				return;
			}
			if (!auth) {
				const hassUrl =
					boot.settings.hassUrl ||
					boot.hassUrl ||
					`${location.protocol}//${location.hostname}:${boot.hassPort || 8123}`;
				auth = await getAuth({
					hassUrl,
					clientId: `${location.origin}/`,
					redirectUrl: location.origin + location.pathname + location.search,
					loadTokens: async () => readTokens(),
					saveTokens: (tokens) => localStorage.setItem(STORAGE, JSON.stringify(tokens))
				});
				this.base = hassUrl.replace(/\/$/, '');
			}
			this.auth = auth;
			const conn = await createConnection({ auth, setupRetry: -1 });
			this.connection = conn;
			signedIn?.();
			if (new URLSearchParams(location.search).has('auth_callback')) {
				const url = new URL(location.href);
				for (const key of ['auth_callback', 'code', 'state', 'storeToken']) url.searchParams.delete(key);
				history.replaceState(null, '', url);
			}
			conn.addEventListener('disconnected', () => (this.status = 'lost'));
			conn.addEventListener('ready', () => (this.status = 'ready'));
			conn.addEventListener('reconnect-error', () => (this.status = 'denied'));
			const first = new Promise<void>((resolve) =>
				subscribeEntities(conn, (states) => {
					this.update(states);
					resolve();
				})
			);
			const user = await conn.sendMessagePromise<{ id: string; name: string; is_admin: boolean }>({
				type: 'auth/current_user'
			});
			this.userName = user.name;
			this.userId = user.id;
			this.isAdmin = user.is_admin;
			await first;
			await this.use({
				send: (message) => conn.sendMessagePromise(message as never),
				subscribe: (message, onData, once) => conn.subscribeMessage(onData, message as never, { resubscribe: !once })
			});
			this.watchNotices();
		} catch (error) {
			if (error === ERR_INVALID_AUTH) {
				localStorage.removeItem(STORAGE);
				this.status = 'denied';
				return;
			}
			console.error('Verbindung fehlgeschlagen', error);
			this.status = 'lost';
			setTimeout(() => this.connect(boot, signedIn), 5000);
		}
	}

	/** Ohne eingerichtetes Energie-Dashboard antwortet Home Assistant mit einem Fehler */
	async loadEnergy() {
		this.energy = await this.send<Record<string, any>>({ type: 'energy/get_prefs' }).catch(() => undefined);
		return this.energy;
	}

	private async loadRegistry() {
		try {
			const [areas, entities, found] = await Promise.all([
				this.send<Area[]>({ type: 'config/area_registry/list' }),
				this.send<EntityEntry[]>({ type: 'config/entity_registry/list' }),
				this.send<DeviceEntry[]>({ type: 'config/device_registry/list' }),
				this.loadEnergy()
			]);
			const devices = found.map((d) => asText(d, ['name', 'name_by_user', 'manufacturer', 'model']));
			const rooms = new Map(devices.map((d) => [d.id, d.area_id]));
			this.areas = areas;
			this.devices = new Map(devices.map((d) => [d.id, d]));
			this.registry = new Map(
				entities.map((e) => [
					e.entity_id,
					{ ...asText(e, ['unique_id', 'translation_key', 'original_name']), area_id: e.area_id ?? rooms.get(e.device_id ?? '') ?? null }
				])
			);
		} catch (error) {
			console.warn('Räume konnten nicht gelesen werden', error);
		}
	}

	private watchNotices() {
		let current: Record<string, Notice> = {};
		this.subscribe<{ type: string; notifications: Record<string, Notice> }>(
			{ type: 'persistent_notification/subscribe' },
			({ type, notifications }) => {
				if (type === 'current') current = notifications;
				else if (type === 'removed')
					current = Object.fromEntries(Object.entries(current).filter(([id]) => !notifications[id]));
				else current = { ...current, ...notifications };
				this.notices = Object.values(current);
			}
		);
	}
}

/** Abgelehnt beim Nachfragen: kein Fehler, nur ein Nein */
export class Refused extends Error {
	constructor() {
		super(t('Abgebrochen'));
	}
}

export const ha = new HomeAssistant();
