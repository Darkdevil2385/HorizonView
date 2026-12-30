import { sure } from './guard/sure';
import { ha, Refused } from './ha/ha.svelte';
import type { ChargeAnswer, ChargePlan, Hold } from './charge/charge';
import type { Announced, AnnounceConfig } from './announce/announce';
import type { KioskCommand, Kiosks } from './kiosks';
import type { Done } from './hints/find';
import { domainOf } from './ha/format';
import { setLanguage, t } from './i18n';
import { isGood, nameOfLanguage, type LanguageAnswer, type LanguageInfo } from './languages';
import { copyCard, type Template } from './layout/transfer';
import { findCard } from './layout/tree';
import type { Flow, Scene } from './flows';
import type { LogPlace } from './notices';
import type { Plan } from './shutters';
import type { Timer } from './timers';
import type { WeekPlan } from './week';
import type { Outside } from './outside/outside';
import type { Family, FamilyAnswer, FamilyChange } from './family/family';
import type { Change, SharedAnswer } from './shared/shared';
import type { PageId } from '../editor/settings';
import type { SeenScreen, Assigned, Card, Config, Action, Boot, Dashboard, Guard, KeyName, KeySources, Settings } from './types';

const DEVICE_KEY = 'hv-dashboard';
const MAX_UNDO = 60;

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
	const res = await fetch(`hv/${path}`, {
		method,
		signal,
		cache: 'no-store',
		headers: {
			...(await ha.headers()),
			...(body === undefined || body instanceof Blob ? {} : { 'Content-Type': 'application/json' })
		},
		body: body === undefined || body instanceof Blob ? body : JSON.stringify(body)
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error ? t(data.error) : t('Fehler {n}', { n: res.status }));
	return data as T;
}

