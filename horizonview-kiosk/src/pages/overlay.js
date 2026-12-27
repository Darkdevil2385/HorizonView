/** Einrichtung, „nicht erreichbar“ und Gerätemenü. Jeder Text kommt als Text in die Seite, nie als HTML. */
const box = document.getElementById('box');
const EN = {
	'Willkommen': 'Welcome',
	'Wo läuft HorizonView? Trag die Adresse ein, die du auch im Browser benutzt.': 'Where is HorizonView running? Enter the address you use in your browser.',
	'Adresse': 'Address',
	'z. B. 192.168.178.20:8099': 'e.g. 192.168.178.20:8099',
	'Verbinden': 'Connect',
	'Wird geprüft …': 'Checking …',
	'Im Heimnetz gefunden:': 'Found on your network:',
	'Das ist keine gültige Adresse.': 'This is not a valid address.',
	'Unter dieser Adresse antwortet niemand. Läuft HorizonView, und ist das Gerät im selben Netz?': 'Nothing answers at this address. Is HorizonView running, and is this device on the same network?',
	'Hier läuft Home Assistant, aber nicht HorizonView. Trag beim Add-on HorizonView unter Konfiguration → Netzwerk einen Port ein, z. B. 8099, und nimm ihn hier.': 'Home Assistant is running here, but not HorizonView. In the HorizonView add-on, enter a port under Configuration → Network, e.g. 8099, and use it here.',
	'Hier antwortet etwas anderes als HorizonView.': 'Something other than HorizonView answers here.',
	'Trotzdem benutzen': 'Use anyway',
	'Das Zertifikat dieser Adresse ist unbekannt. Vertraue ihm nur, wenn du es selbst eingerichtet hast.': 'The certificate of this address is unknown. Trust it only if you set it up yourself.',
	'Fingerabdruck': 'Fingerprint',
	'Diesem Zertifikat vertrauen': 'Trust this certificate',
	'Zurück': 'Back',
	'HorizonView ist gerade nicht erreichbar': 'HorizonView cannot be reached right now',
	'Dashboard wird geladen …': 'Loading dashboard …',
	'Sobald es wieder antwortet, geht es von selbst weiter.': 'It continues by itself as soon as it answers again.',
	'Jetzt versuchen': 'Try now',
	'Gerätemenü': 'Device menu',
	'Neu laden': 'Reload',
	'Mit HorizonView verbinden': 'Connect to HorizonView',
	'Mit HorizonView verbunden': 'Connected to HorizonView',
	'Dann stellst du dieses Gerät vom Handy oder PC aus ein.': 'You can then adjust this device from your phone or PC.',
	'Öffne am Handy oder PC in HorizonView Einstellungen → Wandgeräte und gib dort diesen Code ein:': 'On your phone or PC, open Settings → Wall devices in HorizonView and enter this code:',
	'Der Code gilt 10 Minuten.': 'The code is valid for 10 minutes.',
	'Einstellungen → Wandgeräte zeigt dieses Gerät.': 'Settings → Wall devices shows this device.',
	'Gerade kein Kontakt. Die App versucht es weiter.': 'No contact right now. The app keeps trying.',
	'Dieses Gerät wurde in HorizonView entfernt.': 'This device was removed in HorizonView.',
	'Das ging nicht. HorizonView braucht dafür mindestens Version 0.9.58 und eine eigene Adresse mit Port.': 'That did not work. HorizonView needs at least version 0.9.58 and its own address with a port.',
	'Verbindung trennen': 'Disconnect',
	'Wirklich trennen?': 'Really disconnect?',
	'Neuer Code': 'New code',
	'Abbrechen': 'Cancel',
	'Einen Moment …': 'One moment …',
	'Als Fenster zeigen': 'Show as window',
	'Vollbild': 'Full screen',
	'Adresse ändern': 'Change address',
	'Bildschirmtastatur': 'On-screen keyboard',
	'Bei Touch': 'On touch',
	'Immer': 'Always',
	'Aus': 'Off',
	'Abmelden': 'Sign out',
	'Wirklich abmelden?': 'Really sign out?',
	'App beenden': 'Quit app',
	'Wirklich beenden?': 'Really quit?',
	'Schließen': 'Close',
	'Anzeige und Ton': 'Display and sound',
	'Bildschirm jetzt aus': 'Turn screen off now',
	'Bildschirm': 'Screen',
	'Bildschirm aus nach': 'Turn screen off after',
	'Nie': 'Never',
	'Helligkeit': 'Brightness',
	'Nachts anders': 'Different at night',
	'Nachts gilt immer dasselbe wie am Tag.': 'The same settings apply day and night.',
	'Von': 'From',
	'Bis': 'To',
	'Tagsüber': 'Daytime',
	'Nachts': 'Night',
	'Lautstärke': 'Volume',
	'Stumm': 'Mute',
	'Ton an': 'Unmute',
	'Tonausgang': 'Sound output',
	'Testton': 'Test sound',
	'Die erste Berührung schaltet nur den Bildschirm ein.': 'The first touch only turns the screen on.',
	'Dieses Gerät kann den Bildschirm nicht abschalten, er wird nur schwarz.': 'This device cannot turn the screen off, it only goes black.',
	'Der Monitor lässt sich nicht verstellen, deshalb wird das Bild abgedunkelt.': 'The monitor cannot be adjusted, so the picture is dimmed instead.',
	'Version': 'Version',
	'Dieses Gerät': 'This device'
};
let english = false;
const t = (text) => (english ? (EN[text] ?? text) : text);

