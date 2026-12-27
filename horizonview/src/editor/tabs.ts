import type { CardTab } from '$lib/app.svelte';
import { t } from '$lib/i18n';
import type { Card } from '$lib/types';

/** Reiter beim Bearbeiten einer Karte. Ein Punkt zeigt, wo schon etwas eingestellt ist. */
export function cardTabs(card: Card): [CardTab, string, boolean?][] {
	const { style, frame } = card;
	return [
		['content', t('Inhalt')],
		['look', t('Aussehen'), Boolean((style && Object.keys(style).length) || frame?.glow)],
		['when', t('Anzeigen wann'), Boolean(frame?.visible?.length || frame?.screen || (frame?.time && Object.keys(frame.time).length))],
		['more', t('Mehr')]
	];
}