export const server = {
	boot: () => request<Boot>('GET', 'boot'),
	save: (d: Dashboard) => request<Dashboard>('PUT', `dashboard/${d.id}`, d),
	rev: (id: string) => request<{ rev: number }>('GET', `dashboard/${id}/rev`),
	remove: (id: string) => request('DELETE', `dashboard/${id}`),
	savePin: (pin: string) => request<{ pin: boolean }>('PUT', 'pin', { pin }),
	checkPin: (pin: string) => request('PUT', 'pin/check', { pin }),
	settings: (s: Settings) => request<Settings>('PUT', 'settings', s),
	versions: (id: string) => request<number[]>('GET', `dashboard/${id}/versions`),
	version: (id: string, time: number) => request<Dashboard>('GET', `dashboard/${id}/versions/${time}`),
	screens: () => request<SeenScreen[]>('GET', 'screens'),
	/** Diesen Bildschirm melden, damit man ihn beim Einrichten auswählen kann */
	seen: (id: string, s: Omit<SeenScreen, 'id' | 'at'>) => request('PUT', `screens/${id}`, s),
	/** Erledigte Hinweise, gemeinsam für alle Geräte */
	done: () => request<Done[]>('GET', 'done'),
	markDone: (id: string, stamp: string) => request<Done[]>('PUT', 'done', { id, stamp }),
	/** Pollen, Luft, UV und Warnungen. Der Server fragt die Wetterdienste, nicht dieses Gerät. */
	outside: () => request<Outside>('GET', 'outside'),
	/** Timer und Zettel, die alle Geräte gemeinsam sehen */
	shared: () => request<SharedAnswer>('GET', 'shared'),
	/** Essensplan, Haken und Punkte. `rev`: diesen Stand kennt das Gerät schon. */
	family: (rev?: number) => request<FamilyAnswer>('GET', `family${rev === undefined ? '' : `?rev=${rev}`}`),
	changeFamily: (change: FamilyChange) => request<Family>('PUT', 'family', change),
	/** Wartet, bis es eine neue Durchsage gibt */
	announced: (after: number | undefined, signal: AbortSignal) => request<Announced>('GET', `announce${after === undefined ? '' : `?after=${after}`}`, undefined, signal),
	announce: (sent: { text: string; to: string[]; by: string; from: string }) => request('PUT', 'announce', sent),
	/** Wandgeräte mit der Kiosk-App */
	kiosks: () => request<Kiosks>('GET', 'kiosk'),
	kioskAccept: (id: string, code: string) => request('PUT', 'kiosk/accept', { id, code }),
	kioskCommand: (id: string, command: KioskCommand, value?: unknown) => request('PUT', `kiosk/${id}`, { command, value }),
	kioskRename: (id: string, name: string) => request('PUT', `kiosk/${id}`, { name }),
	kioskRemove: (id: string) => request('DELETE', `kiosk/${id}`),
	changeShared: (change: Change) => request<SharedAnswer>('PUT', 'shared', change),
	saveTimer: (timer: Timer, name: string, id?: string) => request('PUT', `timers${id ? `/${id}` : ''}`, { timer, name }),
	removeTimer: (id: string) => request('DELETE', `timers/${id}`),
	/** So, wie sie in Home Assistant steht */
	scene: (id: string) => request<unknown>('GET', `scenes/${id}`),
	saveScene: (scene: Scene, id?: string) => request('PUT', `scenes${id ? `/${id}` : ''}`, { scene }),
	saveShutter: (plan: Plan, name: string) => request('PUT', 'shutters', { plan, name }),
	removeShutter: (id: string) => request('DELETE', `shutters/${id}`),
	saveWeek: (plan: WeekPlan, name: string) => request('PUT', 'weeks', { plan, name }),
	removeWeek: (id: string) => request('DELETE', `weeks/${id}`),
	/** Günstig laden */
	charges: () => request<ChargeAnswer>('GET', 'charge'),
	saveCharge: (plan: ChargePlan, on: boolean) => request<ChargeAnswer>('PUT', 'charge', { plan, on }),
	holdCharge: (id: string, hold?: Hold) => request<ChargeAnswer>('PUT', `charge/${id}`, { hold }),
	removeCharge: (id: string) => request<ChargeAnswer>('DELETE', `charge/${id}`),
	saveFlow: (flow: Flow, id?: string) => request('PUT', `flows${id ? `/${id}` : ''}`, { flow }),
	removeOf: (what: 'scenes' | 'flows', id: string) => request('DELETE', `${what}/${id}`),
	code: (name: string, text: string) => request('PUT', `code/${name}`, { text }),
	/** Weitere Sprache mit den im Haus übersetzten Texten */
	language: (code: string) => request<LanguageAnswer>('GET', `language/${code}`),
	saveLanguage: (code: string, name: string, texts: Record<string, string>) => request('PUT', `language/${code}`, { name, texts }),
	removeLanguage: (code: string) => request('DELETE', `language/${code}`),
	saveKey: (name: KeyName, value: string) => request<KeySources>('PUT', 'secrets', { [name]: value }),
	saveMedia: (name: string, image: Blob) => request<{ name: string }>('PUT', `media/${encodeURIComponent(name)}`, image),
	removeMedia: (name: string) => request('DELETE', `media/${encodeURIComponent(name)}`),
	saveImage: (name: string, image: Blob) => request<{ name: string }>('PUT', `images/${encodeURIComponent(name)}`, image),
	removeImage: (name: string) => request('DELETE', `images/${encodeURIComponent(name)}`),
	importFile: (name: string) => request<{ text: string }>('GET', `import/${encodeURIComponent(name)}`)
};

