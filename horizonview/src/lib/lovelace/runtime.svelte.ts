/**
 * Karten aus den normalen Home-Assistant-Dashboards, auch aus HACS.
 *
 * Lädt HAs eigenes App-Modul in die Seite, ohne die HA-Oberfläche zu starten:
 * 1. Das Modul meldet HAs Elemente an (`ha-card`, `ha-icon`, …) und liefert `loadCardHelpers`.
 * 2. Ein unsichtbares `<home-assistant>`-Element, das nie rendert, baut das vollständige
 *    `hass`-Objekt auf, das Karten erwarten (Übersetzungen, Formatierung, Bereiche, Geräte).
 *    Es nutzt die Verbindung, die HorizonView schon hat.
 * 3. Danach kommen die Ressourcen aus HAs Dashboard-Einstellungen, also die HACS-Karten.
 *
 * Alles passiert erst, wenn die erste Lovelace-Karte gebraucht wird.
 * Punkt 1 und 2 nutzen Interna von HAs Frontend und können sich mit einem HA-Update ändern.
 */
import type { Connection } from 'home-assistant-js-websocket';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';

export type Hass = Record<string, any>;
export type LovelaceConfig = { type: string } & Record<string, any>;
export type LovelaceElement = HTMLElement & Record<string, any>;

export interface LovelaceRuntime {
	createCard(config: LovelaceConfig): LovelaceElement;
	/** Leitet Anfragen von Karten nach HAs Lit-Kontexten weiter */
	provideContext(event: Event): void;
	/** Ressourcen, die nicht geladen werden konnten */
	failed: string[];
}

class Shared {
	hass = $state.raw<Hass>();
}
/** HAs Datenobjekt für die Karten, bei jeder Änderung neu */
export const lovelace = new Shared();

/** Verändern die HA-Oberfläche selbst und haben hier nichts zu tun */
const SKIP = /kiosk-mode|browser[_-]mod|horizon-ha-chrome/i;

let loading: Promise<LovelaceRuntime> | undefined;

export function loadLovelace(): Promise<LovelaceRuntime> {
	loading ??= start().catch((err) => {
		// Beim nächsten Versuch neu anfangen, z. B. nach einem Verbindungsabbruch
		loading = undefined;
		throw err;
	});
	return loading;
}

function timeout<T>(work: Promise<T>, ms: number, message: string): Promise<T> {
	let timer: ReturnType<typeof setTimeout>;
	return Promise.race([
		work,
		new Promise<never>((_, reject) => {
			timer = setTimeout(() => reject(new Error(message)), ms);
		})
	]).finally(() => clearTimeout(timer));
}

const onIngress = () => location.pathname.includes('/api/hassio_ingress/');

export async function appUrl(): Promise<string> {
	// In der Seitenleiste liegt HA auf derselben Adresse
	if (onIngress()) {
		const html = await (await fetch('/')).text();
		const path = html.match(/\/frontend_latest\/app\.[\w-]+\.js/)?.[0];
		if (path) return path;
	}
	const response = await fetch('hv/ha-app');
	if (!response.ok) throw new Error(t('Home Assistant liefert seine Karten-Bausteine nicht.'));
	return (await response.json()).app;
}

async function loadHelpers(): Promise<any> {
	const win = window as any;
	if (!win.loadCardHelpers) {
		await timeout(
			customElements.whenDefined('partial-panel-resolver'),
			15000,
			t('Home Assistants Karten-Bausteine starten nicht.')
		);
		const resolver = document.createElement('partial-panel-resolver') as LovelaceElement;
		const panels = [{ url_path: 'tmp', component_name: 'lovelace' }];
		resolver.hass = { panels };
		let options = resolver._getRoutes?.(panels);
		if (!options) {
			resolver._updateRoutes?.();
			options = resolver.routerOptions;
		}
		await options?.routes?.tmp?.load?.();
	}
	if (!win.loadCardHelpers) {
		throw new Error(t('Diese Home-Assistant-Version stellt die Karten-Helfer anders bereit.'));
	}
	return win.loadCardHelpers();
}

/** Dieselbe Verbindung, aber HAs Element darf sie weder anhalten noch die Seite neu laden */
function sharedConnection(conn: Connection): Connection {
	return new Proxy(conn, {
		get(target, key) {
			if (key === 'suspend' || key === 'suspendReconnectUntil' || key === 'close') return () => {};
			if (key === 'addEventListener') {
				return (type: string, callback: any) => {
					if (type !== 'reconnect-error') target.addEventListener(type as any, callback);
				};
			}
			const value = Reflect.get(target, key, target);
			return typeof value === 'function' ? value.bind(target) : value;
		},
		set: (target, key, value) => Reflect.set(target, key, value, target)
	});
}

const isDark = () => !document.documentElement.classList.contains('light');

