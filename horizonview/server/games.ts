import { plain, type Artwork } from './artwork.ts';

interface Picture {
	image_id?: string;
	alpha_channel?: boolean;
	width?: number;
	height?: number;
}
interface Game {
	name?: string;
	total_rating_count?: number;
	cover?: Picture;
	screenshots?: Picture[];
	artworks?: Picture[];
}
let login: { id: string; token: string; until: number } | undefined;

async function token(id: string, secret: string) {
	if (login?.id === id && Date.now() < login.until) return login.token;
	const res = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }), signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`IGDB-Anmeldung antwortet mit ${res.status}`);
	const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
	login = { id, token: access_token, until: Date.now() + (expires_in - 60) * 1000 };
	return access_token;
}

/** Bilder zu einem Spiel von IGDB. `undefined`: nichts gefunden */
export async function gameArtwork(id: string, secret: string, title: string): Promise<Artwork | undefined> {
	const fields = 'name,total_rating_count,cover.image_id,screenshots.image_id,artworks.image_id,artworks.alpha_channel,artworks.width,artworks.height';
	const res = await fetch('https://api.igdb.com/v4/games', {
		method: 'POST',
		headers: { 'Client-ID': id, Authorization: `Bearer ${await token(id, secret)}` },
		body: `fields ${fields}; search "${title.replace(/["\\;]/g, '')}"; limit 12;`,
		signal: AbortSignal.timeout(10_000)
	});
	if (!res.ok) throw new Error(`IGDB antwortet mit ${res.status}`);
	const wanted = plain(title);
	const score = (g: Game) => (plain(g.name) === wanted ? 1e6 : plain(g.name).startsWith(wanted) ? 1e5 : 0) + (g.total_rating_count ?? 0);
	const game = ((await res.json()) as Game[]).sort((a, b) => score(b) - score(a))[0];
	if (!game) return undefined;
	const image = (p?: Picture) => (p?.image_id ? `https://images.igdb.com/igdb/image/upload/t_1080p/${p.image_id}.webp` : undefined);
	const logo = game.artworks?.find((a) => a.alpha_channel && (a.width ?? 0) >= 2 * (a.height ?? 1));
	const picture = image(game.screenshots?.[0] ?? game.artworks?.find((a) => !a.alpha_channel) ?? game.cover);
	return picture || logo ? { picture, logo: image(logo) } : undefined;
}
