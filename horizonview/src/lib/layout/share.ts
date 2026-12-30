import type { Card, Config, Dashboard, Look, Panel, View } from '$lib/types';
import { copyCard, linkViews, transferLook } from './transfer';
import { allCards, inside, newId, renew } from './tree';

/** Von einem Dashboard in andere übertragen: Karten, Seiten und Einstellungen. Gibt es das Ziel schon, wird es angeglichen. */

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** `all`: genau wie hier, `fx`: nur die Lichtpunkte, `look`: Aussehen und Anzeige, Geräte und Namen bleiben */
export type CardPart = 'all' | 'fx' | 'look';
export const takesFx = (c: Card) => c.type === 'particles' || c.type === 'media';
/** Ziel ist eine vorhandene Karte, eine Seite für eine neue Karte oder der Bildschirmschoner */
export type Target = { card: string } | { page: string } | { saver: true };

function giveFx(config: Config, fx: unknown) {
	if (fx) config.fx = copy(fx);
	else delete config.fx;
}
export function shareCard(from: Card, source: Dashboard, to: Dashboard, targets: Target[], part: CardPart, keys: string[] = []) {
	for (const target of targets) {
		if ('saver' in target) {
			to.panel ??= {};
			giveFx(to.panel, from.config.fx);
			to.panel.light = true;
		} else if ('page' in target) copyCard(from, source, to, target.page);
		else {
			const card = to.views.flatMap(allCards).find((c) => c.id === target.card);
			if (!card) continue;
			if (part === 'fx') {
				giveFx(card.config, from.config.fx);
				if (card.type === 'media') card.config.idle = 'eye';
			} else if (part === 'look') {
				// Ein kopiertes Dashboard hat dieselben Kennungen, gemeint ist trotzdem die andere Karte
				transferLook(to, { ...from, id: '' }, [card.id], { style: true, glow: true, keys });
			} else {
				card.config = copy(from.config);
				for (const x of inside(card)) x.id = newId();
				linkViews(card.config, source, to);
				for (const key of ['style', 'frame'] as const) {
					if (from[key]) card[key] = copy(from[key]) as never;
					else delete card[key];
				}
				delete card.from;
			}
		}
	}
}

/** Ganze Seite. `replace`: diese Seite dort ersetzen, Name und Verweise auf sie bleiben. */
export function sharePage(view: View, source: Dashboard, to: Dashboard, replace?: string) {
	const next = copy(view);
	next.id = newId();
	// Die Gruppe gehört zum Menü von hier
	delete next.under;
	for (const r of next.rows) {
		r.id = newId();
		for (const c of r.columns) {
			c.id = newId();
			for (const card of c.cards) {
				renew(card);
				linkViews(card.config, source, to);
			}
		}
	}
	const at = to.views.findIndex((v) => v.id === replace);
	if (at < 0) return void to.views.push(next);
	const { id, name, hidden, under } = to.views[at];
	to.views[at] = { ...next, id, name, hidden, ...(under ? { under } : {}) };
	if (hidden === undefined) delete to.views[at].hidden;
}

export type SettingsPart = 'look' | 'wall' | 'card' | 'panel' | 'saver' | 'hints' | 'header';
/** Hängt am Gerät, nicht am Geschmack */
const DEVICE: (keyof Look)[] = ['screen', 'scale', 'maxWidth', 'effects', 'complete'];
const SAVER: (keyof Panel)[] = ['saver', 'photos', 'light', 'fx', 'images', 'folder', 'folderName', 'photoSeconds', 'photoFit', 'saverDim', 'saverShow', 'saverValues', 'saverPlace', 'nightFrom', 'nightTo'];

export function shareSettings(source: Dashboard, to: Dashboard, parts: SettingsPart[]) {
	const take = (from: object, into: object, keys: string[]) => {
		for (const k of keys) {
			const value = (from as Config)[k];
			if (value === undefined) delete (into as Config)[k];
			else (into as Config)[k] = copy(value);
		}
	};
	const keysOf = (...all: (object | undefined)[]) => [...new Set(all.flatMap((o) => Object.keys(o ?? {})))];
	if (parts.includes('look')) take(source.look, to.look, keysOf(source.look, to.look).filter((k) => ![...DEVICE, 'wall', 'card'].includes(k as keyof Look)));
	if (parts.includes('look') && to.look.navOwn) linkViews({ navOwn: to.look.navOwn }, source, to);
	for (const k of ['wall', 'card'] as const) if (parts.includes(k)) take(source.look, to.look, [k]);
	if (parts.includes('hints')) take(source, to, ['hints']);
	if (parts.includes('header')) take(source, to, ['header', 'quick', 'assist']);
	const panel = { ...to.panel };
	const saver = (k: string) => SAVER.includes(k as keyof Panel);
	if (parts.includes('saver')) take(source.panel ?? {}, panel, SAVER);
	if (parts.includes('panel')) {
		take(source.panel ?? {}, panel, keysOf(source.panel, panel).filter((k) => !saver(k)));
		// Die Startseite heißt dort vielleicht gleich, hat aber eine andere Kennung
		if (panel.homeView && !to.views.some((v) => v.id === panel.homeView)) {
			const link = { view: panel.homeView };
			linkViews(link, source, to);
			if (to.views.some((v) => v.id === link.view)) panel.homeView = link.view;
			else delete panel.homeView;
		}
	}
	if (Object.keys(panel).length) to.panel = panel;
	else delete to.panel;
}
