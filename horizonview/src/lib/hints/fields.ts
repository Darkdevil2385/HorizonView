import type { Field } from '$cards/types';
import { SIGHTS } from '$cards/cameras/logic';
import type { Config } from '$lib/types';
import { SEES } from './cameras';

const shown = (c: Config) => c.show !== false;
const with_ = (key: string, start = true) => (c: Config) => shown(c) && (c[key] ?? start);
/** Alles einzeln abschaltbar. Zeiten stehen gleich unter ihrem Schalter. */
export const hintFields: Field[] = [
	{ key: 'show', label: 'HorizonView gibt Hinweise', hint: 'Erkennt selbst, was gerade wichtig ist, und bietet den passenden Knopf an.', type: 'toggle', on: true },
	{ key: 'urgent', label: 'Rauch, Wasser und Alarm sofort öffnen', hint: 'Gilt auch für Unwetter, wenn es unten eingeschaltet ist. Das Fenster mit den Meldungen geht auf, auch aus dem Bildschirmschoner.', type: 'toggle', on: true, when: shown },
	{ key: 'safety', label: 'Rauch, Wasser und Alarm', type: 'toggle', on: true, when: shown },
	{ key: 'gate', label: 'Offene Tore', type: 'toggle', on: true, when: shown },
	{ key: 'gateMinutes', label: 'Tor offen seit', type: 'number', min: 0, max: 600, step: 5, start: 15, unit: 'min', when: with_('gate') },
	{ key: 'door', label: 'Offene Türen', type: 'toggle', on: true, when: shown },
	{ key: 'doorMinutes', label: 'Tür offen seit', type: 'number', min: 0, max: 600, step: 5, start: 10, unit: 'min', when: with_('door') },
	{ key: 'lock', label: 'Offene Schlösser', type: 'toggle', when: shown },
	{ key: 'lockMinutes', label: 'Schloss offen seit', type: 'number', min: 0, max: 600, step: 5, start: 10, unit: 'min', when: with_('lock', false) },
	{ key: 'heat', label: 'Fenster und Heizung', hint: 'Fenster offen, während im selben Raum geheizt oder gekühlt wird. Räume kommen aus Home Assistant.', type: 'toggle', on: true, when: shown },
	{ key: 'rain', label: 'Fenster bei Regen', type: 'toggle', on: true, when: shown },
	{ key: 'storm', label: 'Unwetter', hint: 'Amtliche Warnungen des Deutschen Wetterdienstes, nur in Deutschland. Dorthin geht dein Standort, auf wenige Kilometer gerundet.', type: 'toggle', when: shown },
	{ key: 'stormFrom', label: 'Warnen', type: 'select', options: [['', 'Ab markantem Wetter'], ['1', 'Bei jeder Wetterwarnung'], ['3', 'Nur bei Unwetter']], when: with_('storm', false) },
	{ key: 'air', label: 'Schlechte Raumluft', hint: 'Sagt Bescheid, wenn Lüften hilft. Gibt es eine Karte „Raumluft“, gelten ihre Räume und Grenzen.', type: 'toggle', when: shown },
	{ key: 'camera', label: 'Kameras', hint: 'Meldet unter der Glocke, wenn eine Kamera etwas erkennt oder jemand klingelt.', type: 'toggle', when: shown },
	{ key: 'cameraSees', label: 'Melden bei', type: 'chips', start: SEES, options: SIGHTS.map(([key, , label]) => [key, key === 'bell' ? 'Klingel' : label]), when: with_('camera', false) },
	{ key: 'cameraOnly', label: 'Nur diese Kameras', hint: 'Leer: alle, die etwas erkennen können.', type: 'entities', domains: ['camera'], when: with_('camera', false) },
	{ key: 'cameraMinutes', label: 'Meldung bleibt', hint: 'Der Haken entfernt sie sofort.', type: 'number', min: 1, max: 1440, step: 5, start: 30, unit: 'min', when: with_('camera', false) },
	{ key: 'cameraPop', label: 'Auch kurz einblenden', hint: 'Zeigt jede neue Erkennung einige Sekunden lang auf dem Bildschirm.', type: 'toggle', on: true, when: with_('camera', false) },
	{ key: 'appliance', label: 'Waschmaschine und Co.', hint: 'Wenn Waschmaschine, Trockner, Geschirrspüler oder Backofen „fertig“ melden.', type: 'toggle', on: true, when: shown },
	{ key: 'waste', label: 'Müllabfuhr', hint: 'Aus deiner Müll-Karte oder einem Kalender, der nach Müll klingt.', type: 'toggle', on: true, when: shown },
	{ key: 'wasteFrom', label: 'Am Tag davor ab', hint: 'Leer: 16:00', type: 'time', when: with_('waste') },
	{ key: 'battery', label: 'Schwache Batterien', hint: 'Handys, Autos, Speicher und Saugroboter zählen nicht, die laden sich auf.', type: 'toggle', on: true, when: shown },
	{ key: 'batteryBelow', label: 'Schwach unter', type: 'number', min: 1, max: 60, start: 15, unit: '%', when: with_('battery') },
	{ key: 'todo', label: 'Liste für leere Batterien', hint: 'Dann erscheint der Knopf „Auf die Liste“.', type: 'entity', domains: ['todo'], when: with_('battery') },
	{ key: 'trouble', label: 'Störungen', hint: 'Saugroboter steckt fest oder ein Gerät meldet ein Problem.', type: 'toggle', on: true, when: shown },
	{ key: 'update', label: 'Updates', hint: 'Nur für Admins', type: 'toggle', when: shown },
	{
		key: 'own', label: 'Eigene Hinweise', type: 'list', item: 'Hinweis', when: shown,
		fields: [
			{ key: 'entity', label: 'Gerät', type: 'entity' },
			{ key: 'is', label: 'Bedingung', type: 'condition', on: true },
			{ key: 'minutes', label: 'Erst nach', hint: 'So lange muss es schon so sein. Leer: sofort.', type: 'number', min: 0, max: 1440, step: 5, unit: 'min' },
			{ key: 'text', label: 'Text', hint: 'Leer: Name des Geräts', type: 'text' },
			{ key: 'action', label: 'Knopf dazu', type: 'action' },
			{ key: 'button', label: 'Beschriftung des Knopfs', type: 'text', placeholder: 'Ausführen', when: (c) => Boolean(c.action?.type && c.action.type !== 'none') },
			{ key: 'icon', label: 'Symbol', type: 'icon' },
			{ key: 'urgent', label: 'Dringend', hint: 'Steht oben, ist rot und öffnet sich sofort.', type: 'toggle' }
		]
	},
	{ key: 'hide', label: 'Diese Geräte nie melden', type: 'entities', when: shown },
	{ key: 'bell', label: 'Glocke in der Kopfzeile', hint: 'Erscheint nur, wenn es etwas zu melden gibt.', type: 'toggle', on: true }
];
export const EASY_HINTS = ['show', 'gate', 'door', 'heat', 'camera', 'waste', 'battery'];
