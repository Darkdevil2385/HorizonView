import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, nameOf } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { devicesOf, findRole, nameOfDevice, type Home, type Pick, type Role } from '../device';

const PERCENT = /^%$/;
/** Ein Gerät aus dem Netzwerk: Router, NAS, Server. Schlüssel von FRITZ!Box, UniFi, Synology, QNAP, Proxmox, ASUS, System Monitor, Glances und Portainer. */
const CPU: Role = { in: ['sensor'], unit: PERCENT, is: [/(^|_)(cpu_total_load|cpu_usage|device_cpu_utilization|cpu_utilization|processor_use|cpu_use_percent|node_cpu|cpu_usage_total|cpu_load|cpu|prozessor|prozessorauslastung|cpu_auslastung)$/], not: /core|kern|_(other|system|user)_|gpu/ };
const MEMORY: Role = { in: ['sensor'], unit: PERCENT, is: [/(^|_)(memory_real_usage|memory_usage|device_memory_utilization|memory_utilization|memory_use_percent|memory_percent_used|node_memory_percentage|memory_usage_percentage|memory_percentage|ram_usage|arbeitsspeicher\w*|speicherauslastung)$/], not: /swap|gpu/ };
const DISK: Role = { in: ['sensor'], unit: PERCENT, is: [/volume_percentage_used|(^|_)storage_used_percentage|storage_usage_percentage|disk_use_percent|disk_usage|partition_percentage_used|(^|_)volume_used|festplatte\w*|speicherplatz\w*/], not: /free|frei|io_|smart/, many: true };
/** Werte in der Reihenfolge, in der man sie wissen will */
const VALUES: Role[] = [
	{ in: ['sensor'], is: [/(^|_)(kb_s_received|download_speed|speedtest_download|download|network_down|network_in|throughput_network_in\w*)$/], not: /total|max|link|gb_|packets/ },
	{ in: ['sensor'], is: [/(^|_)(kb_s_sent|upload_speed|speedtest_upload|upload|network_up|network_out|throughput_network_out\w*)$/], not: /total|max|link|gb_|packets/ },
	{ in: ['sensor'], is: [/(^|_)(speedtest_ping|ping|wan_latency)$/] },
	{ in: ['sensor'], unit: /^°/, is: [/(^|_)(cpu_temperature|cpu_temp|processor_temperature|temperature|system_temp|device_temperature|temperatur)$/], class: ['temperature'], not: /disk|drive|volume|festplatte|ghz/ },
	{ in: ['sensor'], is: [/(^|_)(device_clients|devices_connected|clients|wlan_clients|containers_running)$/] },
	{ in: ['sensor'], is: [/(^|_)(device_uptime|node_uptime|uptime|last_boot|connection_uptime|laufzeit)$/] },
	{ in: ['sensor'], is: [/(^|_)external_ip$/], not: /v6/ },
	{ in: ['update'], any: ['update'] }
];
const REACH: Role = { in: ['binary_sensor', 'sensor'], is: [/(^|_)(is_connected|device_state|node_status|vm_status|container_status|container_state)$/], class: ['connectivity', 'running'], many: true };
/** Ausschalten fehlt mit Absicht: Danach käme man nicht mehr an das Gerät heran. */
const BUTTONS: Role = { in: ['button'], is: [/(^|_)(reboot|reconnect|restart_container|neustart|neu_verbinden)$/], class: ['restart'], many: true };
const GUEST: Role = { in: ['switch'], is: [/guest|gast/] };