/** Kleiner Baukasten: `el('button.main', 'Text', { onclick })` */
function el(what, content = '', props = {}) {
	const [tag, ...classes] = what.split('.');
	const node = Object.assign(document.createElement(tag), props);
	node.className = classes.join(' ');
	node.append(...(Array.isArray(content) ? content : [content]));
	return node;
}
const call = (name, value) => window.kiosk.call(name, value);
/** Erst fragen, der Knopf wird dafür selbst zur Frage */
function twice(label, question, name) {
	const b = el('button.danger', t(label));
	b.onclick = () => {
		if (b.dataset.sure) return call(name);
		b.dataset.sure = '1';
		b.textContent = t(question);
		setTimeout(() => (delete b.dataset.sure, (b.textContent = t(label))), 4000);
	};
	return b;
}

function setup(state) {
	const input = el('input', '', { type: 'url', value: state.url ?? '', placeholder: t('z. B. 192.168.178.20:8099'), autocomplete: 'off', spellcheck: false, ariaLabel: t('Adresse') });
	const answer = el('div.two');
	answer.hidden = true;
	const go = el('button.main', t('Verbinden'));
	let line = answer;
	const extra = el('div.two');
	const tell = (text, bad, ...more) => {
		const next = el(bad ? 'div.note.bad' : 'div.note', text);
		line.replaceWith(next);
		line = next;
		extra.replaceChildren(...more);
	};
	async function check() {
		go.disabled = true;
		go.textContent = t('Wird geprüft …');
		const found = await call('check', { input: input.value });
		go.disabled = false;
		go.textContent = t('Verbinden');
		const anyway = () => el('button', t('Trotzdem benutzen'), { onclick: () => call('use', { url: found.url }) });
		if (found.kind === 'horizonview') return call('use', { url: found.url });
		if (found.kind === 'invalid') tell(t('Das ist keine gültige Adresse.'), true);
		else if (found.kind === 'homeassistant') tell(t('Hier läuft Home Assistant, aber nicht HorizonView. Trag beim Add-on HorizonView unter Konfiguration → Netzwerk einen Port ein, z. B. 8099, und nimm ihn hier.'), true, anyway());
		else if (found.kind === 'other') tell(t('Hier antwortet etwas anderes als HorizonView.'), true, anyway());
		else if (found.kind === 'certificate') tell(`${t('Das Zertifikat dieser Adresse ist unbekannt. Vertraue ihm nur, wenn du es selbst eingerichtet hast.')} ${t('Fingerabdruck')}: ${found.fingerprint}`, true, el('button', t('Diesem Zertifikat vertrauen'), { onclick: async () => (await call('trust', found)) && check() }));
		else tell(t('Unter dieser Adresse antwortet niemand. Läuft HorizonView, und ist das Gerät im selben Netz?'), true);
	}
	go.onclick = check;
	input.onkeydown = (e) => e.key === 'Enter' && check();
	box.replaceChildren(el('h1', state.url ? t('Adresse ändern') : t('Willkommen')), el('p', t('Wo läuft HorizonView? Trag die Adresse ein, die du auch im Browser benutzt.')), input, line, extra, go, ...(state.url ? [el('button', t('Zurück'), { onclick: () => call('close') })] : []));
	if (state.url) return;
	void call('search').then((found) => {
		if (!found?.length || input.value) return;
		tell(`${t('Im Heimnetz gefunden:')} ${found[0].host}`, false);
		input.value = found[0].host;
	});
}