/** Reiter beim Bearbeiten einer Karte */
export type CardTab = 'content' | 'look' | 'when' | 'more';
export type Panel =
	| { kind: 'entity'; id: string }
	/** Fenster einer Karte: mehr Werte und Einstellungen, `tab` öffnet gleich den passenden Teil */
	| { kind: 'more'; type: string; config: Config; tab?: string }
	| { kind: 'card'; id: string; tab?: CardTab }
	| { kind: 'add'; columnId: string }
	/** Ohne `page` die Übersicht. `find`: diese Stelle zeigen, `query`: danach wurde in der Übersicht gesucht */
	| { kind: 'settings'; page?: PageId; find?: string; query?: string; from?: Panel }
	| { kind: 'room'; name: string; ids: string[]; from?: Panel }
	| { kind: 'views' }
	/** Dashboard aussuchen, für alle ohne Einstellungen */
	| { kind: 'dashboards' }
	/** `from`: wo sie geöffnet wurde, dorthin führt „Zurück“ */
	| { kind: 'help'; from?: Panel }
	/** Gerätedatei für den Entwickler, `card`: Art der Karte */
	| { kind: 'report'; card?: string; from?: Panel }
	| { kind: 'notices' }
	/** Protokoll von Home Assistant, `place`: gleich diese Stelle */
	| { kind: 'log'; place?: LogPlace; from?: Panel }
	| { kind: 'search' }
	| { kind: 'announce' }
	/** Schnelltimer */
	| { kind: 'timer' }
	| { kind: 'quick' }
	/** Szenen und Abläufe: Liste, oder gleich eines zum Bearbeiten */
	| { kind: 'flows'; scene?: string; flow?: string; from?: Panel };

class App {
	boot = $state.raw<Boot>();
	dash = $state<Dashboard>();
	list = $state.raw<Dashboard[]>([]);
	settings = $state.raw<Settings>({});
	viewId = $state('');
	editing = $state(false);
	/** Geführter Start für ein weiteres Dashboard */
	setup = $state(false);
	/** Bildschirmschoner sofort zeigen, zum Ausprobieren */
	saver = $state(false);
	/** Bildschirmschoner an oder abgedunkelt: niemand schaut hin */
	resting = $state(false);
	/** Abgedunkelt oder nur die Nachtuhr: Es soll wirklich dunkel bleiben */
	dark = $state(false);
	saving = $state(false);
	dirty = $state(false);
	/** Seitenbereich rechts, auf dem Handy von unten */
	panel = $state.raw<Panel>();
	/** Fehler beim Laden, bevor das Dashboard da ist */
	failed = $state('');
	/** Zuletzt gesucht, solange die Seite offen ist */
	asked = $state('');
	toast = $state.raw<{ text: string; bad?: boolean }>();
	now = $state.raw(new Date());
	/** Zählt hoch, wenn hier ein Termin entstand oder verschwand: Kalender laden dann neu */
	calendarChanged = $state(0);
	private undoStack = $state.raw<string[]>([]);
	private redoStack = $state.raw<string[]>([]);
	private lastChange = { key: '', at: 0 };
	private toastTimer = 0;

	view = $derived(this.dash?.views.find((v) => v.id === this.viewId) ?? this.dash?.views[0]);
	/** Gerät oder Karte in einem Fenster vor dem Dashboard. Beim Bearbeiten bleibt es rechts, damit man die Änderung sieht. */
	modal = $derived(!this.editing && this.dash?.look.window !== 'side' && ['entity', 'more', 'room', 'notices', 'log', 'search', 'announce', 'timer', 'quick', 'flows', 'views', 'dashboards', 'help'].includes(this.panel?.kind ?? ''));
	canUndo = $derived(this.undoStack.length > 0);
	canRedo = $derived(this.redoStack.length > 0);

	constructor() {
		// Uhr auf den Minutenwechsel genau
		const tick = () => {
			this.now = new Date();
			setTimeout(tick, 60_050 - (Date.now() % 60_000));
		};
		setTimeout(tick, 60_050 - (Date.now() % 60_000));
	}

