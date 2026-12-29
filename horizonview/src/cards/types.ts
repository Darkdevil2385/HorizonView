import type { Component } from 'svelte';
import type { Config } from '$lib/types';
import type { Pick } from './device';

interface FieldBase {
	key: string;
	label: string;
	hint?: string;
	/** erst unter „Weitere Einstellungen“ zeigen */
	advanced?: boolean;
	/** `parent`: bei Einträgen einer Liste die Karte selbst */
	when?: (config: Config, parent?: Config) => boolean;
	/** Eigenes Bedienfeld, das nur das Aussehen bestimmt: lässt sich auf andere Karten übertragen */
	look?: boolean;
}

/** Ein Formularfeld. Aus der Liste je Karte baut der Editor das ganze Fenster. */
export type Field = FieldBase &
	(
		| { type: 'entity' | 'entities'; domains?: string[]; class?: string }
		| { type: 'text'; placeholder?: string; long?: boolean }
		/** hochladen, auswählen oder Adresse. `crop`: rundes Bild, unter diesem Namen steht der Ausschnitt. `from`: welches Bild ohne eigenes zu sehen ist. */
		| { type: 'image'; placeholder?: string; crop?: string; from?: (config: Config) => string | undefined }
		| { type: 'number'; min: number; max: number; /** Was ohne Angabe gilt */ start?: number; step?: number; unit?: string }
		| { type: 'select'; options: [value: string, label: string][] }
		| { type: 'toggle'; on?: boolean }
		| { type: 'icon' | 'color' | 'action' | 'area' | 'view' | 'time' | 'date' }
		/** Mehrere zum Antippen, in der Reihenfolge der Auswahl. `from`: Auswahl hängt vom Gerät ab. `start` gilt ohne Angabe. */
		| { type: 'chips'; options?: [value: string, label: string][]; from?: (config: Config, parent?: Config) => [value: string, label: string][]; start?: string[] | ((config: Config) => string[]); /** Reihenfolge ist egal, keine Zahlen zeigen */ loose?: boolean }
		/** Zustand oder Zahlenbereich zum Antippen, schreibt `is`, `above`, `below`, `not`. `own`: ohne `entity` gilt das Gerät der Karte. `on`: ohne Auswahl zählt „ist an“. `trigger`: löst einmal aus. */
		| { type: 'condition'; own?: boolean; on?: boolean; trigger?: boolean }
		| { type: 'custom'; component: Component<{ config: Config; parent?: Config; change: (fn: (config: Config) => void, key?: string) => void }> }
		/** `say`: Name eines Eintrags in der Liste, sonst Name oder Gerät */
		| { type: 'list'; say?: (item: Config) => string; item: string; fields: Field[]; create?: () => Config }
	);

export type Group = 'Übersicht' | 'Steuern' | 'Medien' | 'Haushalt' | 'Energie' | 'Sicherheit' | 'Freies';

export interface CardDef {
	type: string;
	name: string;
	icon: string;
	help: string;
	group: Group;
	/** weitere Suchwörter */
	words?: string;
	component: Component<{ config: Config }>;
	fields: Field[];
	/** Fenster mit weiteren Werten und Einstellungen, öffnet `app.more(typ, config)` */
	more?: Component<{ config: Config; tab?: string }>;
	/**
	 * Einträge, die auch als einzelne Karten stehen können. `min`: kleinste Breite je Karte in px.
	 * `own`: Die Karte zeichnet das selbst, sonst zeigt `CardView` sie je Eintrag einmal (dann mit `config.one`).
	 */
	entries?: { key: string; min: number; own?: boolean; /** ohne Angabe einzeln */ on?: boolean };
	/** eigenes Bedienfeld über den Feldern */
	editor?: Component<{ config: Config; change: (fn: (config: Config) => void, key?: string) => void }>;
	/** Zeigt ihr Bild gerade selbst im Editor, die Vorschau darüber fällt dann weg */
	stage?: (config: Config) => boolean;
	/** Wie die Karte ihr Gerät findet. Der Editor zeigt dann „Gerät“ zum Auswählen. */
	pick?: Pick;
	/** Startwerte einer neuen Karte, wo möglich gleich mit gefundenen Geräten */
	create?: () => Config;
	/** Passt die Karte zu dieser Entität? Dann mit welchen Startwerten? */
	suggest?: (id: string, domain: string, attributes: Record<string, any>) => Config | undefined;
	/** Hat die Karte gerade nichts zu zeigen und soll dann verschwinden? */
	hidden?: (config: Config) => boolean;
	/** `false`: Karte zeichnet ihren Hintergrund selbst */
	frame?: boolean;
	/** darf schmaler werden als andere, z. B. vier Räume nebeneinander */
	compact?: boolean;
}