function offline(state) {
	box.replaceChildren(
		el('div.spin'),
		el('h1', state.waiting ? t('Dashboard wird geladen …') : t('HorizonView ist gerade nicht erreichbar')),
		el('p', t('Sobald es wieder antwortet, geht es von selbst weiter.')),
		el('small', `${state.shown}${state.reason ? ` · ${state.reason}` : ''}`),
		el('div.two', [el('button.main', t('Jetzt versuchen'), { onclick: () => call('retry') }), el('button', t('Gerätemenü'), { onclick: () => call('menu') })])
	);
}

function menu(state) {
	const choice = (value, label) => el(state.keyboard === value ? 'button.on' : 'button', t(label), { onclick: () => call('keyboard', { value }) });
	box.replaceChildren(
		el('h1', t('Gerätemenü')),
		el('div.two', [el('button', t('Anzeige und Ton'), { onclick: () => call('display') }), el('button', t('Bildschirm jetzt aus'), { onclick: () => call('sleep') })]),
		el('div.two', [el('button', t('Neu laden'), { onclick: () => call('reload') }), el('button', t('Adresse ändern'), { onclick: () => call('setup') })]),
		el('button', t(/^(on|lost)$/.test(state.link?.status) ? 'Mit HorizonView verbunden' : 'Mit HorizonView verbinden'), { onclick: () => call('link') }),
		el('button', t(state.full ? 'Als Fenster zeigen' : 'Vollbild'), { onclick: () => call('window', { full: !state.full }) }),
		el('p', t('Bildschirmtastatur')),
		el('div.seg', [choice('touch', 'Bei Touch'), choice('always', 'Immer'), choice('off', 'Aus')]),
		el('div.two', [twice('Abmelden', 'Wirklich abmelden?', 'signOut'), twice('App beenden', 'Wirklich beenden?', 'quit')]),
		el('button.main', t('Schließen'), { onclick: () => call('close') }),
		el('small', `${t('Version')} ${state.version} · ${state.shown}${state.ip ? ` · ${t('Dieses Gerät')}: ${state.ip}` : ''}`)
	);
}

