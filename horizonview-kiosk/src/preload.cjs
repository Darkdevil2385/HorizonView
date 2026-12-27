/**
 * Läuft neben jeder Seite, aber getrennt von ihr: Die Seite sieht davon nichts und bekommt keine Rechte.
 * Zuständig für die Bildschirmtastatur, das Antippen der Ecke und den Zurück-Knopf.
 */
const { contextBridge, ipcRenderer } = require('electron');
const arg = (name) => process.argv.find((a) => a.startsWith(`--hvk-${name}=`))?.split('=')[1];
const role = arg('role');
let mode = arg('keyboard') ?? 'touch';
const english = !navigator.language.startsWith('de');

if (role === 'local')
	contextBridge.exposeInMainWorld('kiosk', {
		call: (name, value) => ipcRenderer.invoke('local', name, value),
		onState: (fn) => ipcRenderer.on('state', (_e, state) => fn(state))
	});
ipcRenderer.on('keyboard', (_e, value) => {
	mode = value;
	if (value === 'off') hide();
});

// ---------- Berührungen ----------
let touch = false;
let told = 0;
let taps = [];
window.addEventListener(
	'pointerdown',
	(e) => {
		touch = e.pointerType === 'touch';
		if (Date.now() - told > 5000) {
			told = Date.now();
			ipcRenderer.send('input');
		}
		// Fünfmal schnell oben links: Gerätemenü
		if (role !== 'page') return;
		taps = e.clientX < 70 && e.clientY < 70 ? [...taps.filter((t) => Date.now() - t < 2500), Date.now()] : [];
		if (taps.length < 5) return;
		taps = [];
		ipcRenderer.send('corner');
	},
	true
);

if (role === 'page') {
	let called = 0;
	// Sagt der Seite: Das Bild kommt erst, mit dem Ton bitte auf `hv-sound` warten
	ipcRenderer.on('sound', () => window.dispatchEvent(new Event('hv-sound')));
	window.addEventListener('hv-wake', (e) => {
		if (document.visibilityState !== 'visible') e.preventDefault();
		if (Date.now() - called < 1000) return;
		called = Date.now();
		ipcRenderer.send('wake');
	});
}

// ---------- Tastatur ----------
const LETTERS = english ? ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'] : ['1234567890', 'qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß'];
const SIGNS = ['1234567890', '@#€%&-+()/', '*"\':;!?_=~', '[]{}<>\\|^$'];
const NUMBERS = ['123', '456', '789', ',0.'];
let host;
let board;
let page = 'letters';
let shift = false;
let field;
let hiding;

