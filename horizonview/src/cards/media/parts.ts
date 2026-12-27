/** Was die Karte zeigen kann */
export const PARTS: [value: string, label: string][] = [
	['cover', 'Cover'], ['facts', 'Bewertung und Angaben'], ['progress', 'Laufzeit'], ['ends', 'Uhrzeit am Ende'], ['jump', 'Spulen'], ['volume', 'Lautstärke'], ['modes', 'Zufall und Wiederholen'], ['remote', 'Fernbedienung'], ['on', 'Einschalten'], ['off', 'Ausschalten']
];
export const SHOW = PARTS.map(([value]) => value);