export function networkFrom(ids: string[], home: Home): Config {
	const one = (role: Role) => findRole(role, ids, home)[0];
	const load = [one(CPU), one(MEMORY)].map((id, i) => ({ entity: id, name: ['Prozessor', 'Arbeitsspeicher'][i] })).filter((x) => x.entity);
	const disks = findRole(DISK, ids, home).slice(0, 4).map((entity) => ({ entity }));
	const values = [...new Set(VALUES.map(one).filter(Boolean))];
	const reach = findRole(REACH, ids, home).slice(0, 8);
	const guest = one(GUEST);
	const buttons = [...(guest ? [{ entity: guest, icon: 'mdi:wifi-star' }] : []), ...findRole(BUTTONS, ids, home).slice(0, 2).map((entity) => ({ entity, icon: 'mdi:restart' }))];
	return Object.fromEntries(Object.entries({ load: [...load, ...disks], values, reach, buttons }).filter(([, list]) => list.length));
}
const ONLY = new Set(['fritz', 'unifi', 'synology_dsm', 'qnap', 'proxmoxve', 'asuswrt', 'systemmonitor', 'speedtestdotnet', 'glances', 'portainer', 'tplink_omada', 'mikrotik', 'openwrt', 'truenas', 'opnsense', 'pfsense', 'netgear', 'huawei_lte', 'keenetic_ndms2', 'pi_hole', 'unraid']);
export const pick: Pick = {
	keys: ['title', 'load', 'values', 'reach', 'buttons'],
	from: (device, ids, home) => ({ title: nameOfDevice(home.device(device)), ...networkFrom(ids, home) }),
	find: (home) =>
		[...devicesOf(home)].flatMap(([device, ids]) => {
			const known = ids.some((id) => ONLY.has(home.entry(id)?.platform ?? ''));
			const config = pick.from(device, ids, home);
			// Handys und Fernseher im WLAN hängen auch am Router, zu zeigen gibt es dort nichts
			const enough = (config.load?.length ?? 0) + (config.values?.length ?? 0) >= 2;
			return enough && (known || config.load?.length >= 2) ? [{ device, name: config.title, config, rank: config.load?.length ?? 0 }] : [];
		}).sort((a, b) => b.rank - a.rank).map(({ device, name, config }) => ({ device, name, config }))
};

const LOAD = /(cpu|processor|prozessor|memory|ram|speicher|disk|festplatte|storage|volume|swap)[a-z0-9_]*(use|usage|used|percent|auslastung|belegung|nutzung|last|load|utilization)|(use|usage|percent)[a-z0-9_]*(cpu|memory|disk)/;
const SPEED = /(download|upload|ping|herunterladen|hochladen|durchsatz|throughput|wan_)/;
/** Auslastung, Tempo und erreichbare Geräte für den Start der Karte */
export function findNetwork(all: HassEntity[]): Config {
	const sensors = all.filter((e) => domainOf(e.entity_id) === 'sensor');
	const load = sensors.filter((e) => e.attributes.unit_of_measurement === '%' && LOAD.test(e.entity_id)).slice(0, 4);
	const speed = sensors.filter((e) => ['data_rate', 'duration'].includes(String(e.attributes.device_class ?? '')) && SPEED.test(e.entity_id)).slice(0, 3);
	const reach = all.filter((e) => domainOf(e.entity_id) === 'binary_sensor' && e.attributes.device_class === 'connectivity').slice(0, 8);
	return { ...(load.length ? { load: load.map((e) => ({ entity: e.entity_id })) } : {}), ...(speed.length ? { values: speed.map((e) => e.entity_id) } : {}), ...(reach.length ? { reach: reach.map((e) => e.entity_id) } : {}) };
}
/** Farbe nach Auslastung */
export const levelOf = (n: number | undefined, warn = 75, bad = 90): '' | 'warn' | 'bad' => (n === undefined ? '' : n >= bad ? 'bad' : n >= warn ? 'warn' : '');
/** Erreichbar? Tracker melden „zuhause“, Sensoren „an“. `undefined`: Home Assistant weiß es nicht. */
export const reaches = (e: HassEntity | undefined): boolean | undefined => (!e || e.state === 'unknown' ? undefined : !['off', 'not_home', 'unavailable', 'offline', 'disconnected', 'stopped', 'exited', 'dead', 'isolated', 'heartbeat_missed'].includes(e.state));
export const plainName = (e: HassEntity | undefined, id: string) => nameOf(e, id).replace(/[\s-]*(Verbindung|Connectivity|Status|Erreichbar|Online)$/i, '') || nameOf(e, id);