const TEXTY = new Set(['text', 'search', 'url', 'email', 'password', 'tel', 'number', '']);
function editable(el) {
	if (!(el instanceof Element)) return false;
	if (el.matches('input')) return TEXTY.has(el.getAttribute('type')?.toLowerCase() ?? '') && !el.readOnly && !el.disabled;
	return (el.matches('textarea') && !el.readOnly && !el.disabled) || el.isContentEditable;
}
const CSS = `
:host { all: initial; position: fixed; inset: auto 0 0 0; width: 100%; margin: 0; padding: 0; border: 0; background: none; z-index: 2147483647; display: block; }
:host(.top) { inset: 0 0 auto 0; }
.board { box-sizing: border-box; display: grid; gap: 7px; width: min(100%, 1100px); height: clamp(230px, 38vh, 370px); margin: 0 auto; padding: 10px; border-radius: 20px 20px 0 0; background: #1c1f2bf5; box-shadow: 0 0 50px #0009; font: 600 20px system-ui, sans-serif; user-select: none; touch-action: none; }
:host(.top) .board { border-radius: 0 0 20px 20px; }
.row { display: flex; gap: 7px; justify-content: center; min-height: 0; }
button { all: unset; box-sizing: border-box; flex: 1 1 0; display: grid; place-items: center; border-radius: 11px; background: #ffffff1c; color: #fff; cursor: pointer; }
button:active, button.on { background: #7fe3cd; color: #10241f; }
.wide { flex-grow: 1.7; font-size: 17px; }
.space { flex-grow: 5; }
.go { background: #7fe3cd; color: #10241f; }
`;
function make(label, press, className = '', repeat = false) {
	const b = document.createElement('button');
	b.textContent = label;
	b.className = className;
	b.tabIndex = -1;
	b.addEventListener('pointerdown', () => {
		press();
		if (!repeat) return;
		let timer = setTimeout(function again() {
			press();
			timer = setTimeout(again, 70);
		}, 450);
		const stop = () => clearTimeout(timer);
		for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, stop, { once: true });
	});
	return b;
}
const key = (value) => ipcRenderer.send('key', value);
function draw() {
	const rows = page === 'numbers' ? NUMBERS : page === 'signs' ? SIGNS : LETTERS;
	const lines = rows.map((line, i) => {
		const row = document.createElement('div');
		row.className = 'row';
		const last = i === rows.length - 1;
		if (last && page === 'letters') row.append(make('⇧', () => ((shift = !shift), draw()), shift ? 'wide on' : 'wide'));
		for (const c of line) {
			const text = shift && page === 'letters' && c !== 'ß' ? c.toUpperCase() : c;
			row.append(make(text, () => {
				key({ text });
				if (shift) ((shift = false), draw());
			}));
		}
		if (last) row.append(make('⌫', () => key({ key: 'Backspace' }), 'wide', true));
		return row;
	});
	const bottom = document.createElement('div');
	bottom.className = 'row';
	const other = page === 'letters' ? 'signs' : 'letters';
	bottom.append(make(other === 'signs' ? '?#+' : 'ABC', () => ((page = other), draw()), 'wide'));
	if (page !== 'numbers') bottom.append(make('◀', () => key({ key: 'Left' }), '', true), make('.', () => key({ text: '.' })), make(' ', () => key({ text: ' ' }), 'space'), make('-', () => key({ text: '-' })), make('▶', () => key({ key: 'Right' }), '', true));
	bottom.append(make('↵', () => key({ key: 'Enter' }), 'wide go'), make('▾', hide, 'wide'));
	board.replaceChildren(...lines, bottom);
}
function reveal(el) {
	clearTimeout(hiding);
	field = el;
	const type = el.getAttribute('type')?.toLowerCase();
	const mode = el.getAttribute('inputmode');
	page = type === 'number' || type === 'tel' || mode === 'numeric' || mode === 'decimal' ? 'numbers' : 'letters';
	shift = false;
	if (!host) {
		host = document.createElement('div');
		const root = host.attachShadow({ mode: 'closed' });
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(CSS);
		root.adoptedStyleSheets = [sheet];
		board = document.createElement('div');
		board.className = 'board';
		root.append(board);
		// Das Feld behält den Cursor, und die Seite hält Tippen nicht für „daneben geklickt“
		for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'click', 'touchend']) host.addEventListener(type, (e) => (e.preventDefault(), e.stopPropagation()), { passive: false });
	}
	draw();
	// In einem Dialog wäre alles außerhalb gesperrt
	const home = el.closest?.('dialog[open]') ?? document.documentElement;
	if (host.parentNode !== home) home.append(host);
	host.setAttribute('popover', 'manual');
	if (!host.matches(':popover-open')) host.showPopover();
	place();
}
/** Unten, außer das Feld läge darunter */
function place() {
	host.className = '';
	const [box, height] = [field.getBoundingClientRect(), board.offsetHeight];
	if (box.bottom + 8 < innerHeight - height) return;
	if (box.top - 8 > height) host.className = 'top';
	else field.scrollIntoView({ block: 'start' });
}
function hide() {
	clearTimeout(hiding);
	if (host?.isConnected) host.remove();
	field = undefined;
}
window.addEventListener(
	'focusin',
	(e) => {
		const el = e.composedPath()[0];
		if (!editable(el)) return;
		if (mode === 'always' || (mode === 'touch' && touch)) reveal(el);
	},
	true
);
// Beim zweiten Tipp ins selbe Feld gibt es kein neues focusin
window.addEventListener(
	'click',
	(e) => {
		const el = e.composedPath()[0];
		if (!field && editable(el) && (mode === 'always' || (mode === 'touch' && touch))) reveal(el);
	},
	true
);
window.addEventListener('focusout', () => {
	clearTimeout(hiding);
	hiding = setTimeout(() => {
		let el = document.activeElement;
		while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
		if (!editable(el)) hide();
	}, 200);
}, true);

// ---------- Fremde Webseite ----------
if (role === 'extern')
	window.addEventListener('DOMContentLoaded', () => {
		const box = document.createElement('div');
		const root = box.attachShadow({ mode: 'closed' });
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(`:host { all: initial; position: fixed; inset: auto auto 18px 18px; margin: 0; padding: 0; border: 0; background: none; z-index: 2147483646; } button { all: unset; padding: 14px 22px; border-radius: 26px; background: #1c1f2b; color: #fff; font: 650 17px system-ui, sans-serif; box-shadow: 0 4px 26px #0008; cursor: pointer; }`);
		root.adoptedStyleSheets = [sheet];
		const b = document.createElement('button');
		b.textContent = english ? '← Back to dashboard' : '← Zurück zum Dashboard';
		b.addEventListener('click', () => ipcRenderer.send('back'));
		root.append(b);
		document.documentElement.append(box);
	});