/** Eigene Farben, die theme.css als einfache rgba-Werte weiterreicht */
const COLORS = ['fg', 'dim', 'line', 'accent', 'rail', 'box', 'bad', 'warn', 'good'];
let colorSheet: HTMLStyleElement | undefined;

/** Diagramme zeichnen auf ein Canvas und verstehen kein color-mix() */
function publishColors() {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!context) return;
	const root = getComputedStyle(document.documentElement);
	const rules = COLORS.map((name) => {
		const color = root.getPropertyValue(`--${name}`).trim();
		if (!color) return '';
		context.clearRect(0, 0, 1, 1);
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);
		const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
		return `--ha-${name}: rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))});`;
	});
	const css = `:root { ${rules.join(' ')} }`;
	colorSheet ??= document.head.appendChild(document.createElement('style'));
	if (colorSheet.textContent !== css) colorSheet.textContent = css;
}

/** Bei Hell und Dunkel Farben und `hass.themes` nachziehen */
function followTheme(root: LovelaceElement) {
	let frame = 0;
	publishColors();
	new MutationObserver(() => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			publishColors();
			if (root.hass?.themes) root._updateHass({ themes: root.hass.themes });
		});
	}).observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['style', 'class']
	});
}

function startHass(conn: Connection): Promise<LovelaceElement> {
	const root = document.createElement('home-assistant') as LovelaceElement;
	if (typeof root.initializeHass !== 'function' || typeof root._updateHass !== 'function') {
		throw new Error(t('Diese Home-Assistant-Version baut ihre Daten für Karten anders auf.'));
	}

	// Die Farben kommen von HorizonView
	root._applyTheme = () => {};
	// Keine HA-Oberfläche aufbauen
	root.shouldUpdate = () => false;
	root.hidden = true;

	const READY = ['states', 'config', 'user', 'services', 'entities', 'devices', 'areas'];
	const FORMAT = ['localize', 'locale', 'config', 'entities', 'devices', 'areas', 'floors'];

	return timeout(
		new Promise<LovelaceElement>((resolve) => {
			const update = root._updateHass.bind(root);
			let queued = false;

			const publish = () => {
				queued = false;
				const hass = root.hass;
				if (!hass || READY.some((key) => !hass[key])) return;
				const own: Hass = { ...hass };
				// Auch Karten aus HACS fragen nach, wenn der Tippschutz an ist
				if (typeof hass.callService === 'function')
					own.callService = async (domain: string, service: string, data?: Record<string, unknown>, target?: Record<string, unknown>, ...rest: unknown[]) =>
						!ha.guard || (await ha.guard(`${domain}.${service}`, data, target)) ? hass.callService(domain, service, data, target, ...rest) : { context: { id: '' } };
				lovelace.hass = own;
				resolve(root);
			};

			root._updateHass = (change: Hass) => {
				// Den Namen trägt sonst _applyTheme ein; card-mod wartet darauf
				if (change.themes)
					change = {
						...change,
						themes: { ...change.themes, theme: 'default', darkMode: isDark() }
					};
				update(change);
				// Läuft sonst über den Render-Zyklus, den es ohne Anzeige nicht gibt
				if (FORMAT.some((key) => key in change)) root._updateFormatFunctions?.();
				if (!queued) {
					queued = true;
					requestAnimationFrame(publish);
				}
			};

			// Beim Start hängt das Element Wächter an Seite und Fenster (Fehler an HA melden,
			// Verbindung im Hintergrund trennen). Die gehören zur HA-Oberfläche, nicht hierher.
			const add = EventTarget.prototype.addEventListener;
			const skip = function (this: EventTarget, ...args: any[]) {
				if (this === window || this === document || this == null) return;
				(add as any).apply(this, args);
			};
			EventTarget.prototype.addEventListener = skip as any;
			try {
				root.initializeHass((conn as any).options?.auth, sharedConnection(conn));
				// card-mod und andere Karten suchen das Element in der Seite
				document.body.appendChild(root);
				followTheme(root);
			} finally {
				EventTarget.prototype.addEventListener = add;
			}
		}),
		20000,
		t('Home Assistant antwortet nicht vollständig.')
	);
}

/** Pfade, die der eigene Port unter derselben Adresse an HA weitergibt (server/proxy.ts) */
const PROXIED = /^\/(local|frontend_latest|static|hacsfiles)\//;

function resourceUrl(url: string): string {
	// Ressourcen eigener Integrationen, z. B. /meine_integration/karte.js
	const path = onIngress() || !url.startsWith('/') || PROXIED.test(url) ? url : `/hv-ha${url}`;
	return new URL(path, location.origin).href;
}

async function loadResource(resource: { url: string; type: string }) {
	const { type } = resource;
	const url = resourceUrl(resource.url);
	if (type === 'css') {
		const link = document.createElement('link');
		link.rel = 'stylesheet';
		link.href = url;
		document.head.appendChild(link);
	} else if (type === 'js') {
		await new Promise<void>((resolve, reject) => {
			const script = document.createElement('script');
			script.src = url;
			script.onload = () => resolve();
			script.onerror = () => reject(new Error(url));
			document.head.appendChild(script);
		});
	} else {
		await import(/* @vite-ignore */ url);
	}
}

