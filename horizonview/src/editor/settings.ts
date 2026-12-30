import type { Field } from '$cards/types';
import { app, type Panel } from '$lib/app.svelte';
import { CLOSE, PALETTES } from '$lib/assist/assist';
import { SOUNDS } from '$lib/shared/sound';
import { GUARD_KEEP, GUARD_KINDS, GUARD_START } from '$lib/guard/rules';
import { allCardsFields, wallFields } from './designFields';
import { ha } from '$lib/ha/ha.svelte';
import { headFields, quickFields } from '$lib/head';
import { hintFields } from '$lib/hints/fields';
import { t } from '$lib/i18n';
import { SAVER_SHOW } from '$lib/panel';
import Studio from '$lib/particles/Studio.svelte';
import { plain } from '$lib/search/query';
import type { Config, Dashboard } from '$lib/types';
import GuardPin from './GuardPin.svelte';
import MenuForms from './MenuForms.svelte';
import { reachable, wordsOf } from './reachable';
import SaverPhotos from './SaverPhotos.svelte';
import AnnounceVoice from './AnnounceVoice.svelte';
import AssistEar from './AssistEar.svelte';
import AssistImage from './AssistImage.svelte';
import AssistPick from './AssistPick.svelte';
import SoundTry from './SoundTry.svelte';
import SaverTry from './SaverTry.svelte';
import ScreenSize from './ScreenSize.svelte';

/** Für wen etwas gilt: dieses Dashboard, nur dieses Gerät, alle oder gespeichert in Home Assistant */
export type Scope = 'dash' | 'device' | 'all' | 'ha';
/** Wo die Angaben im Dashboard stehen */
export type GroupId = 'dash' | 'look' | 'wall' | 'card' | 'header' | 'quick' | 'hints' | 'panel' | 'guard' | 'announce' | 'assist';
export type PageId = 'look' | 'screen' | 'head' | 'quick' | 'hints' | 'wall' | 'saver' | 'guard' | 'announce' | 'assist' | 'device' | 'dashboards' | 'kiosks' | 'more' | 'missing';

