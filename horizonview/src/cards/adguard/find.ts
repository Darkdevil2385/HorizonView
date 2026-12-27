import type { Config } from '$lib/types';
import { devicesOf, fill, nameOfDevice, type Found, type Home, type Pick, type Roles } from '../device';

export const ROLES: Roles = {
	switch: { in: ['switch'], is: [/(^|_)(protection|schutz)$/] },
	queries: { in: ['sensor'], is: [/(^|_)(dns_queries_today|dns_queries|home_dns_abfragen|dns_abfragen|dns_abfragen_heute)$/] },
	blocked: { in: ['sensor'], is: [/(^|_)(dns_queries_blocked|blockierte_dns_abfragen|ads_blocked_today|ads_blocked|blocked_filtering)$/] },
	percent: { in: ['sensor'], is: [/dns_queries_blocked_ratio|blocked_ratio|blocked_percentage|anteil_blockierter|ads_percentage_today|percent_ads_blocked/] },
	speed: { in: ['sensor'], is: [/processing_speed|verarbeitungsgeschwindigkeit/] }
};
const PLATFORMS = ['adguard', 'pi_hole'];
const NAMED = /adguard|pi_?hole/;

function from(device: string, ids: string[], home: Home): Config {
	const all = ids.filter((id) => id.startsWith('switch.'));
	const found = fill(ROLES, ids, home);
	const main = found.switch ?? all[0] ?? '';
	const hole = ids.some((id) => home.entry(id)?.platform === 'pi_hole' || /pi_?hole/.test(id));
	return { switch: '', queries: '', blocked: '', percent: '', speed: '', ...found, ...(main ? { switch: main } : {}), switches: all.filter((id) => id !== main), ...(hole ? { title: nameOfDevice(home.device(device)) || 'Pi-hole' } : {}) };
}

export const pick: Pick = {
	keys: ['switch', 'queries', 'blocked', 'percent', 'speed', 'switches', 'title'],
	from,
	find: (home) => {
		const list = [...devicesOf(home)].flatMap(([device, ids]): Found[] => {
			const mine = ids.filter((id) => PLATFORMS.includes(home.entry(id)?.platform ?? ''));
			const config = mine.length ? from(device, mine, home) : undefined;
			return config && (config.queries || config.blocked) ? [{ device, name: nameOfDevice(home.device(device)) || config.title || 'AdGuard', config }] : [];
		});
		if (list.length) return list;
		// Ohne Geräteliste bleibt der Name
		const ids = home.ids.filter((id) => NAMED.test(id));
		return ids.length ? [{ device: '', name: 'AdGuard', config: from('', ids, home) }] : [];
	}
};
