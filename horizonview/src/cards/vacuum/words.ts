import { t } from '$lib/i18n';

export const WORDS: Record<string, string> = {
	sweeping: 'Saugen', mopping: 'Wischen', sweeping_and_mopping: 'Saugen & Wischen', mopping_after_sweeping: 'Erst saugen, dann wischen', vacuum_and_mop: 'Saugen & Wischen', mop_after_vacuum: 'Erst saugen, dann wischen',
	quiet: 'Leise', silent: 'Leise', standard: 'Standard', strong: 'Stark', turbo: 'Turbo', slightly_dry: 'Leicht feucht', moist: 'Feucht', wet: 'Nass',
	vacuum: 'Saugen', mop: 'Wischen', vac_only: 'Saugen', vac_and_mop: 'Saugen & Wischen', vacuum_only: 'Saugen', mop_only: 'Wischen', vacuum_and_mop_together: 'Saugen & Wischen',
	min: 'Minimal', max: 'Maximal', 'max+': 'Maximal+', max_plus: 'Maximal+', extra_silence: 'Sehr leise', gentle: 'Sanft', balanced: 'Ausgewogen', normal: 'Normal', eco: 'Sparsam', performance: 'Kraftvoll', auto: 'Automatisch', automatic: 'Automatisch', smart: 'Automatisch', custom: 'Eigene',
	low: 'Wenig', moderate_low: 'Eher wenig', medium: 'Mittel', moderate_high: 'Eher viel', high: 'Viel', ultrahigh: 'Sehr viel', extreme: 'Sehr viel', mild: 'Leicht', intense: 'Intensiv', narrow: 'Eng', area_then_walls: 'Erst Fläche, dann Wände', walls_first: 'Erst Wände', fast: 'Schnell', deep_plus: 'Sehr gründlich',
	quick: 'Schnell', intensive: 'Intensiv', deep: 'Gründlich', customize: 'Eigene', off: 'Aus', by_area: 'Nach Fläche', by_time: 'Nach Zeit', by_room: 'Nach Raum', routine_cleaning: 'Normal', deep_cleaning: 'Tiefenreinigung'
};
/** Begriffe der Integrationen in Alltagssprache */
export const word = (v: string) => /^min_\d+$/.test(v) ? `${v.slice(4)} min` : t(WORDS[v.toLowerCase().replace(/[\s-]+/g, '_')] ?? v.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()));