	async start() {
		const boot = await server.boot();
		this.settings = boot.settings;
		await this.useLanguage();
		const demo = new URLSearchParams(location.search).get('demo') === '1';
		// Am eigenen Port gibt der Server die Dashboards erst nach der Anmeldung heraus
		if (boot.locked && !demo) return ha.connect(boot, () => void this.unlock());
		await this.load(boot, demo);
		if (demo) await this.demo();
		else await ha.connect(boot);
	}

	private unlocking = false;
	private async unlock() {
		if (this.unlocking || this.boot) return;
		this.unlocking = true;
		for (let wait = 2000; ; wait = Math.min(30_000, wait * 2)) {
			const boot = await server.boot().catch(() => undefined);
			if (boot && !boot.locked) {
				this.failed = '';
				return this.load(boot);
			}
			this.failed = t('HorizonView konnte deine Anmeldung noch nicht prüfen. Neuer Versuch läuft von selbst.');
			await new Promise((r) => setTimeout(r, wait));
		}
	}

	private async load(boot: Boot, demo = false) {
		this.settings = boot.settings;
		this.list = boot.dashboards;
		// Ganz neu: erst einmal die Sprache des Browsers
		const wish = demo ? new URLSearchParams(location.search).get('lang') : null;
		this.extra = boot.languages ?? [];
		const has = (code: string | null | undefined) => this.languages.find(([id]) => id.toLowerCase() === code?.toLowerCase())?.[0];
		if (has(wish)) this.settings = { ...boot.settings, language: has(wish) };
		else if (!boot.dashboards.length && !boot.settings.language) {
			const first = has(navigator.language) ?? has(navigator.language.split('-')[0]) ?? 'en';
			if (first !== 'de') this.settings = { ...boot.settings, language: first };
		}
		await this.useLanguage();
		const { loadCustom } = await import('./custom.svelte');
		loadCustom(boot.code);
		// Die Vorschau hat ihre eigene PIN und beginnt ohne Tippschutz
		if (demo) return void ((this.settings = { ...this.settings, guard: undefined, announce: undefined }), (this.boot = { ...boot, pin: false }));
		const params = new URLSearchParams(location.search);
		const wanted = [
			params.get('dashboard') ?? params.get('profile'),
			localStorage.getItem(DEVICE_KEY),
			boot.mine,
			this.settings.defaultDashboard
		];
		const pick =
			wanted.map((id) => this.list.find((d) => d.id === id)).find(Boolean) ?? this.list[0];
		if (pick) this.open(pick);
		// Zuletzt, sonst blitzt kurz die Begrüßung für neue Nutzer auf
		this.boot = boot;
	}

	/** Sprache, deren Texte geladen sind */
	language = $state('de');
	/** Zählt hoch, wenn sich Texte derselben Sprache geändert haben */
	words = $state(0);
	/** Weitere Sprachen neben Deutsch und Englisch */
	extra = $state.raw<LanguageInfo[]>([]);
	languages = $derived<[string, string][]>([['de', 'Deutsch'], ['en', 'English'], ...this.extra.map((l): [string, string] => [l.code, l.name])]);
	/** Diese Sprache wird gerade übersetzt, `''`: erst auswählen */
	translating = $state<string>();
	/** Dashboard, das gerade als YAML offen ist */
	yaml = $state<string>();
	/** Übersetztes in der Vorschau, dort speichert der Server nichts */
	demoWords: Record<string, LanguageAnswer> = {};
	async languageFile(code: string): Promise<LanguageAnswer> {
		const own = this.demoWords[code];
		if (own) return own;
		if (this.extra.some((l) => l.code === code)) return server.language(code);
		return { code, name: nameOfLanguage(code), texts: {}, own: {} };
	}
	/** `fresh`: Texte neu holen, auch wenn die Sprache gleich bleibt */
	async useLanguage(fresh = false) {
		let language = this.settings.language ?? 'de';
		if (language === this.language && !fresh) return;
		let words: Record<string, string> | undefined;
		if (language !== 'de') {
			words = (await import('./en')).default;
			if (language !== 'en') {
				const file = await this.languageFile(language).catch(() => undefined);
				// Fehlt ein Text oder stimmen seine Platzhalter nicht, bleibt der englische
				if (file) words = { ...words, ...Object.fromEntries(Object.entries({ ...file.texts, ...file.own }).filter(([key, text]) => isGood(key, text))) };
				else language = 'en';
			}
		}
		setLanguage(language, words);
		if (language === this.language) this.words++;
		document.documentElement.lang = this.language = language;
	}

