import { readable } from '$lib/design';
import type { Note } from '$lib/shared/shared';
import type { Config } from '$lib/types';

/** Papierfarben, hell genug für dunkle Schrift */
export const PAPER = ['#ffe27a', '#ffc9a3', '#ffb8c9', '#c3e8a5', '#a8dcf2', '#d3c4f5', '#ffffff'];
/** Farbe eines Zettels, ohne eigene die der Karte */
export const paperOf = (n: Pick<Note, 'color'>, config: Config) => n.color || (/^#[0-9a-f]{6}$/i.test(config.color ?? '') ? (config.color as string) : PAPER[0]);
export const ink = (paper: string) => (readable(paper) === '#ffffff' ? '#ffffff' : '#262215');
/** Neigung zwischen -1,6 und 1,6 Grad, für jeden Zettel fest */
export const tiltOf = (id: string) => (([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 33) - 16) / 10;