function link(state) {
	const { status, code } = state.link;
	const pair = (label) => el('button.main', t(label), { onclick: () => call('pair') });
	const back = el('button', t('Zurück'), { onclick: () => call('menu') });
	const close = el('button', t(status === 'code' ? 'Abbrechen' : 'Schließen'), { onclick: () => call('close') });
	const part = {
		'': () => [el('p', t('Dann stellst du dieses Gerät vom Handy oder PC aus ein.')), pair('Verbinden'), back],
		wait: () => [el('p', t('Einen Moment …'))],
		code: () => [el('p', t('Öffne am Handy oder PC in HorizonView Einstellungen → Wandgeräte und gib dort diesen Code ein:')), el('div.code', `${code.slice(0, 3)} ${code.slice(3)}`), el('small', t('Der Code gilt 10 Minuten.')), close],
		on: () => [el('div.note', t('Einstellungen → Wandgeräte zeigt dieses Gerät.')), twice('Verbindung trennen', 'Wirklich trennen?', 'unpair'), back],
		lost: () => [el('div.note', t('Gerade kein Kontakt. Die App versucht es weiter.')), pair('Neuer Code'), twice('Verbindung trennen', 'Wirklich trennen?', 'unpair'), back],
		gone: () => [el('div.note.bad', t('Dieses Gerät wurde in HorizonView entfernt.')), pair('Neuer Code'), twice('Verbindung trennen', 'Wirklich trennen?', 'unpair'), back],
		failed: () => [el('div.note.bad', t('Das ging nicht. HorizonView braucht dafür mindestens Version 0.9.58 und eine eigene Adresse mit Port.')), pair('Neuer Code'), back]
	}[status];
	box.replaceChildren(el('h1', t(status === 'on' ? 'Mit HorizonView verbunden' : 'Mit HorizonView verbinden')), ...part());
}
/** Schieber mit Zahl daneben. Meldet sich beim Ziehen, aber nicht bei jedem Pixel. */
function slider(label, value, min, tell) {
	const number = el('b', `${value} %`);
	let timer;
	const input = el('input.range', '', { type: 'range', min, max: 100, step: 1, value, ariaLabel: label });
	input.style.setProperty('--at', `${((value - min) / (100 - min)) * 100}%`);
	input.oninput = () => {
		number.textContent = `${input.value} %`;
		input.style.setProperty('--at', `${((input.value - min) / (100 - min)) * 100}%`);
		clearTimeout(timer);
		timer = setTimeout(() => tell(Number(input.value)), 120);
	};
	return el('div.slide', [el('div.line', [el('span', label), number]), input]);
}
function display(state) {
	const screen = structuredClone(state.screen);
	const save = (again) => {
		void call('screen', { screen });
		if (again) display({ ...state, screen });
	};
	const part = (target) => [
		el('p', t('Bildschirm aus nach')),
		el('div.seg', [1, 2, 5, 10, 30, 0].map((m) => el(target.off === m ? 'button.on' : 'button', m ? `${m} min` : t('Nie'), { onclick: () => ((target.off = m), save(true)) }))),
		slider(t('Helligkeit'), target.brightness, 10, (v) => ((target.brightness = v), save()))
	];
	const clock = (key, label) => {
		const move = (by) => {
			const at = (Number(screen.night[key].slice(0, 2)) * 60 + Number(screen.night[key].slice(3)) + by + 1440) % 1440;
			screen.night[key] = `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
			save(true);
		};
		return el('div.clock', [el('span', t(label)), el('button', '−', { onclick: () => move(-30), ariaLabel: `${t(label)} −30 min` }), el('b', screen.night[key]), el('button', '+', { onclick: () => move(30), ariaLabel: `${t(label)} +30 min` })]);
	};
	const hints = [t('Die erste Berührung schaltet nur den Bildschirm ein.')];
	if (!state.ways?.screen) hints.push(t('Dieses Gerät kann den Bildschirm nicht abschalten, er wird nur schwarz.'));
	if (!state.ways?.light) hints.push(t('Der Monitor lässt sich nicht verstellen, deshalb wird das Bild abgedunkelt.'));
	box.replaceChildren(
		el('h1', t('Anzeige und Ton')),
		el('div.columns', [
			el('section', [el('h2', screen.night.on ? t('Tagsüber') : t('Bildschirm')), ...part(screen)]),
			el('section', [
				el('div.line', [el('h2', t('Nachts')), el(screen.night.on ? 'button.switch.on' : 'button.switch', '', { role: 'switch', ariaChecked: String(screen.night.on), ariaLabel: t('Nachts anders'), onclick: () => ((screen.night.on = !screen.night.on), save(true)) })]),
				...(screen.night.on ? [clock('from', 'Von'), clock('to', 'Bis'), ...part(screen.night)] : [el('p', t('Nachts gilt immer dasselbe wie am Tag.'))])
			])
		]),
		...(state.sound ? [el('div.sound', [slider(t('Lautstärke'), state.sound.volume, 0, (value) => ((state.sound.volume = value), call('volume', { value }))), el(state.sound.muted ? 'button.on' : 'button', state.sound.muted ? t('Ton an') : t('Stumm'), { onclick: () => call('mute', { value: !state.sound.muted }) }), el('button', t('Testton'), { onclick: () => call('tone') })])] : []),
		...(state.sound?.outputs?.length > 1 ? [el('p', t('Tonausgang')), el('div.seg', state.sound.outputs.map((o) => el(o.id === state.sound.output ? 'button.on' : 'button', o.name, { onclick: () => call('output', { value: o.id }) })))] : []),
		el('small', hints.join(' ')),
		el('div.two', [el('button', t('Zurück'), { onclick: () => call('menu') }), el('button.main', t('Schließen'), { onclick: () => call('close') })])
	);
}

/** Dunkel: schwarz und undurchlässig. Nach der ersten Berührung sieht man das Dashboard, getroffen wird es noch nicht. */
let since = 0;
let leaving;
function sleeping() {
	since = 0;
	clearTimeout(leaving);
	box.replaceChildren();
}
function stir(e) {
	if (document.body.classList[0] !== 'sleep') return;
	e.preventDefault();
	e.stopImmediatePropagation();
	if (!since) {
		since = Date.now();
		document.body.classList.add('rising');
		void call('rise');
	}
	clearTimeout(leaving);
	// Monitore brauchen einen Moment. Wer in der Zeit noch einmal tippt, soll nichts schalten.
	const wait = e.type === 'pointerdown' ? 3000 : Math.max(500, 1500 - (Date.now() - since));
	leaving = setTimeout(() => call('wake'), wait);
}
for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'keydown']) window.addEventListener(type, stir, true);

function show(state) {
	english = !String(state.language).startsWith('de');
	document.documentElement.lang = english ? 'en' : 'de';
	document.body.className = state.layer;
	const page = { setup, offline, menu, display, link, sleep: sleeping }[state.layer];
	if (page) page(state);
	else box.replaceChildren();
}
window.kiosk.onState(show);
show(await call('state'));