	async demo() {
		const { demoDashboard } = await import('./ha/demo');
		await ha.startDemo();
		this.list = [];
		this.open(demoDashboard());
		// Für die Bilder im Leitfaden (scripts/guide.mjs), nur in der Vorschau
		const { useCss } = await import('./custom.svelte');
		Object.assign(window, { horizonviewDemo: { app: this, ha, css: (text: string) => useCss(URL.createObjectURL(new Blob([text], { type: 'text/css' }))) } });
	}

	open(d: Dashboard, remember = false) {
		this.dash = structuredClone($state.snapshot(d)) as Dashboard;
		const wanted = decodeURIComponent(location.hash.slice(1));
		this.viewId = (this.dash.views.find((v) => v.id === wanted) ?? this.dash.views[0])?.id ?? '';
		this.undoStack = [];
		this.redoStack = [];
		this.dirty = false;
		if (remember) localStorage.setItem(DEVICE_KEY, d.id);
	}

	go(viewId: string) {
		if (!this.dash?.views.some((v) => v.id === viewId)) return;
		this.viewId = viewId;
		if (['entity', 'more', 'room'].includes(this.panel?.kind ?? '')) this.panel = undefined;
		history.replaceState(null, '', `#${viewId}`);
		document.querySelector('main')?.scrollTo({ top: 0 });
	}

	/** Beim Verschieben an nahen Kanten einrasten. Gilt je Gerät. */
	snap = $state(localStorage.getItem('horizonview-snap') !== 'off');
	setSnap(on: boolean) {
		this.snap = on;
		localStorage.setItem('horizonview-snap', on ? 'on' : 'off');
	}

	/** Beim Bearbeiten: Einstellungen an einer bestimmten Stelle öffnen */
	tune(page: PageId, find?: string) {
		this.panel = { kind: 'settings', page, find };
	}
	/** Freie Fläche angetippt: erst schließen, was offen ist, dann zum Hintergrund */
	tuneWall = () => {
		if (!this.editing) return;
		if (this.panel && this.panel.kind !== 'settings') this.panel = undefined;
		else this.tune('look', 'wall');
	};

	/** Vorschau der Karte im Bereich rechts. Ohne Wahl nur dort, wo er das Dashboard verdeckt. Gilt je Gerät. */
	preview = $state(localStorage.getItem('horizonview-preview') as 'on' | 'off' | null);
	setPreview(on: boolean) {
		this.preview = on ? 'on' : 'off';
		localStorage.setItem('horizonview-preview', this.preview);
	}

	say(text: string, bad = false, ms = bad ? 6000 : 2600) {
		this.toast = { text, bad };
		clearTimeout(this.toastTimer);
		this.toastTimer = window.setTimeout(() => (this.toast = undefined), ms);
	}

	/**
	 * Jede Änderung am Dashboard läuft hier durch, damit sie sich zurücknehmen lässt.
	 * Gleicher `key` kurz hintereinander (z. B. Tippen in einem Feld) zählt als ein Schritt.
	 */
	change(fn: (d: Dashboard) => void, key = '') {
		if (!this.dash) return;
		const now = Date.now();
		if (!key || key !== this.lastChange.key || now - this.lastChange.at > 1500)
			this.undoStack = [...this.undoStack, JSON.stringify(this.dash)].slice(-MAX_UNDO);
		this.lastChange = { key, at: now };
		this.redoStack = [];
		fn(this.dash);
		this.dirty = true;
	}

