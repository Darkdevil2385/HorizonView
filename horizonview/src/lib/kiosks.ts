/** Wandgeräte mit der Kiosk-App, wie sie der Server dem Browser zeigt */
export interface KioskScreen {
	/** Minuten ohne Berührung, 0: nie */
	off: number;
	brightness: number;
	night: { on: boolean; from: string; to: string; off: number; brightness: number };
}
export interface KioskState {
	on?: boolean;
	full?: boolean;
	volume?: number;
	muted?: boolean;
	/** Gewählter Tonausgang und alle, die das Gerät kennt (ab App 0.3.2) */
	output?: string;
	outputs?: { id: string; name: string }[];
	keyboard?: 'touch' | 'always' | 'off';
	screen?: KioskScreen;
	/** Welche Wege das Gerät gefunden hat, leer heißt: geht dort nicht */
	ways?: { screen?: string; light?: string; sound?: string };
	/** Was beim letzten Update schiefging */
	trouble?: string;
}
export interface Kiosk {
	id: string;
	name: string;
	version: string;
	online: boolean;
	/** Zuletzt gemeldet */
	seen: number;
	state: KioskState;
}
export interface Kiosks {
	kiosks: Kiosk[];
	/** Warten auf ihren Code */
	pending: { id: string; name: string; at: number }[];
	/** Fassung der App, die in diesem Add-on steckt */
	app?: string;
	/** Eigener Port des Add-ons, falls eingetragen */
	port?: number;
}
/** Befehle, die ein Gerät annimmt. Es prüft jeden Wert noch einmal selbst. */
export const KIOSK_COMMANDS = ['screen', 'volume', 'mute', 'output', 'tone', 'keyboard', 'sleep', 'wake', 'full', 'reload', 'restart', 'update'] as const;
export type KioskCommand = (typeof KIOSK_COMMANDS)[number];
