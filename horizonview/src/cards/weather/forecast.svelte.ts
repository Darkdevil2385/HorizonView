import { ha } from '$lib/ha/ha.svelte';

export interface Forecast {
	datetime: string;
	condition?: string;
	temperature?: number;
	templow?: number;
	precipitation_probability?: number;
	precipitation?: number;
}

const DAY: Record<string, string> = {
	sunny: 'clear-day', 'clear-night': 'clear-night', partlycloudy: 'partly-cloudy-day', cloudy: 'cloudy', rainy: 'rain', pouring: 'rain',
	snowy: 'snow', 'snowy-rainy': 'sleet', fog: 'fog', hail: 'hail', lightning: 'thunderstorms', 'lightning-rainy': 'thunderstorms-rain',
	windy: 'wind', 'windy-variant': 'wind', exceptional: 'overcast'
};
const NAMES: Record<string, string> = {
	sunny: 'Sonnig', 'clear-night': 'Klar', partlycloudy: 'Leicht bewölkt', cloudy: 'Bewölkt', rainy: 'Regen', pouring: 'Starkregen',
	snowy: 'Schnee', 'snowy-rainy': 'Schneeregen', fog: 'Nebel', hail: 'Hagel', lightning: 'Gewitter', 'lightning-rainy': 'Gewitter mit Regen',
	windy: 'Windig', 'windy-variant': 'Windig', exceptional: 'Unwetter'
};
export const weatherName = (state = '') => NAMES[state] ?? state;
export function weatherIcon(state = '', night = false): string {
	const name = night && state === 'partlycloudy' ? 'partly-cloudy-night' : night && state === 'sunny' ? 'clear-night' : (DAY[state] ?? 'not-available');
	return `./weather/${name}.svg`;
}

/** Vorhersage live abonnieren. In einem `$effect` benutzen. */
export function watchForecast(id: string, type: 'daily' | 'hourly', onData: (list: Forecast[]) => void) {
	return ha.subscribe<{ forecast: Forecast[] | null }>(
		{ type: 'weather/subscribe_forecast', entity_id: id, forecast_type: type },
		(data) => onData(data.forecast ?? [])
	);
}