	/** Zustand vor einer Änderung merken, die eine Bibliothek selbst ausführt (Ziehen) */
	remember(before: string) {
		this.undoStack = [...this.undoStack, before].slice(-MAX_UNDO);
		this.redoStack = [];
		this.lastChange = { key: '', at: 0 };
		this.dirty = true;
	}

	private step(from: 'undoStack' | 'redoStack', to: 'undoStack' | 'redoStack') {
		const next = this[from].at(-1);
		if (!next || !this.dash) return;
		this[to] = [...this[to], JSON.stringify(this.dash)];
		this[from] = this[from].slice(0, -1);
		const rev = this.dash.rev;
		this.dash = { ...JSON.parse(next), rev };
		this.dirty = true;
		if (!this.dash!.views.some((v) => v.id === this.viewId)) this.viewId = this.dash!.views[0]?.id ?? '';
		if (this.panel?.kind === 'card' && !findCard(this.dash!, this.panel.id)) this.panel = undefined;
	}
	undo = () => this.step('undoStack', 'redoStack');
	redo = () => this.step('redoStack', 'undoStack');

	async save(): Promise<boolean> {
		if (!this.dash) return false;
		if (ha.demo) {
			this.say(t('In der Vorschau wird nichts gespeichert'));
			this.dirty = false;
			return true;
		}
		this.saving = true;
		try {
			const saved = await server.save($state.snapshot(this.dash) as Dashboard);
			this.dash.rev = saved.rev;
			this.dirty = false;
			this.list = [...this.list.filter((d) => d.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name));
			this.say(t('Gespeichert'));
			return true;
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		} finally {
			this.saving = false;
		}
	}

	/** Ein Dashboard speichern, das gerade nicht offen ist. Hat ein anderes Gerät es inzwischen geändert, lehnt der Server ab. */
	async saveOther(next: Dashboard): Promise<boolean> {
		const before = this.list.find((d) => d.id === next.id);
		if (!before) return false;
		try {
			const saved = ha.demo ? next : await server.save({ ...next, rev: before.rev });
			this.list = this.list.map((d) => (d.id === saved.id ? saved : d));
			this.shared = [{ before, saved }];
			return true;
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		}
	}
	/** Auf einem anderen Gerät gespeichert: hier von selbst zeigen, sonst sähe das Wandgerät es erst nach dem Neuladen. In einem `$effect` benutzen. */
	follow = () => {
		if (ha.demo) return;
		const look = async () => {
			const idle = () => this.dash && !this.editing && !this.dirty && !this.saving && !this.setup && document.visibilityState === 'visible';
			if (!idle()) return;
			const { id, rev } = this.dash!;
			const now = await server.rev(id).catch(() => undefined);
			if (!now?.rev || now.rev === rev) return;
			const list = await server.boot().then((b) => b.dashboards, () => undefined);
			const next = list?.find((d) => d.id === id);
			// Inzwischen könnte hier jemand angefangen haben zu bearbeiten
			if (!next || !idle() || this.dash!.id !== id || next.rev === this.dash!.rev) return;
			const view = this.viewId;
			this.list = list!;
			this.open(next);
			if (next.views.some((v) => v.id === view)) this.viewId = view;
		};
		const timer = setInterval(look, 20_000);
		document.addEventListener('visibilitychange', look);
		return () => (clearInterval(timer), document.removeEventListener('visibilitychange', look));
	};

	/** Nur, was sich ändert, sonst überschriebe ein altes Fenster die Wahl eines anderen Geräts */
	async saveSettings(patch: Settings, done = ''): Promise<boolean> {
		try {
			this.settings = ha.demo ? { ...this.settings, ...patch } : await server.settings(patch);
			await this.useLanguage();
			if (done) this.say(done);
			return true;
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		}
	}

