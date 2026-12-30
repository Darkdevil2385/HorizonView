import type { LanguageInfo } from './languages';
import type { AnnounceConfig } from './announce/announce';
import type { AssistConfig } from './assist/assist';
import type { Fx } from './particles/types';
import type { Design, Wall } from './design';
import type { HintConfig } from './hints/find.ts';
import type { Frame } from './frame.ts';
import type { Rule } from './rules.ts';

/** Datenmodell von HorizonView. Gespeichert wird je Dashboard eine JSON-Datei. */

export type ActionType = 'none' | 'toggle' | 'details' | 'service' | 'view' | 'url';

export interface Action {
	type: ActionType;
	entity?: string;
	service?: string;
	target?: Record<string, unknown>;
	data?: Record<string, unknown>;
	view?: string;
	url?: string;
	confirm?: boolean;
}

export type Config = Record<string, any>;

export interface Card {
	id: string;
	type: string;
	config: Config;
	/** Leuchtrahmen und Sichtbarkeit, für jede Karte gleich */
	frame?: Frame;
	/** Eigenes Aussehen, siehe `design.ts` */
	style?: Design;
	/** Platz bei freier Anordnung */
	pos?: Place;
	/** Name auf dem Reiter, wenn die Karte in einem Kartenstapel liegt */
	tab?: string;
	/** Teil einer aufgeteilten Karte: gleiche `id` gehört zusammen, dazu die Einstellungen und der Platz von vorher */
	from?: { id: string; config: Config; pos?: Place };
}

