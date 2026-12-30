import type { Notice } from './ha/ha.svelte';
import { t } from './i18n';

/** Eintrag im Protokoll von Home Assistant (`system_log/list`) */
export interface LogEntry {
	name: string;
	/** Gleiche Stelle, verschiedene Texte: höchstens fünf, der neueste zuletzt */
	message: string[];
	level: string;
	source?: [string, number];
	timestamp: number;
	first_occurred?: number;
	exception?: string;
	count?: number;
}
/** Welche Stelle im Protokoll gemeint ist: `text` steht darin, sonst zählt die Zeit (Millisekunden) */
export interface LogPlace {
	text?: string;
	at?: number;
}
export interface Told {
	title: string;
	text: string;
	icon: string;
	level: 'info' | 'warn' | 'bad';
	/** Nur wenn dazu etwas im Protokoll steht */
	log?: LogPlace;
}

/** Adresse im eigenen Netz, auch über Tailscale */
export const isLocal = (ip: string) => /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd][\da-f]{2}:|fe[89ab][\da-f]:)/i.test(ip.replace(/^::ffff:/i, ''));

const CLOUDS: [RegExp, string][] = [
	[/googleusercontent\.com$/i, 'Google'],
	[/amazonaws\.com$/i, 'Amazon'],
	[/(azure|cloudapp)\.(com|net)$/i, 'Microsoft'],
	[/(your-server\.de|hetzner\.(com|de))$/i, 'Hetzner'],
	[/digitalocean\.com$/i, 'DigitalOcean'],
	[/linode(usercontent)?\.com$/i, 'Linode'],
	[/(ovh\.(net|com|ca)|kimsufi\.com)$/i, 'OVH'],
	[/contabo(server)?\.(net|com|de)$/i, 'Contabo']
];
const LOGIN = /invalid authentication from (\S+) \(([^)\s]+)\)/i;
const BANNED = /(?:too many login attempts from|banned ip) (\S+)/i;

/** Einfaches Markdown als reiner Text: Links und Sternchen auflösen, kein HTML */
export const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#]{1,3}/g, '');