async function start(): Promise<LovelaceRuntime> {
	if (ha.demo) throw new Error(t('In der Vorschau gibt es keine Karten aus Home Assistant.'));
	await timeout(ha.ready(), 30000, t('Keine Verbindung zu Home Assistant.'));
	const conn = ha.connection!;

	await import(/* @vite-ignore */ new URL(await appUrl(), location.origin).href);
	const helpers = await loadHelpers();
	const root = await startHass(conn);

	const failed: string[] = [];
	const resources = await conn
		.sendMessagePromise<{ url: string; type: string }[]>({ type: 'lovelace/resources' })
		.catch(() => []);
	await Promise.all(
		resources
			.filter((resource) => !SKIP.test(resource.url))
			.map((resource) =>
				timeout(loadResource(resource), 15000, resource.url).catch((err) => {
					console.warn('Lovelace-Ressource nicht geladen:', resource.url, err);
					failed.push(resource.url);
				})
			)
	);

	guardNavigation();

	return {
		failed,
		createCard(config) {
			// HAs eigene Hülle um jede Karte. card-mod setzt dort an.
			if (!customElements.get('hui-card')) return helpers.createCardElement(config);
			const card = document.createElement('hui-card') as LovelaceElement;
			card.hass = lovelace.hass;
			card.config = config;
			card.load?.();
			return card;
		},
		provideContext(event) {
			const { context, contextTarget, callback, subscribe } = event as any;
			const forwarded = Object.assign(new Event('context-request'), {
				context,
				contextTarget: contextTarget ?? event.composedPath()[0],
				callback,
				subscribe
			});
			root.dispatchEvent(forwarded);
		}
	};
}

/** Karten, die selbst die Adresse ändern, sollen HorizonView nicht auf eine HA-Adresse schicken */
function guardNavigation() {
	const home = location.href;
	window.addEventListener('location-changed', () => {
		if (new URL(home).pathname === location.pathname) return;
		const path = location.pathname;
		history.replaceState(history.state, '', home);
		window.dispatchEvent(new CustomEvent('hv-lovelace-navigate', { detail: path }));
	});
}

/* ---------- Kartenliste ---------- */

const BUILT_IN: [type: string, name: string][] = [
	['tile', 'Kachel'],
	['entities', 'Entitäten'],
	['button', 'Schaltfläche'],
	['glance', 'Übersicht'],
	['gauge', 'Messanzeige'],
	['thermostat', 'Thermostat'],
	['light', 'Licht'],
	['media-control', 'Mediensteuerung'],
	['weather-forecast', 'Wettervorhersage'],
	['history-graph', 'Verlaufsdiagramm'],
	['statistics-graph', 'Statistikdiagramm'],
	['sensor', 'Sensor'],
	['calendar', 'Kalender'],
	['logbook', 'Logbuch'],
	['todo-list', 'To-do-Liste'],
	['markdown', 'Markdown']
];

export interface LovelaceCardInfo {
	type: string;
	name: string;
	description?: string;
}

/** Installierte eigene Karten (melden sich in `window.customCards` an), danach HAs eigene */
export function listLovelaceCards(): LovelaceCardInfo[] {
	const registered = (window as any).customCards;
	const custom: LovelaceCardInfo[] = (Array.isArray(registered) ? registered : [])
		.filter((card) => typeof card?.type === 'string')
		.map((card) => ({
			type: `custom:${card.type.replace(/^custom:/, '')}`,
			name: String(card.name || card.type),
			description: card.description ? String(card.description) : undefined
		}));
	const seen = new Set<string>();
	return [...custom, ...BUILT_IN.map(([type, name]) => ({ type, name: `${t(name)} (HA)` }))].filter(
		(card) => !seen.has(card.type) && !!seen.add(card.type)
	);
}

export function cardClass(type: string): any {
	const tag = type.startsWith('custom:') ? type.slice(7) : `hui-${type}-card`;
	return customElements.get(tag);
}

/** Startwerte, die die Karte selbst vorschlägt */
export async function stubConfig(runtime: LovelaceRuntime, type: string): Promise<LovelaceConfig> {
	const hass = lovelace.hass;
	// Eingebaute Karten laden ihren Code erst beim ersten Anlegen
	if (!cardClass(type) && !type.startsWith('custom:')) {
		runtime.createCard({ type });
		await timeout(customElements.whenDefined(`hui-${type}-card`), 8000, type).catch(() => {});
	}
	const ids = Object.keys(hass?.states ?? {});
	try {
		const stub = await cardClass(type)?.getStubConfig?.(hass, ids, ids);
		return { ...(stub ?? {}), type };
	} catch {
		return { type };
	}
}
