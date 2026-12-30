/** Sprachassistent auf dem Dashboard: gemeinsame Regeln ohne Browser, damit sie sich einzeln testen lassen */
import { THEMES } from '$lib/particles/types';
import type { Animal } from './animals';

export interface AssistConfig {
	on?: boolean;
	/** Assistent aus Home Assistant, leer: der bevorzugte */
	pipeline?: string;
	name?: string;
	/** Was am Ziel aus dem Lichtschweif entsteht, leer: Katze. `ring`: nur der Knopf */
	form?: Animal | 'image' | 'ring';
	/** Eigenes Bild als Gestalt, `cut`: dasselbe freigestellt */
	image?: string;
	cut?: string;
	/** leer: Bild mit Leuchten, `light`: nur Lichtpunkte */
	look?: 'light';
	mirror?: boolean;
	/** Prozent der Höhe über der Kante, negativ: davor */
	lift?: number;
	/** leer: immer unterwegs, `sometimes`: ab und zu, `called`: kommt nur, wenn man sie ruft */
	fly?: 'sometimes' | 'called';
	/** Minuten zwischen zwei Flügen */
	every?: number;
	size?: number;
	speed?: number;
	light?: number;
	/** Name einer Farbvorlage, `own` nimmt `color` */
	palette?: string;
	color?: string;
	/** Auch über den Bildschirmschoner */
	saver?: boolean;
	/** Ecke für Knopf und Fenster, `none`: kein eigener Knopf */
	place?: 'left' | 'none';
	/** leer: von selbst, `here`: Mikrofon dieses Geräts, `device`: Sprachgerät */
	ear?: 'here' | 'device';
	satellite?: string;
	/** Beim Öffnen gleich zuhören */
	listen?: boolean;
	/** leer: wenn man gesprochen hat */
	speak?: 'always' | 'never';
	volume?: number;
	/** Nach einer Rückfrage gleich weiter zuhören */
	again?: boolean;
	phrases?: { text?: string }[];
	/** Sekunden bis zum Schließen, 0: nie */
	close?: number;
}
export const CLOSE = 90;
export const MAX_ASK = 1000;

export interface Pipeline {
	id: string;
	name: string;
	language?: string;
	stt_engine?: string | null;
	tts_engine?: string | null;
}
export interface Line {
	id: number;
	who: 'me' | 'it';
	text: string;
	bad?: boolean;
	/** Antwort kommt noch */
	open?: boolean;
}
export interface PipelineEvent {
	type: string;
	data?: any;
}

