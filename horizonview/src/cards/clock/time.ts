import { locale } from '$lib/i18n';

/** Zeitzonen zum Auswählen. Der Wert ist die Kennung, die jeder Browser versteht. */
export const ZONES: [string, string][] = [
	['Europe/Berlin', 'Berlin'], ['Europe/London', 'London'], ['Europe/Lisbon', 'Lissabon'], ['Europe/Athens', 'Athen'], ['Europe/Istanbul', 'Istanbul'], ['Europe/Moscow', 'Moskau'],
	['Atlantic/Canary', 'Kanaren'], ['Africa/Cairo', 'Kairo'], ['Africa/Johannesburg', 'Johannesburg'], ['Asia/Dubai', 'Dubai'], ['Asia/Kolkata', 'Neu-Delhi'], ['Asia/Bangkok', 'Bangkok'],
	['Asia/Shanghai', 'Peking'], ['Asia/Singapore', 'Singapur'], ['Asia/Tokyo', 'Tokio'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland'],
	['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Denver', 'Denver'], ['America/Los_Angeles', 'Los Angeles'], ['America/Sao_Paulo', 'São Paulo'], ['Pacific/Honolulu', 'Honolulu'], ['UTC', 'UTC']
];

export interface Parts {
	h: number;
	m: number;
	s: number;
	/** Tage seit 1970 in dieser Zone, zum Vergleichen */
	day: number;
}
/** Uhrzeit in einer Zeitzone, ohne Angabe die des Geräts */
export function partsOf(now: Date, zone?: string): Parts {
	if (!zone) return { h: now.getHours(), m: now.getMinutes(), s: now.getSeconds(), day: Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000 };
	const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(now).map((x) => [x.type, Number(x.value)]));
	return { h: p.hour, m: p.minute, s: p.second, day: Date.UTC(p.year, p.month - 1, p.day) / 86_400_000 };
}
const two = (n: number) => String(n).padStart(2, '0');
/** 12 Stunden: 0 Uhr heißt 12 */
export const hourText = (h: number, twelve?: boolean) => (twelve ? String(h % 12 || 12) : two(h));
export const minuteText = two;
export const half = (h: number) => (h < 12 ? 'AM' : 'PM');

/** Kalenderwoche nach ISO 8601: Die erste Woche ist die mit dem 4. Januar. `day` wie in `Parts`. */
export function weekOf(day: number): number {
	const thursday = day + 3 - ((day + 3) % 7);
	const year = new Date(thursday * 86_400_000).getUTCFullYear();
	return 1 + Math.floor((thursday - Date.UTC(year, 0, 1) / 86_400_000) / 7);
}
/** Unterschied zur Uhr des Geräts in Stunden, auch halbe */
export function ahead(now: Date, zone: string): number {
	const [here, there] = [partsOf(now), partsOf(now, zone)];
	return ((there.day - here.day) * 1440 + (there.h - here.h) * 60 + there.m - here.m) / 60;
}

const DE = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
const EN = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
/** „Es ist halb acht“, auf fünf Minuten genau */
export function wordsOf({ h, m }: Pick<Parts, 'h' | 'm'>, english = !locale().startsWith('de')): string {
	const five = Math.round(m / 5) % 12;
	const hour = m >= 58 ? h + 1 : h;
	const name = (n: number) => (english ? EN : DE)[n % 12];
	if (english) {
		if (!five) return `It is ${name(hour)} o’clock`;
		const part = ['', 'five', 'ten', 'quarter', 'twenty', 'twenty-five', 'half'][five <= 6 ? five : 12 - five];
		return five <= 6 ? `It is ${part} past ${name(h)}` : `It is ${part} to ${name(h + 1)}`;
	}
	if (!five) return `Es ist ${hour % 12 === 1 ? 'ein' : name(hour)} Uhr`;
	const [before, next] = [name(h), name(h + 1)];
	return `Es ist ${['', `fünf nach ${before}`, `zehn nach ${before}`, `Viertel nach ${before}`, `zwanzig nach ${before}`, `fünf vor halb ${next}`, `halb ${next}`, `fünf nach halb ${next}`, `zwanzig vor ${next}`, `Viertel vor ${next}`, `zehn vor ${next}`, `fünf vor ${next}`][five]}`;
}