/** Sagt in einfachen Worten, was eine Meldung von Home Assistant bedeutet. Unbekannte bleiben, wie sie sind. */
export function tell(n: Notice): Told {
	const at = Date.parse(n.created_at ?? '') || undefined;
	const login = LOGIN.exec(n.message);
	if (login) {
		const [, host, ip] = login;
		const log = { text: `(${ip})`, at };
		const from = host === ip ? ip : `${host} (${ip})`;
		if (isLocal(ip)) return { title: t('Anmeldung im Heimnetz fehlgeschlagen'), icon: 'mdi:account-alert-outline', level: 'warn', log, text: `${t('Ein Gerät in deinem Netz wollte auf Home Assistant zugreifen, aber die Anmeldung stimmte nicht. Oft ist es ein Handy, Tablet oder Programm mit altem Passwort. Melde dich dort neu an.')}\n${t('Gerät: {name}', { name: from })}` };
		const cloud = CLOUDS.find(([host_]) => host_.test(host))?.[1];
		return {
			title: t('Fremder Zugriff abgewiesen'), icon: 'mdi:shield-alert-outline', level: 'warn', log,
			text: [
				t('Aus dem Internet wollte jemand auf dein Home Assistant zugreifen. Die Anmeldung stimmte nicht, der Zugriff wurde abgewiesen.'),
				cloud ? t('Die Adresse {ip} gehört zu einem Rechenzentrum von {name}. Von dort suchen oft Programme wahllos das Internet ab.', { ip, name: cloud }) : `${t('Adresse: {name}', { name: from })}. ${t('Warst du das selbst, zum Beispiel unterwegs mit dem Handy, melde dich dort neu an.')}`
			].join('\n')
		};
	}
	const banned = BANNED.exec(n.message);
	if (banned) return { title: t('Adresse gesperrt'), icon: 'mdi:shield-lock-outline', level: 'warn', log: { text: banned[1], at }, text: t('Von {ip} kamen zu viele falsche Anmeldungen. Home Assistant lässt diese Adresse nicht mehr herein. War es dein eigenes Gerät, lösche die Adresse in der Datei ip_bans.yaml und starte Home Assistant neu.', { ip: banned[1] }) };
	if (n.notification_id === 'invalid_config') {
		const names = [...n.message.matchAll(/^\s*- \[?([^\]\n(]+)/gm)].map((x) => x[1].trim());
		if (names.length) return { title: names.length === 1 ? t('Eine Integration startet nicht') : t('{n} Integrationen starten nicht', { n: names.length }), icon: 'mdi:puzzle-remove-outline', level: 'warn', log: { at }, text: `${names.join(', ')}\n${t('Der Grund steht im Protokoll.')}` };
	}
	return { title: n.title || t('Meldung'), text: plain(n.message), icon: 'mdi:home-assistant', level: 'info', ...(/\blogs?\b|protokoll/i.test(n.message) ? { log: { at } } : {}) };
}

/** Der gemeinte Eintrag und der Text darin. Ohne Treffer der zeitlich nächste, höchstens zwei Minuten entfernt. */
export function locate(entries: LogEntry[], place: LogPlace | undefined): { entry: number; line: number } | undefined {
	if (!place) return;
	const { text, at } = place;
	const far = (e: LogEntry) => Math.abs(e.timestamp * 1000 - (at ?? 0));
	const nearest = (list: number[]) => (at ? list.sort((a, b) => far(entries[a]) - far(entries[b])) : list)[0];
	if (text) {
		const hit = nearest(entries.flatMap((e, i) => (e.message.some((m) => m.includes(text)) ? [i] : [])));
		return hit === undefined ? undefined : { entry: hit, line: entries[hit].message.findLastIndex((m) => m.includes(text)) };
	}
	const hit = at ? nearest(entries.flatMap((e, i) => (far(e) < 120_000 ? [i] : []))) : undefined;
	return hit === undefined ? undefined : { entry: hit, line: entries[hit].message.length - 1 };
}

const BROWSERS: [RegExp, string][] = [[/Home ?Assistant/i, 'Home Assistant App'], [/Edg/, 'Edge'], [/OPR/, 'Opera'], [/Firefox/, 'Firefox'], [/Chrome/, 'Chrome'], [/Safari/, 'Safari']];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']];

/** Was der Anmeldeversuch im Protokoll verrät, für Menschen */
export function loginFacts(message: string): [label: string, value: string][] {
	const login = LOGIN.exec(message);
	if (!login) return [];
	const [, host, ip] = login;
	const url = /Requested URL: '([^']*)'/.exec(message)?.[1];
	const agent = /Requested URL: '[^']*'\.? \((.*)\)\s*$/s.exec(message)?.[1];
	const wanted = url && (/^\/auth\//.test(url) ? t('Anmeldeseite, Name oder Passwort war falsch') : /^\/api\/websocket/.test(url) ? t('Dashboard oder App, die Anmeldung gilt nicht mehr') : /^\/api\//.test(url) ? t('Schnittstelle für Programme, ohne gültige Anmeldung') : '');
	const known = (list: [RegExp, string][]) => list.find(([x]) => agent && x.test(agent))?.[1];
	const program = [known(BROWSERS), known(SYSTEMS)].filter(Boolean).join(', ') || agent;
	return [
		[t('Woher'), `${isLocal(ip) ? t('Heimnetz') : t('Internet')}, ${host === ip ? ip : `${ip}, ${host}`}`],
		...(url ? [[t('Aufgerufen'), wanted ? `${wanted} (${url})` : url] as [string, string]] : []),
		...(program ? [[t('Gibt sich aus als'), program] as [string, string]] : [])
	];
}

/** Lesbarer Name der Stelle, z. B. „caldav“ statt „homeassistant.components.caldav.calendar“ */
export const partOf = (name: string) => /^(?:homeassistant\.components|custom_components)\.([^.]+(?:\.ban$)?)/.exec(name)?.[1].replace('http.ban', t('Anmeldung')).replace(/_/g, ' ') ?? (name.startsWith('frontend.') ? t('Oberfläche') : name);