/** Für die Anzeige ohne Zeichen zum Formatieren */
export const tidy = (text: string): string => text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,4} /gm, '').replace(/^[*-] /gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
/** Fertige Antwort aus `intent-end` */
export function answerOf(data: any): { text: string; conversation?: string; again: boolean; bad: boolean } {
	const out = data?.intent_output ?? {};
	const speech = out.response?.speech ?? {};
	return { text: tidy(String(speech.plain?.speech ?? speech.ssml?.speech ?? '')), conversation: out.conversation_id ?? undefined, again: Boolean(out.continue_conversation), bad: out.response?.response_type === 'error' };
}
/** Stück einer Antwort, das schon vorab kommt. Nach einem Werkzeug beginnt sie neu. */
export function streamed(before: string, data: any): string {
	const delta = data?.chat_log_delta;
	if (!delta) return before;
	const start = delta.role === 'assistant' ? '' : before;
	return typeof delta.content === 'string' ? start + delta.content : start;
}

/** Warum etwas nicht ging, verständlich gesagt. `undefined`: die Meldung von Home Assistant zeigen */
export const reasonOf = (code: string | undefined): string | undefined =>
	code === 'stt-no-text-recognized' ? 'Ich habe dich nicht verstanden.'
	: code === 'stt-provider-missing' || code === 'stt-provider-unsupported-metadata' ? 'Der Assistent hat in Home Assistant keine Spracherkennung.'
	: code === 'pipeline-not-found' || code === 'pipeline_not_found' ? 'Den Assistenten gibt es in Home Assistant nicht mehr. Wähle ihn in den Einstellungen neu.'
	: code === 'timeout' ? 'Das hat zu lange gedauert.'
	: undefined;

export const MUTE = 'Ich habe nichts gehört. Ist an diesem Gerät ein Mikrofon angeschlossen und eingeschaltet?';
/** Ab hier ist es mehr als das Rauschen eines Eingangs ohne Mikrofon, das liegt um 0.07 */
const NOISE = 0.14;
/**
 * Merkt, wenn beim Zuhören nichts ankommt. `none`: nur Rauschen, wohl kein Mikrofon da. `low`: Ton ja, aber keine Sprache.
 * `heard`: Home Assistant hat Sprache erkannt.
 */
export function hearing(after = 5000) {
	let [loud, heard] = [0, false];
	return {
		heard: () => void (heard = true),
		/** Beim Anhalten: kam bis dahin nur Rauschen an? */
		mute: (since: number) => !heard && loud < 4 && since > 2000,
		/** `level`: Lautstärke des letzten Stücks, `since`: so lange wird schon zugehört, in Millisekunden */
		check(level: number, since: number): '' | 'none' | 'low' {
			// Ein einzelnes Knacken zählt nicht
			if (level > NOISE) loud++;
			return heard || since < after ? '' : loud < 4 ? 'none' : 'low';
		}
	};
}

export type Ear = 'here' | 'device' | 'https' | 'none';
/** Womit zugehört wird. `https`: das Mikrofon geht nur wegen der Adresse nicht. */
export function earOf(config: AssistConfig, can: { mic: boolean; secure: boolean; stt: boolean; satellite: boolean }): Ear {
	const here = can.mic && can.stt;
	if (config.ear !== 'device' && here) return 'here';
	if (config.ear !== 'here' && can.satellite) return 'device';
	return !can.secure && can.stt ? 'https' : 'none';
}
export const readsAloud = (config: AssistConfig, spoken: boolean): boolean => config.speak === 'always' || (config.speak !== 'never' && spoken);

const SILVER = ['#5f8dff', '#9fd8ff', '#ffffff'];
/** Dieselben Farben als dunkles und helles Licht von 0 bis 1. Silberblau ist genau darauf abgestimmt. */
export const lightOf = (colors: string[]): { low?: number[]; high?: number[] } =>
	colors[0] === SILVER[0] && colors[1] === SILVER[1] ? {} : { low: channels(colors[1]).map((v) => v / 255), high: channels(colors[2]).map((v) => v / 255) };
const channels = (c: string) => c.slice(1).match(/../g)!.map((x) => parseInt(x, 16));
const toward = (c: string, goal: number, k: number) => `#${channels(c).map((v) => Math.round(v + (goal - v) * k).toString(16).padStart(2, '0')).join('')}`;
export const PALETTES: [string, string][] = [['', 'Wie das Design'], ['silver', 'Silberblau'], ...THEMES.filter(([n]) => n !== 'Horizon').map(([n]) => [n, n] as [string, string]), ['own', 'Eigene Farbe']];
/** Drei Farben vom Saum bis zum Kopf */
export function colorsOf(config: AssistConfig, world?: string[]): string[] {
	const own = /^#[0-9a-f]{6}$/i.test(config.color ?? '') ? config.color! : '#5f8dff';
	const picked = config.palette === 'own' ? [toward(own, 0, 0.2), own, toward(own, 255, 0.45)] : config.palette === 'silver' ? SILVER : (THEMES.find(([n]) => n === config.palette)?.[1] ?? world ?? SILVER);
	// Das Gesicht bleibt hell, sonst geht es im Körper unter
	return [picked[0], picked[1], toward(picked[2], 255, 0.55)];
}
/** Nimmt einer Farbe das Weiß */
const pure = (c: string): string => {
	const all = channels(c);
	const [low, high] = [Math.min(...all) * 0.85, Math.max(...all)];
	return `#${all.map((v) => Math.round(((v - low) * high) / Math.max(1, high - low)).toString(16).padStart(2, '0')).join('')}`;
};
/** Auf hellem Grund wäre helles Licht unsichtbar: kräftige Farben, die zum Kopf hin dunkler werden */
export const inked = (colors: string[]): string[] => [pure(colors[0]), toward(pure(colors[0]), 0, 0.12), toward(pure(colors[0]), 0, 0.36)];