export const nameFields: Field[] = [{ key: 'name', label: 'Name des Dashboards', type: 'text' }];
export const helloFields: Field[] = [
	{ key: 'greeting', label: 'Name in der Begrüßung', hint: 'Leer: wer gerade angemeldet ist', type: 'text' },
	{ key: 'weather', label: 'Wetter für draußen', hint: 'Für die Kopfzeile und Karten ohne eigenes Wetter', type: 'entity', domains: ['weather'] },
	{ key: 'climate', label: 'Thermostat für drinnen', hint: 'Seine Temperatur steht in der Kopfzeile.', type: 'entity', domains: ['climate'] }
];
const guarded = (c: Config) => Boolean(c.on);
const locks = (c: Config) => guarded(c) && Boolean(c.lock || c.lockButton);
export const guardFields: Field[] = [
	{ key: 'on', label: 'Tippschutz einschalten', hint: 'Fragt nach, bevor etwas Wichtiges geschaltet wird. Ausgeschaltet bleibt alles wie gewohnt.', type: 'toggle' },
	{ key: 'ask', label: 'Nachfragen bei', hint: 'Antippen wählt aus. Eine PIN geht vor.', type: 'chips', start: GUARD_START, options: GUARD_KINDS, loose: true, when: guarded },
	{ key: 'askFor', label: 'Auch bei diesen Geräten nachfragen', type: 'entities', when: guarded },
	{ key: 'code', label: 'PIN', hint: 'Vergessen? In Home Assistant lässt sie sich bei der Konfiguration des Add-ons entfernen.', type: 'custom', component: GuardPin, when: guarded },
	{ key: 'pin', label: 'PIN verlangen bei', type: 'chips', options: GUARD_KINDS, loose: true, when: guarded },
	{ key: 'pinFor', label: 'PIN auch bei diesen Geräten', type: 'entities', when: guarded },
	{ key: 'keep', label: 'PIN gilt weiter für', hint: 'Bei 0 wird jedes Mal gefragt.', type: 'number', min: 0, max: 3600, step: 30, start: GUARD_KEEP, unit: 's', when: guarded },
	{ key: 'edit', label: 'PIN zum Bearbeiten', hint: 'Fragt auch vor den Einstellungen.', type: 'toggle', when: guarded },
	{ key: 'lock', label: 'Bildschirm sperren nach', hint: 'Wenn niemand mehr tippt. Leer: nie.', type: 'number', min: 10, max: 7200, step: 30, unit: 's', when: guarded },
	{ key: 'lockButton', label: 'Schloss in der Kopfzeile', hint: 'Sperrt den Bildschirm sofort, z. B. zum Abwischen.', type: 'toggle', when: guarded },
	{ key: 'lockPin', label: 'Entsperren mit PIN', hint: 'Sonst genügt langes Drücken.', type: 'toggle', when: locks },
	{ key: 'lockPages', label: 'Gesperrt trotzdem Seiten wechseln', type: 'toggle', on: true, when: locks },
	{ key: 'both', label: 'Auch beim Schließen und Absperren fragen', type: 'toggle', when: guarded },
	{ key: 'free', label: 'Nie fragen bei', type: 'entities', when: guarded },
	{ key: 'dashboards', label: 'Nur auf diesen Dashboards', hint: 'Ohne Auswahl: auf allen.', type: 'chips', from: () => app.list.map((d) => [d.id, d.name]), loose: true, when: (c) => guarded(c) && app.list.length > 1 },
	{ key: 'noAdmins', label: 'Admins ausnehmen', hint: 'Sinnvoll, wenn das Wandtablet einen eigenen Benutzer ohne Admin-Rechte hat.', type: 'toggle', when: guarded }
];
export const lookFields: Field[] = [
	{ key: 'mode', label: 'Hell oder dunkel', type: 'select', options: [['auto', 'Nach Sonnenstand'], ['time', 'Nach Uhrzeit'], ['system', 'Wie das Gerät'], ['light', 'Immer hell'], ['dark', 'Immer dunkel']] },
	{ key: 'darkFrom', label: 'Dunkel ab', hint: 'Leer: 20:00', type: 'time', when: (c) => c.mode === 'time' },
	{ key: 'darkTo', label: 'Hell ab', hint: 'Leer: 07:00', type: 'time', when: (c) => c.mode === 'time' },
	{ key: 'accent', label: 'Akzentfarbe', type: 'color' },
	{ key: 'font', label: 'Schrift', type: 'select', options: [['', 'Manrope'], ['system', 'Wie das Gerät'], ['round', 'Rund'], ['serif', 'Klassisch mit Serifen'], ['mono', 'Schreibmaschine']] }
];
export const screenFields: Field[] = [
	{ key: 'scale', label: 'Größe', hint: 'Kleiner zeigt mehr auf einmal. Am Handy bleibt alles gleich groß.', type: 'number', min: 60, max: 140, step: 5, start: 90, unit: '%' },
	{ key: 'screen', label: 'Auf anderen Bildschirmen', hint: 'Mit Zoom sieht das Dashboard überall gleich aus, nur größer oder kleiner. Am Handy stehen die Karten weiter untereinander.', type: 'custom', component: ScreenSize },
	{ key: 'dense', label: 'Engere Abstände', type: 'toggle' },
	{ key: 'effects', label: 'Effekte', hint: '„Sparsam“ läuft auf älteren Tablets flüssiger.', type: 'select', options: [['full', 'Voll'], ['low', 'Sparsam']] },
	{ key: 'maxWidth', label: 'Größte Breite', hint: 'Leer: ganzer Bildschirm', type: 'number', min: 700, max: 2600, step: 20, unit: 'px', advanced: true }
];
const named = (c: Config) => !/^(open|button)$/.test(c.navForm ?? '');
export const menuFields: Field[] = [
	{ key: 'nav', label: 'Platz des Menüs', hint: 'Jede Form geht an jedem Platz. Am Handy steht die Leiste immer unten.', type: 'select', options: [['left', 'Links'], ['right', 'Rechts'], ['top', 'Oben'], ['bottom', 'Unten']] },
	{ key: 'navPick', label: 'Form des Menüs', hint: 'Antippen übernimmt eine Form, der Platz bleibt. Danach lässt sich alles einzeln ändern.', type: 'custom', component: MenuForms },
	{ key: 'navForm', label: 'Art des Menüs', type: 'select', options: [['', 'Schwebende Leiste'], ['edge', 'Am Rand anliegend'], ['pills', 'Einzelne Knöpfe'], ['open', 'Schmal, klappt auf'], ['button', 'Hinter einem Knopf']] },
	{ key: 'navLabels', label: 'Namen im Menü zeigen', type: 'toggle', on: true, when: named },
	{ key: 'navNames', label: 'Namen stehen', type: 'select', options: [['', 'Unter dem Symbol'], ['beside', 'Neben dem Symbol']], when: (c) => named(c) && c.navLabels !== false },
	{ key: 'navMark', label: 'Offene Seite kennzeichnen', type: 'select', options: [['', 'Kreis'], ['fill', 'Fläche'], ['line', 'Strich'], ['text', 'Nur Farbe']] },
	{ key: 'navSize', label: 'Größe des Menüs', type: 'number', min: 70, max: 150, step: 5, start: 100, unit: '%', when: (c) => c.navForm !== 'button' },
	{ key: 'navAlign', label: 'Einträge ausrichten', type: 'select', options: [['', 'Mittig'], ['start', 'Am Anfang'], ['end', 'Am Ende']], when: (c) => c.navForm !== 'button' },
	{ key: 'navSub', label: 'Unterpunkte öffnen sich', hint: 'Unterpunkte legst du bei den Seiten an.', type: 'select', options: [['', 'Automatisch'], ['fly', 'Als Fenster daneben'], ['fold', 'Ausgeklappt im Menü']], when: named },
	{ key: 'navJump', label: 'Gruppe öffnet gleich ihre erste Seite', type: 'toggle' },
	{ key: 'navExtra', label: 'Weitere Knöpfe im Menü', type: 'chips', options: [['clock', 'Uhrzeit'], ['search', 'Suche'], ['quick', 'Schnellsteuerung'], ['bell', 'Meldungen'], ['announce', 'Durchsage'], ['assist', 'Assistent'], ['timer', 'Timer'], ['theme', 'Hell und Dunkel'], ['boards', 'Dashboard wechseln'], ['lock', 'Bildschirm sperren']] },
	{ key: 'navOwn', label: 'Eigene Einträge im Menü', hint: 'z. B. ein Gerät schalten oder eine Webseite öffnen', type: 'list', item: 'Eintrag', fields: [{ key: 'name', label: 'Name', type: 'text' }, { key: 'icon', label: 'Symbol', type: 'icon' }, { key: 'action', label: 'Beim Antippen', type: 'action' }] },
	{ key: 'navPhone', label: 'Menü am Handy', type: 'select', options: [['', 'Leiste unten'], ['icons', 'Leiste unten, nur Symbole'], ['button', 'Hinter einem Knopf']] },
	{ key: 'swipe', label: 'Wischen wechselt die Seite', type: 'select', options: [['', 'Nur am Handy'], ['all', 'Überall'], ['off', 'Nie']] },
	{ key: 'window', label: 'Fenster öffnen sich', type: 'select', options: [['center', 'In der Mitte'], ['side', 'Rechts am Rand']] }
];
const loud = (c: Config) => Boolean(c.on);
export const announceFields: Field[] = [
	{ key: 'on', label: 'Durchsagen einschalten', hint: 'Text schreiben oder antippen, er erscheint groß auf allen anderen Bildschirmen und wird vorgelesen.', type: 'toggle' },
	{ key: 'sound', label: 'Ton davor', type: 'select', options: [['gong', 'Gong'], ...SOUNDS.filter(([id]) => id !== 'gong')], when: loud },
	{ key: 'volume', label: 'Lautstärke', hint: 'Das Gerät selbst muss dafür laut genug gestellt sein.', type: 'number', min: 10, max: 100, step: 10, start: 70, unit: '%', when: loud },
	{ key: 'voice', label: 'Stimme', hint: 'Die Sprachausgabe von Home Assistant liest vor.', type: 'custom', component: AnnounceVoice, when: loud },
	{ key: 'seconds', label: 'Bleibt stehen für', hint: 'Bei 0, bis jemand tippt.', type: 'number', min: 0, max: 600, step: 5, start: 30, unit: 's', when: loud },
	{ key: 'phrases', label: 'Fertige Sätze', hint: 'Zum Antippen statt Schreiben', type: 'list', item: 'Satz', say: (x) => String(x.text ?? ''), fields: [{ key: 'text', label: 'Text', type: 'text' }], when: loud },
	{ key: 'quietFrom', label: 'Ohne Ton ab', hint: 'In dieser Zeit erscheint nur der Text.', type: 'time', when: loud },
	{ key: 'quietTo', label: 'Mit Ton ab', type: 'time', when: (c) => loud(c) && Boolean(c.quietFrom) }
];
const shown = (c: Config) => loud(c) && c.form !== 'ring';
export const assistFields: Field[] = [
	{ key: 'on', label: 'Assistent zeigen', hint: 'Ein Lichtschweif fliegt über das Dashboard. Ein Tipp auf den Knopf, und daraus entsteht ein Tier oder dein eigenes Bild.', type: 'toggle' },
	{ key: 'pipeline', label: 'Wer antwortet', hint: 'Sprachassistenten legst du in Home Assistant an. Er darf schalten, was dort für ihn freigegeben ist.', type: 'custom', component: AssistPick, when: loud },
	{ key: 'name', label: 'Name', hint: 'Leer: wie in Home Assistant', type: 'text', when: loud },
	{ key: 'form', label: 'Gestalt', type: 'select', options: [['', 'Katze'], ['dog', 'Hund'], ['tiger', 'Tiger'], ['stag', 'Hirsch'], ['owl', 'Eule'], ['image', 'Eigenes Bild'], ['ring', 'Nur der Knopf']], when: loud },
	{ key: 'image', label: 'Eigenes Bild', type: 'custom', component: AssistImage, when: (c) => loud(c) && c.form === 'image' },
	{ key: 'look', label: 'Aussehen', type: 'select', options: [['', 'Bild mit Leuchten'], ['light', 'Nur Lichtpunkte']], when: shown },
	{ key: 'mirror', label: 'Spiegeln', type: 'toggle', when: shown },
	{ key: 'lift', label: 'Höhe auf der Kante', hint: 'Höher: schwebt über dem Fenster. Tiefer: sitzt davor.', type: 'number', min: -40, max: 40, step: 2, start: 0, unit: '%', when: shown },
	{ key: 'fly', label: 'Fliegt', type: 'select', options: [['', 'Immer'], ['sometimes', 'Ab und zu'], ['called', 'Kommt nur, wenn ich sie rufe']], when: shown },
	{ key: 'every', label: 'Nächster Flug nach', type: 'number', min: 1, max: 120, start: 5, unit: 'min', when: (c) => shown(c) && c.fly === 'sometimes' },
	{ key: 'palette', label: 'Farben', type: 'select', options: PALETTES, when: loud },
	{ key: 'color', label: 'Eigene Farbe', type: 'color', when: (c) => loud(c) && c.palette === 'own' },
	{ key: 'size', label: 'Größe', type: 'number', min: 50, max: 220, step: 10, start: 100, unit: '%', when: shown },
	{ key: 'speed', label: 'Tempo', type: 'number', min: 30, max: 250, step: 10, start: 100, unit: '%', when: shown },
	{ key: 'light', label: 'Helligkeit', type: 'number', min: 20, max: 100, step: 10, start: 100, unit: '%', when: shown },
	{ key: 'saver', label: 'Fliegt auch über den Bildschirmschoner', hint: 'Abgedunkelt und bei der Nachtuhr bleibt es dunkel.', type: 'toggle', on: true, when: shown },
	{ key: 'place', label: 'Platz des Knopfs', hint: 'Ohne eigenen Knopf öffnest du den Assistenten aus Kopfzeile, Menü oder Suche.', type: 'select', options: [['', 'Unten rechts'], ['left', 'Unten links'], ['none', 'Kein eigener Knopf']], when: loud },
	{ key: 'ear', label: 'Zuhören', type: 'custom', component: AssistEar, when: loud },
	{ key: 'satellite', label: 'Sprachgerät', hint: 'Hört zu, wo der Browser kein Mikrofon hat. Spricht jemand mit ihm, kommt die Gestalt zum Knopf.', type: 'entity', domains: ['assist_satellite'], when: loud },
	{ key: 'listen', label: 'Beim Öffnen gleich zuhören', hint: 'Nur mit dem Mikrofon dieses Geräts', type: 'toggle', when: loud },
	{ key: 'speak', label: 'Antworten vorlesen', type: 'select', options: [['', 'Wenn ich gesprochen habe'], ['always', 'Immer'], ['never', 'Nie']], when: loud },
	{ key: 'volume', label: 'Lautstärke der Stimme', type: 'number', min: 10, max: 100, step: 10, start: 80, unit: '%', when: (c) => loud(c) && c.speak !== 'never' },
	{ key: 'again', label: 'Nach einer Rückfrage weiter zuhören', type: 'toggle', on: true, when: loud },
	{ key: 'phrases', label: 'Vorschläge zum Antippen', hint: 'Leer: drei Beispiele', type: 'list', item: 'Satz', say: (x) => String(x.text ?? ''), fields: [{ key: 'text', label: 'Text', type: 'text' }], when: loud },
	{ key: 'close', label: 'Fenster schließt sich nach', hint: 'Wenn niemand mehr schreibt oder spricht. Bei 0 nie.', type: 'number', min: 0, max: 600, step: 10, start: CLOSE, unit: 's', when: loud }
];
const WAKE = { key: 'wake', label: 'Aufwecken durch', hint: 'z. B. ein Bewegungsmelder. Solange er jemanden sieht, bleibt der Bildschirm an.', type: 'entity', domains: ['binary_sensor', 'input_boolean', 'switch'] } satisfies Field;
export const panelFields: Field[] = [
	{ key: 'home', label: 'Zurück zur Startseite nach', hint: 'Wenn niemand mehr tippt. Leer: nie.', type: 'number', min: 10, max: 3600, step: 10, unit: 's' },
	{ key: 'homeView', label: 'Startseite', type: 'view', when: (c) => Boolean(c.home) },
	{ key: 'dim', label: 'Bildschirm abdunkeln nach', hint: 'Leer: nie. Eine Berührung macht ihn wieder hell.', type: 'number', min: 10, max: 7200, step: 30, unit: 's' },
	{ ...WAKE, when: (c) => Boolean(c.dim || c.saver) },
	{ key: 'awake', label: 'Bildschirm anlassen', hint: 'Das Gerät schaltet ihn dann nicht selbst ab. Geht nur über eine https-Adresse.', type: 'toggle' },
	{
		key: 'popups', label: 'Kamera zeigen, wenn …', hint: 'z. B. die Türkamera, sobald es klingelt. Auf Wunsch mit Klingelton.', type: 'list', item: 'Kamera-Fenster',
		fields: [
			{ key: 'entity', label: 'Auslöser', hint: 'Klingel, Bewegungsmelder oder Taster', type: 'entity', domains: ['binary_sensor', 'event', 'input_button', 'button', 'input_boolean', 'sensor'] },
			{ key: 'is', label: 'Bedingung', type: 'condition', trigger: true },
			{ key: 'camera', label: 'Kamera', hint: 'Leer: Es klingelt nur.', type: 'entity', domains: ['camera'] },
			{ key: 'seconds', label: 'Offen für', hint: 'Leer: 20 Sekunden', type: 'number', min: 5, max: 600, step: 5, unit: 's' },
			{ key: 'sound', label: 'Klingelton', hint: 'Klingeln kann ein Gerät erst, wenn darauf einmal getippt wurde. Die Kiosk-App kann es immer.', type: 'select', options: [['', 'Kein Ton'], ...SOUNDS.filter(([id]) => id !== 'none')] },
			{ key: 'volume', label: 'Lautstärke', type: 'number', min: 10, max: 100, step: 10, start: 70, unit: '%', when: (c) => Boolean(c.sound) },
			{ key: 'times', label: 'So oft klingeln', type: 'number', min: 1, max: 10, start: 2, when: (c) => Boolean(c.sound) },
			{ key: 'try', label: 'Ausprobieren', type: 'custom', component: SoundTry, when: (c) => Boolean(c.sound) },
			{ key: 'name', label: 'Name', type: 'text', advanced: true }
		]
	},
	{ key: 'refresh', label: 'Neu laden durch', hint: 'Taster oder Schalter in Home Assistant, der alle Panels neu lädt', type: 'entity', domains: ['input_button', 'input_boolean', 'button'], advanced: true },
	{ key: 'close', label: 'Fenster schließen durch', type: 'entity', domains: ['input_button', 'input_boolean', 'button', 'binary_sensor'], advanced: true }
];
const on = (c: Config) => Boolean(c.saver);
const pictures = (c: Config) => on(c) && !c.light && Boolean(c.photos);
export const saverFields: Field[] = [
	{ key: 'saver', label: 'Einschalten nach', hint: 'Wenn niemand mehr tippt. Leer: nie.', type: 'number', min: 10, max: 7200, step: 30, unit: 's' },
	{ key: 'saverTry', label: 'Ausprobieren', type: 'custom', component: SaverTry, when: on },
	{ key: 'light', label: 'Lichtpunkte statt Fotos', hint: 'Bilder, Texte oder Symbole aus leuchtenden Punkten.', type: 'toggle', when: on },
	{ key: 'fx', label: 'Lichtpunkte', type: 'custom', component: Studio, when: (c) => on(c) && Boolean(c.light) },
	{ key: 'photos', label: 'Fotos', type: 'custom', component: SaverPhotos, when: (c) => on(c) && !c.light },
	{ key: 'photoSeconds', label: 'Nächstes Foto nach', type: 'number', min: 5, max: 3600, step: 5, start: 30, unit: 's', when: pictures },
	{ key: 'photoFit', label: 'Fotos zeigen', type: 'select', options: [['', 'Bildschirm füllen'], ['whole', 'Ganzes Foto']], when: pictures },
	{ key: 'saverDim', label: 'Fotos abdunkeln', type: 'number', min: 0, max: 90, step: 5, start: 25, unit: '%', when: pictures },
	{ key: 'saverShow', label: 'Darauf zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: SAVER_SHOW, options: [['time', 'Uhrzeit'], ['date', 'Datum'], ['weather', 'Wetter'], ['music', 'Laufende Musik'], ['hints', 'Hinweise']], when: on },
	{ key: 'saverValues', label: 'Weitere Werte', hint: 'z. B. Temperatur oder offene Fenster', type: 'entities', when: on },
	{ key: 'saverPlace', label: 'Platz der Uhr', type: 'select', options: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']], when: on },
	{ ...WAKE, when: on },
	{ key: 'nightFrom', label: 'Nachts nur dunkle Uhr ab', hint: 'Leer: nie', type: 'time', when: on },
	{ key: 'nightTo', label: 'Nachts bis', hint: 'Leer: 07:00', type: 'time', when: (c) => on(c) && Boolean(c.nightFrom) }
];

export interface Page {
	id: PageId;
	name: string;
	icon: string;
	scope: Scope;
	/** weitere Suchwörter */
	words: string;
}
export const PAGES: Page[] = [
	{ id: 'look', name: 'Aussehen', icon: 'mdi:palette-outline', scope: 'dash', words: 'design farbe theme look appearance' },
	{ id: 'screen', name: 'Größe und Bildschirm', icon: 'mdi:monitor-screenshot', scope: 'dash', words: 'zoom skalierung auflösung klein groß langsam leistung size' },
	{ id: 'head', name: 'Kopfzeile und Menü', icon: 'mdi:dock-top', scope: 'dash', words: 'seitenleiste burger ausklappen aufklappen unterpunkte gruppen dock reiter oben leiste navigation header' },
	{ id: 'quick', name: 'Schnellsteuerung und Abläufe', icon: 'mdi:lightning-bolt-outline', scope: 'dash', words: 'szene automation routine schalter' },
	{ id: 'hints', name: 'Hinweise', icon: 'mdi:bell-outline', scope: 'dash', words: 'meldung glocke warnung benachrichtigung notification' },
	{ id: 'wall', name: 'Wandpanel', icon: 'mdi:tablet-dashboard', scope: 'dash', words: 'tablet wand kiosk kamera klingel abdunkeln' },
	{ id: 'saver', name: 'Bildschirmschoner', icon: 'mdi:image-frame', scope: 'dash', words: 'uhr fotos bilderrahmen nacht lichtpunkte screensaver' },
	{ id: 'guard', name: 'Schutz und PIN', icon: 'mdi:shield-lock-outline', scope: 'all', words: 'tippschutz sperre gesperrt kindersicherung kinder gäste pin code passwort nachfragen sicherheit abschließen lock' },
	{ id: 'device', name: 'Anzeige und App', icon: 'mdi:cellphone-cog', scope: 'device', words: 'dieses gerät handy installieren hell dunkel' },
	{ id: 'dashboards', name: 'Dashboards und Benutzer', icon: 'mdi:view-dashboard-outline', scope: 'all', words: 'profil neu anlegen wechseln übertragen personen' },
	{ id: 'announce', name: 'Durchsagen', icon: 'mdi:bullhorn-outline', scope: 'all', words: 'rufen sprechen vorlesen stimme tts piper intercom gegensprechen essen fertig ansage gong' },
	{ id: 'assist', name: 'Sprachassistent', icon: 'mdi:creation-outline', scope: 'dash', words: 'assistent assist voice stimme sprechen reden mikrofon ki ai chat jarvis alexa siri fliegen patronus gestalt lichtpunkte partikel schweif katze eule fuchs hirsch' },
	{ id: 'kiosks', name: 'Wandgeräte', icon: 'mdi:monitor-dashboard', scope: 'all', words: 'kiosk linux raspberry touchkio wandmonitor app fernsteuern bildschirm code koppeln verbinden' },
	{ id: 'more', name: 'Sichern, Sprache und Code', icon: 'mdi:cog-outline', scope: 'all', words: 'wetterdienste standort backup erweitert schlüssel version' }
];
const MISSING: Page = { id: 'missing', name: 'Fehlende Geräte', icon: 'mdi:help-network-outline', scope: 'dash', words: '' };
export const pageOf = (id: PageId): Page => PAGES.find((x) => x.id === id) ?? MISSING;

/** Welche Felder auf welcher Seite stehen, in der Reihenfolge der Anzeige */
export const ON_PAGE: [PageId, GroupId, Field[]][] = [
	['look', 'look', lookFields],
	['look', 'wall', wallFields],
	['look', 'card', allCardsFields],
	['screen', 'look', screenFields],
	['head', 'header', headFields],
	['head', 'dash', helloFields],
	['head', 'look', menuFields],
	['quick', 'quick', quickFields],
	['hints', 'hints', hintFields],
	['wall', 'panel', panelFields],
	['saver', 'panel', saverFields],
	['guard', 'guard', guardFields],
	['announce', 'announce', announceFields],
	['assist', 'assist', assistFields],
	['dashboards', 'dash', nameFields]
];
interface Item {
	page: PageId;
	/** Kennung der Stelle auf der Seite, siehe `spot` */
	at: string;
	name: string;
	words: string;
	/** Nur wenn es das hier gibt */
	when?: () => boolean;
	/** Eigenes Fenster statt einer Stelle in den Einstellungen */
	open?: Panel;
}
const real = () => !ha.demo;
/** Was kein Feld ist, aber auch gefunden werden soll */
export const ITEMS: Item[] = [
	{ page: 'look', at: 'designs', name: 'Fertige Designs', words: 'vorlage theme farbwelt aurora ozean wald lavendel abendrot graphit' },
	{ page: 'look', at: 'designs', name: 'Design als Datei sichern', words: 'laden weitergeben export import' },
	{ page: 'look', at: 'card', name: 'Alle Karten', words: 'stil milchglas flach umriss erhaben relief schatten transparent durchsichtig glas farbvorlagen rand ecken' },
	{ page: 'quick', at: 'switches', name: 'Schalter aussuchen', words: 'schnellsteuerung blitz', open: { kind: 'quick' } },
	{ page: 'quick', at: 'flows', name: 'Szenen und Abläufe', words: 'automation gute nacht urlaub zeitplan', open: { kind: 'flows' } },
	{ page: 'device', at: 'mode', name: 'Hell oder dunkel an diesem Gerät', words: 'dunkelmodus dark mode' },
	{ page: 'device', at: 'announce', name: 'Durchsagen auf diesem Gerät', words: 'stumm ruhe schlafzimmer', when: () => Boolean(app.settings.announce?.on) },
	{ page: 'device', at: 'app', name: 'Als App', words: 'installieren startbildschirm symbol pwa', when: real },
	{ page: 'dashboards', at: 'list', name: 'Dashboard wechseln', words: 'profil wall tablet auswählen' },
	{ page: 'dashboards', at: 'new', name: 'Neues Dashboard', words: 'anlegen leer kopie profil', when: real },
	{ page: 'dashboards', at: 'import', name: 'Übernehmen aus Datei oder altem Horizon', words: 'import yaml laden', when: real },
	{ page: 'dashboards', at: 'yaml', name: 'Als YAML ansehen und speichern', words: 'export sichern backup datei herunterladen code quelltext kopieren weitergeben' },
	{ page: 'dashboards', at: 'default', name: 'Als Standard', words: 'neue geräte startet mit', when: () => real() && app.list.length > 1 && app.dash?.id !== app.settings.defaultDashboard },
	{ page: 'dashboards', at: 'share', name: 'Auf andere Dashboards übertragen', words: 'kopieren gleich angleichen', when: () => app.list.length > 1 },
	{ page: 'dashboards', at: 'users', name: 'Wer sieht welches Dashboard?', words: 'benutzer zuweisen rechte festes personen', when: () => app.list.length > 1 },
	{ page: 'dashboards', at: 'delete', name: 'Dieses Dashboard löschen', words: 'entfernen', when: real },
	{ page: 'guard', at: 'pages', name: 'Seiten mit PIN', words: 'seite schützen verstecken geheim', when: () => Boolean(app.settings.guard?.on) },
	{ page: 'kiosks', at: 'add', name: 'Gerät verbinden', words: 'kiosk code koppeln neu einrichten installieren linux' },
	{ page: 'more', at: 'language', name: 'Sprache', words: 'deutsch englisch english language' },
	{ page: 'more', at: 'translate', name: 'Andere Sprache übersetzen', words: 'übersetzung übersetzer translate translation französisch spanisch italienisch niederländisch polnisch' },
	{ page: 'more', at: 'outside', name: 'Wetterdienste', words: 'pollen luft uv unwetter warnung standort datenschutz privat open-meteo dwd' },
	{ page: 'more', at: 'file', name: 'Als Datei sichern', words: 'backup export herunterladen', when: real },
	{ page: 'more', at: 'versions', name: 'Frühere Stände', words: 'wiederherstellen alter stand zurück verlauf', when: real },
	{ page: 'more', at: 'about', name: 'Über HorizonView', words: 'version lizenz lizenzen fehler melden projekt github impressum' },
	{ page: 'more', at: 'trouble', name: 'Kleines Fenster bei Fehlern', words: 'fehlerfenster absturz bug melden issue github protokoll popup' },
	{ page: 'more', at: 'keys', name: 'Schlüssel für Bilder und Karten', words: 'api key tmdb fanart igdb maptiler', when: real },
	{ page: 'more', at: 'code', name: 'Eigener Code', words: 'css javascript karten', when: real },
	{ page: 'head', at: 'groups', name: 'Unterpunkte und Gruppen im Menü', words: 'untermenü aufklappmenü ordner zusammenfassen verschachteln ausklappen', open: { kind: 'views' } },
	{ page: 'head', at: 'views', name: 'Seiten anlegen und ordnen', words: 'menü ansicht umbenennen symbol neue seite', open: { kind: 'views' } }
];

/** Die Angaben einer Gruppe im Dashboard */
export const configOf = (d: Dashboard, group: GroupId): Config =>
	((group === 'guard' ? app.settings.guard : group === 'announce' ? app.settings.announce : group === 'dash' ? d : group === 'look' ? d.look : group === 'wall' || group === 'card' ? d.look[group] : d[group]) ?? {}) as Config;
export function changeGroup(group: GroupId, fn: (c: Config) => void, key?: string) {
	if (group === 'guard') {
		const own = structuredClone(app.settings.guard ?? {});
		fn(own);
		return app.setGuard(own);
	}
	if (group === 'announce') {
		const own = structuredClone(app.settings.announce ?? {}) as Config;
		fn(own);
		return app.setAnnounce(own);
	}
	app.change((d) => {
		if (group === 'dash' || group === 'look') return fn(configOf(d, group));
		const holder = (group === 'wall' || group === 'card' ? d.look : d) as unknown as Record<string, Config | undefined>;
		const own = holder[group] ?? {};
		fn(own);
		if (Object.keys(own).length) holder[group] = own;
		else delete holder[group];
	}, key && `${group}.${key}`);
}

export interface Hit {
	page: Page;
	/** `gruppe.feld` oder die Kennung einer Stelle */
	at: string;
	name: string;
	/** Dieses Feld ist vorher einzustellen */
	first?: string;
	open?: Panel;
}
/** Jedes Wort muss vorkommen. Zuerst Treffer im Namen, dann in Bereich, Hinweis und Auswahl. */
export function findSettings(query: string, d: Dashboard, limit = 30): Hit[] {
	const words = plain(query).split(/\s+/).filter(Boolean);
	if (!words.length) return [];
	const hits: (Hit & { rank: number })[] = [];
	const add = (hit: Hit, more: string) => {
		const name = plain(hit.name);
		const text = `${name} ${plain(`${t(hit.page.name)} ${hit.page.words}`)} ${plain(more)}`;
		if (!words.every((w) => text.includes(w))) return;
		const rank = name.startsWith(words[0]) ? 0 : words.every((w) => name.includes(w)) ? 1 : words.some((w) => name.includes(w)) ? 2 : words.every((w) => `${name} ${plain(more)}`.includes(w)) ? 3 : 4;
		// Was sich sofort einstellen lässt, geht vor
		hits.push({ ...hit, rank: rank + (hit.first ? 1.5 : 0) });
	};
	for (const page of PAGES) add({ page, at: '', name: t(page.name) }, '');
	for (const x of ITEMS) if (!x.when || x.when()) add({ page: pageOf(x.page), at: x.at, name: t(x.name), open: x.open }, x.words);
	for (const [id, group, fields] of ON_PAGE) {
		const config = configOf(d, group);
		for (const f of fields) {
			const near = reachable(fields, config, f.key);
			add({ page: pageOf(id), at: `${group}.${f.key}`, name: t(f.label), first: near && near !== f ? t(near.label) : undefined }, wordsOf(f).map((x) => t(x)).join(' '));
		}
	}
	// Passt etwas genau, stören die losen Treffer nur
	const best = hits.some((h) => h.rank < 3) ? hits.filter((h) => h.rank < 4) : hits;
	return best.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ rank: _rank, ...h }) => h);
}
/** Fenster zu einem Treffer. `from`: dorthin führt „Zurück“ */
export const panelOf = (h: Hit, from: Panel): Panel => (h.open ? ({ ...h.open, ...(h.open.kind === 'flows' ? { from } : {}) } as Panel) : { kind: 'settings', page: h.page.id, find: h.at, from });
