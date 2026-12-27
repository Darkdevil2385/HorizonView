import { startOfDay } from '$lib/ha/format';
import type { Config } from '$lib/types';

export interface Hour {
	from: string;
	to: string;
}
/** Je Wochentag (0 = Montag) die Fächer der Stunden. `b`: Woche B, falls sich zwei Wochen abwechseln. */
export interface Pupil extends Config {
	name?: string;
	person?: string;
	color?: string;
	a?: string[][];
	b?: string[][];
}
export const HOURS: Hour[] = [['08:00', '08:45'], ['08:50', '09:35'], ['09:55', '10:40'], ['10:45', '11:30'], ['11:45', '12:30'], ['12:35', '13:20']].map(([from, to]) => ({ from, to }));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const hoursOf = (config: Config): Hour[] => ((config.hours ?? HOURS) as Hour[]).filter((h) => TIME.test(h.from ?? '') && TIME.test(h.to ?? ''));
export const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const text = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
/** Die nächste Stunde schließt mit fünf Minuten Pause an */
export function nextHour(hours: Hour[]): Hour {
	const last = hours.at(-1);
	if (!last || !TIME.test(last.to ?? '')) return { ...HOURS[0] };
	const from = Math.min(23 * 60, minutes(last.to) + 5);
	return { from: text(from), to: text(Math.min(24 * 60 - 1, from + 45)) };
}

export const weekday = (d: Date) => (d.getDay() + 6) % 7;
/** Kalenderwoche nach ISO */
export function isoWeek(d: Date): number {
	// Der Donnerstag entscheidet, zu welchem Jahr die Woche gehört
	const thursday = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + 3 - weekday(d)));
	return 1 + Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / (7 * 86_400_000));
}
/** Welche der beiden Wochen gilt */
export const turnOf = (config: Config, d: Date): 'a' | 'b' => (config.ab && (isoWeek(d) % 2 === 1) === (config.first === 'even') ? 'b' : 'a');

export interface Lesson extends Hour {
	n: number;
	subject: string;
}
export function lessonsOf(config: Config, p: Pupil, d: Date): Lesson[] {
	const names = p[turnOf(config, d)]?.[weekday(d)] ?? [];
	return hoursOf(config).flatMap((h, i) => (names[i]?.trim() ? [{ ...h, n: i + 1, subject: names[i].trim() }] : []));
}
export interface SchoolDay {
	date: Date;
	lessons: Lesson[];
}
/** Heute, solange noch Schule ist, sonst der nächste Schultag */
export function schoolDay(config: Config, p: Pupil, now: Date, free: (d: Date) => boolean = () => false): SchoolDay | undefined {
	const minute = now.getHours() * 60 + now.getMinutes();
	for (let i = 0; i < 70; i++) {
		const date = startOfDay(now, i);
		if (free(date)) continue;
		const lessons = lessonsOf(config, p, date);
		if (lessons.length && (i || minute < minutes(lessons.at(-1)!.to))) return { date, lessons };
	}
}
/** Zwei gleiche Stunden hintereinander stehen als eine da */
export function joined(lessons: Lesson[]): (Lesson & { last: number })[] {
	const out: (Lesson & { last: number })[] = [];
	for (const l of lessons) {
		const before = out.at(-1);
		if (before && before.subject === l.subject && before.last === l.n - 1) Object.assign(before, { to: l.to, last: l.n });
		else out.push({ ...l, last: l.n });
	}
	return out;
}
const plain = (s: string) => s.trim().toLowerCase();
/** Was an diesem Tag in den Ranzen muss */
export function bringOf(config: Config, lessons: Lesson[]): string[] {
	const names = lessons.map((l) => plain(l.subject));
	const list = ((config.bring ?? []) as Config[]).filter((x) => x.thing && x.subject && names.some((n) => n === plain(x.subject) || n.startsWith(`${plain(x.subject)} `)));
	return [...new Set(list.map((x) => String(x.thing).trim()))];
}
/** Alle Fächer, die schon irgendwo stehen, für Vorschläge beim Tippen */
export const subjects = (config: Config) => [...new Set(((config.kids ?? []) as Pupil[]).flatMap((p) => [...(p.a ?? []), ...(p.b ?? [])].flat()).map((s) => (s ?? '').trim()).filter(Boolean))];
export const COMMON = ['Deutsch', 'Mathe', 'Englisch', 'Sachkunde', 'Sport', 'Kunst', 'Musik', 'Religion', 'Ethik', 'Biologie', 'Chemie', 'Physik', 'Geschichte', 'Erdkunde', 'Politik', 'Französisch', 'Latein', 'Spanisch', 'Informatik', 'Werken'];

const SUBJECTS: [RegExp, string, string][] = [
	[/deutsch|german|lesen|schreiben/, 'book-open-page-variant', '#ff8a7a'], [/mathe|math|rechnen/, 'calculator-variant', '#6aa8ff'], [/engl/, 'translate', '#f7b955'], [/franz|latein|span|ital|russ|french|latin|spanish/, 'translate', '#e6c65a'],
	[/sport|schwimm|turn|pe\b/, 'run-fast', '#5fdc9c'], [/kunst|art\b|zeichnen/, 'palette', '#e874b4'], [/musik|chor|music/, 'music-note', '#c08bff'], [/reli|ethik|philo/, 'scale-balance', '#c9b18f'],
	[/sach|hsu|heimat|science/, 'leaf', '#8fce6a'], [/bio/, 'dna', '#7bd389'], [/chem/, 'flask', '#5fd0c8'], [/phys/, 'atom', '#7fb6ff'], [/gesch|history/, 'castle', '#d8a06a'], [/erd|geo/, 'earth', '#62c2a2'],
	[/pol|sozial|wirt|gemeinschaft/, 'account-group', '#b9a5ff'], [/info|computer/, 'laptop', '#8fb4c9'], [/werk|technik|textil|handarbeit/, 'hammer-screwdriver', '#d99a5b'], [/theater|drama/, 'theater', '#ef7fa5'], [/pause|mensa|mittag|lunch/, 'silverware-fork-knife', '#aeb4bf']
];
const MORE = ['#83c5ff', '#ffb38a', '#a5e08a', '#e3a0f0', '#ffd76a', '#8fe0d8'];
export function subjectLook(name: string): { icon: string; color: string } {
	const hit = SUBJECTS.find(([re]) => re.test(plain(name)));
	return { icon: `mdi:${hit?.[1] ?? 'book-outline'}`, color: hit?.[2] ?? MORE[[...plain(name)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % MORE.length] };
}
