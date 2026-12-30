/** Maße einer Gestalt auf ihrem Blatt. Alle Blätter sind gleich groß und stehen unten auf der Kante. */
export const SIZE = 1254;

export interface Body {
	/** Bildpunkte je Einheit, Mitte und Boden */
	px: number;
	x: number;
	ground: number;
	/** Höhe, dazu wie weit sie nach links und rechts reicht, in Einheiten */
	tall: number;
	left: number;
	right: number;
	/** Zum Blinzeln: Mitte beider Augen und Halbmesser. `lid`: Farbe des Lids, leer: wie das Fell darüber */
	eyes?: { at: [number, number][]; wide: number; high: number; lid?: [number, number, number] };
	/** Wo der Schwanz beginnt, bis zu welcher Höhe er reicht und wie lang er ist, in Einheiten. `wag`: so weit wedelt er */
	tail?: { from: number; top: number; long: number; wag?: number };
	/** Ab hier beginnt der Kopf, in Einheiten */
	head?: number;
	/** So stark färbt das Design das Fell, 0 bis 1 */
	tint?: number;
	/** Leuchtende Haarspitzen, die auf hellem Grund dunkler sein müssen */
	tips?: boolean;
}