	/** Nur in der Vorschau, dort gibt es keinen Server dafür */
	demoPin = '';
	async savePin(pin: string) {
		const has = ha.demo ? Boolean((this.demoPin = pin)) : (await server.savePin(pin)).pin;
		if (this.boot) this.boot = { ...this.boot, pin: has };
	}
	private guardTimer = 0;
	/** Gilt hier sofort, gespeichert wird nach einer kleinen Pause */
	setGuard(guard: Guard) {
		this.settings = { ...this.settings, guard };
		clearTimeout(this.guardTimer);
		if (!ha.demo) this.guardTimer = window.setTimeout(() => void server.settings({ guard }).catch((error) => this.say(error.message, true)), 400);
	}

	private announceTimer = 0;
	setAnnounce(announce: AnnounceConfig) {
		this.settings = { ...this.settings, announce };
		clearTimeout(this.announceTimer);
		if (!ha.demo) this.announceTimer = window.setTimeout(() => void server.settings({ announce }).catch((error) => this.say(error.message, true)), 400);
	}

	/** Vorlagen gelten für alle Dashboards. Vorher frisch holen, damit nichts von einem anderen Gerät verloren geht. */
	async saveTemplates(change: (list: Template[]) => Template[], done: string): Promise<boolean> {
		try {
			const now = ha.demo ? this.settings : (await server.boot()).settings;
			const templates = change(now.templates ?? []);
			this.settings = ha.demo ? { ...now, templates } : await server.settings({ templates });
			this.say(done);
			return true;
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		}
	}

	/** Dashboard für einen Benutzer festlegen, `undefined`: darf selbst wählen */
	async assign(user: string, to: Assigned | undefined, done: string): Promise<boolean> {
		try {
			const now = ha.demo ? this.settings : (await server.boot()).settings;
			const users = { ...now.users };
			if (to) users[user] = to;
			else delete users[user];
			return await this.saveSettings({ users }, done);
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		}
	}

	/** Liste der Dashboards neu holen, vielleicht wurde auf einem anderen Gerät etwas geändert */
	async refreshList() {
		if (ha.demo) return;
		try {
			this.list = (await server.boot()).dashboards;
		} catch (error) {
			this.say((error as Error).message, true);
		}
	}
	/** Zuletzt in andere Dashboards übertragen, für „Zurücknehmen“ */
	shared = $state.raw<{ before: Dashboard; saved: Dashboard }[]>([]);
	/** Andere Dashboards ändern und gleich speichern, immer ausgehend vom neuesten Stand */
	async shareTo(changes: { id: string; change: (d: Dashboard) => void }[]): Promise<boolean> {
		const done: typeof this.shared = [];
		try {
			await this.refreshList();
			for (const { id, change } of changes) {
				const before = this.list.find((d) => d.id === id);
				if (!before) continue;
				const next = structuredClone(before);
				change(next);
				const saved = ha.demo ? next : await server.save(next);
				this.list = this.list.map((d) => (d.id === id ? saved : d));
				done.push({ before, saved });
			}
			return done.length > 0;
		} catch (error) {
			this.say((error as Error).message, true);
			return false;
		} finally {
			// Auch wenn es nur teilweise geklappt hat, muss sich das zurücknehmen lassen
			this.shared = done;
		}
	}
	async takeBack() {
		const list = this.shared;
		this.shared = [];
		try {
			for (const { before, saved } of list) {
				const old = { ...before, rev: saved.rev };
				const now = ha.demo ? old : await server.save(old);
				this.list = this.list.map((d) => (d.id === now.id ? now : d));
			}
			this.say(t('Zurückgenommen'));
		} catch (error) {
			this.say((error as Error).message, true);
		}
	}

