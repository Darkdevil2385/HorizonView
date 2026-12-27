import { locale } from '../i18n';

/** Ein Laut, wird beim Trennen nicht zerteilt */
const UNIT = 'sch|ch|ck|ph|th|qu|[bcdfghjklmnpqrstvwxzß]';
const VOWEL = 'aeiouyäöü';
const CONSONANT = '[bcdfghjklmnpqrstvwxzß]';
/** Vor dem letzten Laut vor einem Selbstlaut: Kaf-fee-ma-schine. „sp“ und „st“ bleiben nach einem Mitlaut zusammen: Geschirr-spü-ler, aber Haus-tür. */
const CUT = new RegExp(`(?<=[${VOWEL}](?:${UNIT})*)(?=(?:${UNIT}|(?<=${CONSONANT})s[pt])[${VOWEL}])(?!(?<=[scpt])h|(?<=s)ch|(?<=c)k|(?<=${CONSONANT}s)[pt])`, 'gi');

/**
 * Trennstellen für lange Wörter. Browser auf Wandtablets bringen oft kein Wörterbuch dafür mit,
 * dann stünde „Kaffeemaschi ne“ da. Zu sehen ist der Trennstrich nur, wenn wirklich getrennt wird.
 */
export const soft = (text: string): string =>
	!locale().startsWith('de')
		? text
		: text.replace(/\p{L}{9,}/gu, (word) =>
				word
					.replace(CUT, '\u00AD')
					// Mindestens drei Buchstaben am Anfang und am Ende
					.replace(/^(\p{L}{1,2})\u00AD/u, '$1')
					.replace(/\u00AD(\p{L}{1,2})$/u, '$1')
			);
