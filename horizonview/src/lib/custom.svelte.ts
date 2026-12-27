import type { CardDef, Field } from '$cards/types';
import { SvelteMap } from 'svelte/reactivity';
import { app } from './app.svelte';
import { ha } from './ha/ha.svelte';
import { fromHa } from './import/action';
import { ownWorlds } from './layout/ownWorlds.svelte';
import { theme } from './theme.svelte';

/**
 * Eigener Code meldet Karten an: `window.horizonview.registerCard({ element, name, fields, defaults })`.
 * `window.horizon` ist dasselbe Objekt, damit Karten für das alte Horizon weiterlaufen.
 */
export interface CustomCard {
	kind: string;
	element: string;
	name: string;
	help: string;
	fields: Field[];
	defaults: Record<string, unknown>;
}
export const customCards = new SvelteMap<string, CustomCard>();

const FIELD: Record<string, (f: any) => object> = {
	entity: (f) => ({ type: 'entity', domains: f.domains }),
	entities: (f) => ({ type: 'entities', domains: f.domains }),
	template: () => ({ type: 'text', long: true }),
	textarea: () => ({ type: 'text', long: true }),
	select: (f) => ({ type: 'select', options: (f.options ?? []).map((o: any) => (typeof o === 'object' ? [String(o.value), String(o.label ?? o.value)] : [String(o), String(o)])) }),
	boolean: () => ({ type: 'toggle' }),
	number: (f) => ({ type: 'number', min: f.min ?? -1e6, max: f.max ?? 1e6, step: f.step }),
	icon: () => ({ type: 'icon' }),
	image: () => ({ type: 'image' }),
	color: () => ({ type: 'color' })
};

export function registerCard(raw: any): string {
	const element = String(raw?.element ?? '').trim();
	if (!/^[a-z][a-z0-9]*-[a-z0-9-]*$/.test(element)) throw new Error(`registerCard: „element“ braucht einen Namen mit Bindestrich, war „${element}“`);
	const kind = String(raw.type ?? element).replace(/^custom:/, '');
	const fields = (Array.isArray(raw.fields) ? raw.fields : []).filter((f: any) => f?.key).map((f: any) => ({ key: String(f.key), label: String(f.label ?? f.key), hint: f.hint, placeholder: f.placeholder, ...(FIELD[f.type]?.(f) ?? { type: 'text' }) })) as Field[];
	customCards.set(kind, { kind, element, name: String(raw.name ?? kind), help: String(raw.description ?? ''), fields, defaults: { ...raw.defaults } });
	return `custom:${kind}`;
}

/** Angemeldete Karten in der Form, die die Kartenauswahl kennt */
export const customDefs = (base: CardDef): CardDef[] => [...customCards.values()].map((c) => ({ ...base, name: c.name, help: c.help || base.help, fields: c.fields, create: () => ({ ...c.defaults, kind: c.kind }) }));

export const states = () => Object.fromEntries(ha.all().map((e) => [e.entity_id, e]));
export const hass = () => ({ states: states(), language: document.documentElement.lang, callService: (domain: string, service: string, data?: Record<string, unknown>) => ha.call(`${domain}.${service}`, data) });

/** Ruft `fn` höchstens einmal je Bild auf, sobald sich irgendein Gerät ändert */
export function onStates(fn: () => void): () => void {
	let frame = 0;
	const stop = ha.onChange(() => (frame ||= requestAnimationFrame(() => ((frame = 0), fn()))));
	return () => (stop(), cancelAnimationFrame(frame));
}

function install() {
	const api = {
		version: 1,
		registerCard: (def: unknown) => {
			try {
				return registerCard(def);
			} catch (e) {
				console.error(e);
				app.say((e as Error).message, true);
			}
		},
		get states() {
			return states();
		},
		subscribe: (fn: (s: ReturnType<typeof states>) => void) => (fn(states()), onStates(() => fn(states()))),
		callService: (domain: string, service: string, data?: Record<string, unknown>) => ha.call(`${domain}.${service}`, data),
		subscribeTemplate: (template: string, fn: (result: unknown) => void) => ha.subscribe<{ result?: unknown }>({ type: 'render_template', template }, (d) => fn(d.result)),
		toast: (text: string, kind = 'info') => app.say(String(text), kind === 'err'),
		openEntity: (id: string) => app.details(id),
		action: (a: any) => app.run(fromHa(a, app.dash?.views ?? []), a?.entity_id),
		get theme() {
			return { name: app.dash?.name, mode: theme.light ? 'light' : 'dark' };
		},
		navigate: (name: string) => {
			const view = app.dash?.views.find((v) => v.name.toLowerCase() === String(name).toLowerCase());
			if (view) app.go(view.id);
			return Boolean(view);
		}
	};
	Object.assign(window, { horizonview: api, horizon: api });
	window.dispatchEvent(new CustomEvent('horizon-ready', { detail: { version: 1 } }));
}

/** Eigenes CSS und JavaScript laden. Mit `?safe=1` bleibt beides aus, falls es die Seite kaputt macht. */
/** Hängt eigenes CSS ans Ende und liest daraus eigene Designs */
export const useCss = (href: string) =>
	document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, id: 'hv-custom-css', onload: (e: Event) => ownWorlds.read((e.target as HTMLLinkElement).sheet) }));
export function loadCustom(code: { js?: string; css?: string } | undefined) {
	install();
	if (!code || new URLSearchParams(location.search).get('safe') === '1') return;
	if (code.css) useCss(`hv/code/custom.css?v=${code.css}`);
	if (code.js) document.head.append(Object.assign(document.createElement('script'), { src: `hv/code/custom.js?v=${code.js}`, onerror: () => console.error('Eigenes JavaScript nicht geladen') }));
}