	/** Karte auf eine andere Seite kopieren. Ein anderes Dashboard wird dafür frisch geholt und gleich gespeichert. */
	async copyTo(card: Card, dashId: string, viewId: string) {
		if (!this.dash) return;
		const source = $state.snapshot(this.dash) as Dashboard;
		const one = $state.snapshot(card) as Card;
		const named = (d: Dashboard) => ({ name: `${d.name} · ${d.views.find((v) => v.id === viewId)?.name}` });
		if (dashId === this.dash.id) {
			this.change((d) => copyCard(one, source, d, viewId));
			return this.say(t('Kopiert nach {name}', named(source)));
		}
		try {
			const list = ha.demo ? this.list : (await server.boot()).dashboards;
			const target = structuredClone(list.find((d) => d.id === dashId));
			if (!target || !copyCard(one, source, target, viewId)) throw new Error(t('Diese Seite gibt es nicht mehr'));
			const saved = ha.demo ? target : await server.save(target);
			this.list = this.list.map((d) => (d.id === dashId ? saved : d));
			this.say(t('Kopiert nach {name}', named(saved)));
		} catch (error) {
			this.say((error as Error).message, true);
		}
	}

	discard() {
		const saved = this.list.find((d) => d.id === this.dash?.id);
		const first = this.undoStack[0];
		const view = this.viewId;
		if (saved) this.open(saved);
		else if (first) this.open(JSON.parse(first));
		if (this.dash?.views.some((v) => v.id === view)) this.viewId = view;
		this.editing = false;
		this.panel = undefined;
	}

	/** Dienst aufrufen, Fehler als Hinweis zeigen statt still zu verschlucken */
	async call(service: string, data?: Record<string, unknown>, target?: Record<string, unknown>) {
		try {
			await ha.call(service, data, target);
			return true;
		} catch (error) {
			if (!(error instanceof Refused)) this.say((error as Error)?.message || t('Das hat nicht geklappt'), true);
			return false;
		}
	}

	details(id: string | undefined) {
		if (id) this.panel = { kind: 'entity', id };
	}

	/** Fenster einer Karte öffnen */
	more(type: string, config: Config, tab?: string) {
		if (!this.editing) this.panel = { kind: 'more', type, config, tab };
	}

	toggle(id: string) {
		const domain = domainOf(id);
		const e = ha.get(id);
		const target = { entity_id: id };
		if (domain === 'scene' || domain === 'script') return this.call(`${domain}.turn_on`, {}, target);
		if (domain === 'button' || domain === 'input_button') return this.call(`${domain}.press`, {}, target);
		if (domain === 'lock')
			return this.call(e?.state === 'locked' ? 'lock.unlock' : 'lock.lock', {}, target);
		if (domain === 'cover') return this.call('cover.toggle', {}, target);
		if (domain === 'vacuum')
			return this.call(e?.state === 'cleaning' ? 'vacuum.return_to_base' : 'vacuum.start', {}, target);
		// Filterlisten von „AdGuard Pro“ lehnt AdGuard auf dem normalen Weg ab
		if (domain === 'switch' && e && id.includes('adguard') && e.attributes.rules_count !== undefined)
			return import('$cards/adguard/change.svelte').then((m) => m.setList(e, e.state !== 'on')).then(() => true);
		return this.call('homeassistant.toggle', {}, target);
	}

	async run(action: Action | undefined, entity?: string) {
		if (!action || action.type === 'none' || this.editing) return;
		if (action.confirm && !sure(t('Wirklich ausführen?'))) return;
		const id = action.entity || entity;
		if (action.type === 'details') this.details(id);
		else if (action.type === 'toggle' && id) await this.toggle(id);
		else if (action.type === 'service' && action.service)
			await this.call(action.service, action.data, action.target);
		else if (action.type === 'view' && action.view) this.go(action.view);
		// Nur Webadressen und eigene Pfade, kein `javascript:`
		else if (action.type === 'url' && /^(https?:\/\/|\/(?!\/))/i.test(action.url ?? ''))
			window.open(action.url, '_blank', 'noopener');
	}
}

export const app = new App();
