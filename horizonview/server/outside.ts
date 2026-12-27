import { isGermany, readAir, readUv, readWarnings, rough, type Outside } from '../src/lib/outside/outside.ts';
import { HttpError } from './store.ts';

const MINUTE = 60_000;
type Place = { latitude?: number; longitude?: number; country?: string | null };

/** Eine Quelle: gleichzeitige Anfragen teilen sich den Abruf, bei einer Störung gilt der letzte Stand noch eine Weile */
class Source<T> {
	private value?: T;
	private at = 0;
	private failed = 0;
	private running?: Promise<T | undefined>;
	private job: (lat: string, lon: string) => Promise<T>;
	private fresh: number;
	private keep: number;
	constructor(job: (lat: string, lon: string) => Promise<T>, fresh: number, keep: number) {
		this.job = job;
		this.fresh = fresh;
		this.keep = keep;
	}
	get(lat: string, lon: string): Promise<T | undefined> {
		const now = Date.now();
		const old = now - this.at < this.keep ? this.value : undefined;
		if ((old !== undefined && now - this.at < this.fresh) || now - this.failed < 2 * MINUTE) return Promise.resolve(old);
		this.running ??= this.job(lat, lon)
			.then((value) => ((this.at = Date.now()), (this.value = value)))
			.catch((error) => {
				this.failed = Date.now();
				console.error('HorizonView: Wetterdienst antwortet nicht:', (error as Error).message);
				return Date.now() - this.at < this.keep ? this.value : undefined;
			})
			.finally(() => (this.running = undefined));
		return this.running;
	}
}

/** Holt eine JSON-Antwort. Fehler nennen nur den Dienst, nie den Standort. */
async function load(address: string, query: Record<string, string>, wait: number) {
	const url = new URL(address);
	url.search = new URLSearchParams(query).toString();
	const res = await fetch(url, { signal: AbortSignal.timeout(wait) }).catch(() => undefined);
	if (!res?.ok) throw new Error(`${url.hostname} ${res?.status ?? 'nicht erreichbar'}`);
	return res.json().catch(() => {
		throw new Error(`${url.hostname}: keine lesbare Antwort`);
	});
}

/** Pollen, Luft, UV und Warnungen für zu Hause. Gefragt wird nur, wenn eine Karte oder ein Hinweis es braucht. */
export class OutsideWeather {
	private where = '';
	private place?: { lat: string; lon: string; germany: boolean; at: number };
	private sources = this.fresh();

	private fresh() {
		return {
			air: new Source(async (latitude, longitude) => readAir(await load('https://air-quality-api.open-meteo.com/v1/air-quality', { latitude, longitude, current: 'european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone', hourly: 'alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen', forecast_days: '3', timezone: 'auto' }, 10_000)), 60 * MINUTE, 6 * 60 * MINUTE),
			uv: new Source(async (latitude, longitude) => readUv(await load('https://api.open-meteo.com/v1/forecast', { latitude, longitude, daily: 'uv_index_max', forecast_days: '3', timezone: 'auto' }, 10_000)) ?? [], 3 * 60 * MINUTE, 12 * 60 * MINUTE),
			warnings: new Source(
				async (lat, lon) =>
					readWarnings(
						await load('https://maps.dwd.de/geoserver/dwd/ows', {
							service: 'WFS', version: '2.0.0', request: 'GetFeature', typeName: 'dwd:Warnungen_Gemeinden', outputFormat: 'application/json', count: '60',
							propertyName: 'EVENT,SEVERITY,DESCRIPTION,INSTRUCTION,ONSET,EXPIRES,MSGTYPE,RESPONSETYPE',
							// Erst Breite, dann Länge: So legt dieser Dienst die Punkte ab
							CQL_FILTER: `INTERSECTS(THE_GEOM,POINT(${lat} ${lon}))`
						}, 25_000)
					),
				10 * MINUTE, 60 * MINUTE
			)
		};
	}

	/** `home`: Standort aus Home Assistant */
	async get(home: () => Promise<Place>): Promise<Outside> {
		if (!this.place || Date.now() - this.place.at > 60 * MINUTE) {
			const { latitude, longitude, country } = await home();
			if (typeof latitude !== 'number' || typeof longitude !== 'number') throw new HttpError(502, 'Home Assistant kennt keinen Standort');
			this.place = { lat: rough(latitude), lon: rough(longitude), germany: isGermany(latitude, longitude, country), at: Date.now() };
		}
		const { lat, lon, germany } = this.place;
		// Umgezogen: Das Alte gilt nicht mehr
		if (this.where !== `${lat} ${lon}`) [this.where, this.sources] = [`${lat} ${lon}`, this.fresh()];
		const [air, uv, warnings] = await Promise.all([this.sources.air.get(lat, lon), this.sources.uv.get(lat, lon), germany ? this.sources.warnings.get(lat, lon) : undefined]);
		return { ...air, ...(uv?.length && { uv }), ...(warnings && { warnings }), germany };
	}
}