/** Lage und Größe im Raster der freien Anordnung, siehe `layout/free.ts` */
export interface Place {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Column {
	id: string;
	/** Breite im Verhältnis zu den anderen Spalten der Zeile */
	width: number;
	cards: Card[];
}

export interface Row {
	id: string;
	title?: string;
	/** Überschrift klappt den Bereich auf und zu. Anfangs offen, zu oder nur am Handy zu. */
	fold?: 'open' | 'shut' | 'phone';
	columns: Column[];
}

export interface View {
	id: string;
	name: string;
	icon: string;
	/** steht im Menü unter dieser Seite oder Gruppe */
	under?: string;
	/** erst nach der PIN zeigen, siehe `Guard` */
	pin?: boolean;
	/** nicht in der Leiste zeigen, nur über Knöpfe erreichbar */
	hidden?: boolean;
	/** Karten stehen frei nach `pos`. Die Zeilen bleiben erhalten, man kann also zurück. */
	free?: boolean;
	/** Karten auf den ganzen Bildschirm ziehen. Ohne Angabe: ja bei freier Anordnung, sonst nein. */
	fill?: boolean;
	/** Von Hand verschoben: so viele Zeilen hoch war die Seite da. Breiten und Zeilenhöhe bleiben dann stehen, bis „Lücken schließen“ neu verteilt. */
	placed?: number;
	rows: Row[];
}

/** Eintrag im Menü ohne eigene Seite, fasst Seiten zusammen */
export interface MenuGroup {
	id: string;
	name: string;
	icon: string;
}

export interface Look {
	/** `auto`: nach Sonnenstand, `time`: dunkel von `darkFrom` bis `darkTo`, `system`: wie das Gerät */
	mode: 'auto' | 'light' | 'dark' | 'time' | 'system';
	darkFrom?: string;
	darkTo?: string;
	/** `low`: ohne Unschärfe und Bewegung, für schwächere Wandtablets */
	effects: 'full' | 'low';
	/** Farbwelt aus `layout/worlds.ts`, ohne Angabe das Standarddesign */
	world?: string;
	accent?: string;
	dense?: boolean;
	/** Größe aller Inhalte in Prozent, ohne Angabe 90. Gilt nicht am Handy. */
	scale?: number;
	/** Bildschirm, für den das Dashboard eingerichtet ist. Auf anderen wird es im Ganzen gezoomt. */
	screen?: { w: number; h: number; fit: 'auto' | 'whole' | 'width' };
	/** Listen in Karten verkleinern statt rollen. Ohne Angabe: nur mit `screen`. */
	complete?: boolean;
	/** Platz des Menüs, am Handy steht es immer unten */
	nav?: 'left' | 'right' | 'top' | 'bottom';
	/** `false`: nur Symbole im Menü */
	navLabels?: boolean;
	/** Form des Menüs, ohne Angabe eine schwebende Leiste. `open`: schmal, klappt auf, `button`: hinter einem Knopf */
	navForm?: 'edge' | 'pills' | 'open' | 'button';
	navNames?: 'beside';
	/** Kennzeichen der offenen Seite, ohne Angabe ein Kreis */
	navMark?: 'fill' | 'line' | 'text';
	/** in Prozent */
	navSize?: number;
	navAlign?: 'start' | 'end';
	/** Unterpunkte als Fenster oder im Menü, ohne Angabe was besser passt */
	navSub?: 'fly' | 'fold';
	/** Eine Gruppe öffnet gleich ihre erste Seite */
	navJump?: boolean;
	/** weitere Knöpfe im Menü */
	navExtra?: string[];
	navOwn?: { name?: string; icon?: string; action?: Action }[];
	/** Am Handy: nur Symbole oder ein Knopf statt der Leiste */
	navPhone?: 'icons' | 'button';
	/** Fenster in der Mitte oder als Bereich rechts */
	window?: 'center' | 'side';
	/** Wischen wechselt die Seite, ohne Angabe nur am Handy */
	swipe?: 'all' | 'off';
	/** Aussehen aller Karten, eine Karte kann davon abweichen */
	card?: Design;
	wall?: Wall;
	font?: string;
	/** Größte Breite des Inhalts in px, 0 = volle Breite */
	maxWidth?: number;
}

/** Kamera groß zeigen, sobald `entity` auslöst (ohne Bedingung: angeht) */
export interface Popup extends Rule {
	camera?: string;
	name?: string;
	seconds?: number;
	/** Klingelton, leer: keiner */
	sound?: string;
	volume?: number;
	/** So oft, solange das Fenster offen ist */
	times?: number;
}

/** Wandpanel-Automatik. Zeiten in Sekunden, leer = aus. */
export interface Panel {
	home?: number;
	homeView?: string;
	dim?: number;
	/** Bildschirmschoner nach so vielen Sekunden */
	saver?: number;
	photos?: 'own' | 'folder' | 'media';
	/** Lichtpunkte statt Fotos */
	light?: boolean;
	fx?: Fx;
	images?: string[];
	/** Kennung und Name eines Ordners aus den Medien von Home Assistant */
	folder?: string;
	folderName?: string;
	photoSeconds?: number;
	photoFit?: 'whole';
	saverDim?: number;
	saverShow?: string[];
	saverValues?: string[];
	saverPlace?: 'left' | 'center' | 'right';
	/** In dieser Zeit nur eine dunkle Uhr */
	nightFrom?: string;
	nightTo?: string;
	/** Bewegungsmelder: weckt und hält wach */
	wake?: string;
	/** Bildschirm nicht ausgehen lassen */
	awake?: boolean;
	refresh?: string;
	close?: string;
	popups?: Popup[];
}

/** Ein Feld der Schnellsteuerung */
export interface QuickItem {
	entity: string;
	name?: string;
	icon?: string;
	/** `false`: nur an und aus, ohne Regler */
	slider?: boolean;
}
export interface Quick {
	/** `false`: kein Knopf in der Kopfzeile */
	button?: boolean;
	/** `false`: nicht durch Ziehen vom oberen Rand öffnen */
	pull?: boolean;
	/** `false`: Benutzer dürfen sich nichts Eigenes zusammenstellen */
	own?: boolean;
	items?: QuickItem[];
}
/** Kopfzeile. Ohne Angabe wie bisher: Temperaturen, Glocke, Suche und Schnellsteuerung. */
export interface Head {
	show?: string[];
	persons?: string[];
	power?: string;
	soc?: string;
	values?: { entity?: string; name?: string; icon?: string }[];
	/** `false`: ohne Begrüßung und Datum */
	hello?: boolean;
	theme?: boolean;
	/** Knopf für Timer, fehlt: an. Darunter dieselben Angaben wie bei der Timer-Karte. */
	timer?: boolean;
	presets?: { name?: string; minutes?: number; seconds?: number; icon?: string; color?: string }[];
	sound?: string;
	volume?: number;
	ring?: number;
	notify?: string;
	/** Gesprochene Timer, fehlt: zeigen */
	voice?: boolean;
	/** Diese Geräte zählen nicht als offen oder an */
	hide?: string[];
}

export interface Dashboard {
	version: 1;
	id: string;
	name: string;
	/** zählt bei jedem Speichern hoch, verhindert gegenseitiges Überschreiben */
	rev: number;
	look: Look;
	panel?: Panel;
	/** Was HorizonView von selbst meldet */
	hints?: HintConfig;
	/** Fenster mit den wichtigsten Schaltern */
	quick?: Quick;
	/** Was in der Kopfzeile steht */
	header?: Head;
	/** Sprachassistent mit fliegender Gestalt */
	assist?: AssistConfig;
	/** Name in der Begrüßung, leer = angemeldeter Benutzer */
	greeting?: string;
	weather?: string;
	climate?: string;
	views: View[];
	/** Gruppen im Menü, siehe `View.under` */
	groups?: MenuGroup[];
}

/** Tippschutz und PIN, für alle Dashboards. Ohne `on` ändert sich nichts. */
export interface Guard {
	on?: boolean;
	/** Vor dem Schalten nachfragen: Arten von Geräten und einzelne Geräte */
	ask?: string[];
	askFor?: string[];
	/** Vor dem Schalten nach der PIN fragen */
	pin?: string[];
	pinFor?: string[];
	/** Diese Geräte nie */
	free?: string[];
	/** auch beim Schließen, Absperren und Anhalten */
	both?: boolean;
	/** So viele Sekunden gilt eine PIN weiter */
	keep?: number;
	/** PIN zum Bearbeiten */
	edit?: boolean;
	/** Bildschirm nach so vielen Sekunden sperren */
	lock?: number;
	lockButton?: boolean;
	/** Entsperren mit PIN statt durch Halten */
	lockPin?: boolean;
	/** `false`: gesperrt lässt sich auch die Seite nicht wechseln */
	lockPages?: boolean;
	/** nur auf diesen Dashboards, leer = überall */
	dashboards?: string[];
	/** Admins ausnehmen */
	noAdmins?: boolean;
}

export interface Settings {
	guard?: Guard;
	announce?: AnnounceConfig;
	defaultDashboard?: string;
	/** `de`, `en` oder eine weitere, siehe languages.ts */
	language?: string;
	/** Adresse von Home Assistant für den direkten Zugriff ohne Seitenleiste */
	hassUrl?: string;
	/** Beim Bearbeiten nur das Wichtigste zeigen */
	easy?: boolean;
	/** `false`: keine Pollen, Luftwerte und Warnungen von Wetterdiensten holen */
	outside?: boolean;
	/** Gespeichertes Aussehen, in allen Dashboards wählbar */
	templates?: { name: string; style: Design }[];
	/** Dashboard je Benutzer von Home Assistant, Schlüssel ist dessen Kennung. Nur Admins bekommen die Liste. */
	users?: Record<string, Assigned>;
}

/** Bildschirm eines Geräts, auf dem ein Dashboard gezeigt wird */
export interface SeenScreen {
	id: string;
	/** wer dort angemeldet ist */
	user: string;
	dashboard: string;
	w: number;
	h: number;
	at: number;
}

export interface Assigned {
	dashboard: string;
	/** darf trotzdem ein anderes wählen */
	free?: boolean;
}

/** Schlüssel für Bilder und Karten aus dem Internet */
export const KEY_NAMES = ['tmdb', 'fanart', 'igdbId', 'igdbSecret', 'maptiler'] as const;
export type KeyName = (typeof KEY_NAMES)[number];
export type Keys = Partial<Record<KeyName, string>>;
export type KeySources = Partial<Record<KeyName, 'own' | 'old' | 'built-in'>>;

export interface Boot {
	version: string;
	hassUrl?: string;
	hassPort?: string;
	settings: Settings;
	dashboards: Dashboard[];
	/** Dashboard, das diesem Benutzer zugeordnet ist */
	mine?: string;
	/** alte Horizon-Dateien, die unter /share/horizon liegen */
	imports: string[];
	/** eigener Code: Kennung des Stands, leer = keiner */
	code: { js?: string; css?: string };
	/** woher die Schlüssel kommen, nie sie selbst */
	keys: KeySources;
	/** Es gibt eine PIN. Sie selbst verlässt den Server nie. */
	pin?: boolean;
	/** weitere Sprachen neben Deutsch und Englisch */
	languages?: LanguageInfo[];
	/** ohne Anmeldung abgerufen, Dashboards fehlen */
	locked?: boolean;
}
