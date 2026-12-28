/** Fehler so aufschreiben, dass sie beim Suchen helfen und nichts über das Zuhause verraten */

export interface Raw {
	message: string;
	stack: string;
}
export const rawOf = (e: unknown): Raw => {
	const x = e as { name?: string; message?: string; stack?: string } | undefined;
	const text = typeof e === 'string' ? e : String(x?.message ?? '');
	return { message: x?.name && x.name !== 'Error' && !text.startsWith(x.name) ? `${x.name}: ${text}` : text, stack: typeof x?.stack === 'string' ? x.stack : '' };
};

/** Kein Fehler im Programm: abgebrochen, keine Verbindung, Browser spielt ohne Tippen keinen Ton ab … */
const HARMLESS = /ResizeObserver loop|^Script error\.?$|AbortError|NotAllowedError|aborted|interrupted by a|Failed to fetch|NetworkError|Load failed|dynamically imported module|Importing a module script failed|Unable to preload CSS|Lost connection|Connection lost/i;
export const harmless = (e: unknown) => {
	// Absagen von Home Assistant sind einfache Objekte oder Zahlen
	if (typeof e !== 'string' && !(e instanceof Error) && !(e as Raw | undefined)?.stack) return true;
	const { message } = rawOf(e);
	return !message || HARMLESS.test(message);
};

const PLACE = /((?:https?|chrome-extension|moz-extension|safari-web-extension|webkit-masked-url|blob):[^\s()]+?)(?::\d+){1,2}\)?(?:\s|$)/;
/** Datei, die nicht zu HorizonView gehört: eigener Code, eine Karte aus HACS, eine Erweiterung im Browser */
export function foreign(stack: string, origin: string): string | undefined {
	const at = PLACE.exec(`${stack} `)?.[1];
	if (!at) return;
	const [path] = at.split('?');
	if (at.startsWith(origin) && /\/(assets|src|node_modules|@fs)\//.test(path)) return;
	return /extension:|masked-url/.test(at) ? 'Browser-Erweiterung' : path.split('/').pop() || 'Eigener Code';
}

const DOMAINS = 'ai_task|alarm_control_panel|assist_satellite|automation|binary_sensor|button|calendar|camera|climate|conversation|counter|cover|date|datetime|device_tracker|event|fan|geo_location|group|humidifier|image|input_boolean|input_button|input_datetime|input_number|input_select|input_text|lawn_mower|light|lock|media_player|notify|number|person|plant|proximity|remote|scene|schedule|script|select|sensor|siren|stt|sun|switch|text|time|timer|todo|tts|update|vacuum|valve|water_heater|weather|zone';
/** `secrets`: Namen von Personen, Räumen und Geräten */
export function clean(text: string, secrets: string[] = []): string {
	let out = text
		// Svelte nennt im fertigen Programm nur eine Adresse, ihr Ende ist der Name des Fehlers
		.replace(/https:\/\/svelte\.dev\/e\/(\w+)/g, 'Svelte: $1')
		// Von Adressen bleibt nur die Programmdatei
		.replace(/(?:https?|wss?|blob|file|[a-z-]+-extension):\/*[^\s()'"“”]+/gi, (url) => /([\w.-]+\.(?:m?js|ts|svelte))(?:\?[^:]*)?((?::\d+)*)/.exec(url.split('/').pop() ?? '')?.slice(1).join('') || '…')
		.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '…')
		.replace(/\beyJ[\w.-]+/g, '…')
		.replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, '…')
		.replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b(?::\d+)?/g, '…')
		.replace(/\b(?=\w*\d)[A-Za-z0-9_]{24,}\b/g, '…')
		.replace(new RegExp(`(?<![\\w.])(${DOMAINS})\\.[a-z0-9_]+(?![\\w(.])`, 'g'), '$1.…');
	const names = [...new Set(secrets.map((s) => s.trim()).filter((s) => s.length > 2))].sort((a, b) => b.length - a.length);
	for (let i = 0; i < names.length; i += 200) {
		const list = names.slice(i, i + 200).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
		out = out.replace(new RegExp(`(?<![\\p{L}\\d_])(?:${list.join('|')})(?:s)?(?![\\p{L}\\d_])`, 'giu'), '…');
	}
	// In Anführungszeichen stehen Bezeichner oder Inhalte. Ein ganzer Satz ist Inhalt.
	return out.replace(/"[^"\n]*\s[^"\n]*"|"[^"\n]{40,}"/g, '"…"').replace(/„[^“\n]*“/g, '„…“').replace(/(^|[\s(])'[^'\n]*\s[^'\n]*'(?=$|[\s),.])/g, "$1'…'");
}

export function browserOf(ua: string): string {
	const app = /Home Assistant\/[\d.]+/.exec(ua)?.[0];
	const safari = /Version\/(\d+).*Safari/.exec(ua);
	const [, name, version] = /(Edg|Firefox|OPR|SamsungBrowser)\w*\/(\d+)/.exec(ua) ?? /(Chrome)\/(\d+)/.exec(ua) ?? (safari ? ['', 'Safari', safari[1]] : []);
	const system = (/Android \d+|iPhone OS \d+|iPad|Windows|CrOS/.exec(ua) ?? /Mac OS X|Linux/.exec(ua))?.[0];
	const names: Record<string, string> = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet' };
	return [app, name && `${names[name] ?? name} ${version}`, system?.replace('iPhone OS', 'iOS').replace('Mac OS X', 'macOS')].filter(Boolean).join(', ') || '?';
}

const LONGEST = 7000;
/** Formular bei GitHub, schon ausgefüllt. Zu lange Adressen lehnt GitHub ab, dann fehlen die letzten Zeilen. */
export function filled(form: string, fields: { title: string; version: string; was: string; geraet: string; technik: string }): string {
	if (!form.includes('?template=')) return form;
	let lines = fields.technik.split('\n');
	for (;;) {
		const all = { ...fields, title: `Fehler: ${fields.title.replace(/\s+/g, ' ').slice(0, 110)}`, was: fields.was.slice(0, 1200), technik: lines.join('\n') };
		const url = form + Object.entries(all).map(([k, v]) => (v ? `&${k}=${encodeURIComponent(v)}` : '')).join('');
		if (url.length <= LONGEST || !lines.length) return url;
		lines = lines.length > 1 ? lines.slice(0, -1) : lines[0].length > 200 ? [lines[0].slice(0, lines[0].length / 2)] : [];
	}
}
