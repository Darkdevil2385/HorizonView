import { t } from '$lib/i18n';

/** Schnellwahl einer neuen Karte */
export const samples = () => [
	{ name: t('Tee'), icon: 'mdi:tea', minutes: 4 },
	{ name: t('Eier'), icon: 'mdi:egg-outline', minutes: 7 },
	{ name: t('Nudeln'), icon: 'mdi:pasta', minutes: 10 },
	{ name: t('Pizza'), icon: 'mdi:pizza', minutes: 15 }
];
