import type { CardDef } from './types';

/** Jede Karte ist ein Ordner mit `index.ts`. Ein neuer Ordner genügt, eine Liste zum Pflegen gibt es nicht. */
const modules = import.meta.glob<{ default: CardDef }>('./*/index.ts', { eager: true });

export const cards: CardDef[] = Object.values(modules)
	.map((m) => m.default)
	.sort((a, b) => a.name.localeCompare(b.name, 'de'));

const byType = new Map(cards.map((c) => [c.type, c]));
export const cardDef = (type: string) => byType.get(type);
