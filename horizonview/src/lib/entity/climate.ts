import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { isGone, nameOf } from '$lib/ha/format';
import { t } from '$lib/i18n';

export const MODES: Record<string, [label: string, icon: string]> = {
	off: ['Aus', 'mdi:power'],
	heat: ['Heizen', 'mdi:fire'],
	cool: ['Kühlen', 'mdi:snowflake'],
	heat_cool: ['Automatik', 'mdi:autorenew'],
	auto: ['Automatik', 'mdi:autorenew'],
	dry: ['Trocknen', 'mdi:water-percent'],
	fan_only: ['Lüften', 'mdi:fan']
};

export const toneOf = (state: string | undefined, action?: string) =>
	state === 'off' || !state ? 'var(--dim)' : action === 'cooling' || state === 'cool' ? 'var(--cold)' : state === 'dry' || state === 'fan_only' ? 'var(--accent)' : 'var(--hot)';

/** Schrift auf der Farbe von `toneOf`, in hell und dunkel lesbar */
export const onToneOf = (tone: string) => (tone === 'var(--dim)' ? 'var(--rail)' : tone === 'var(--accent)' ? 'var(--on-accent)' : '#22190f');

/**
 * Innengeräte an einem gemeinsamen Außengerät können nicht gleichzeitig heizen und kühlen.
 * Laufende Geräte wechseln deshalb mit, ausgeschaltete bleiben aus.
 */
export async function setMode(id: string, mode: string, linked: string[] = []) {
	await app.call('climate.set_hvac_mode', { hvac_mode: mode }, { entity_id: id });
	if (['off', 'fan_only'].includes(mode)) return;
	const others = linked.filter((other) => {
		const e = ha.get(other);
		return other !== id && !isGone(e) && e!.state !== 'off' && e!.state !== mode;
	});
	for (const other of others) await app.call('climate.set_hvac_mode', { hvac_mode: mode }, { entity_id: other });
	if (others.length)
		app.say(t('{names} wurde mit umgestellt', { names: others.map((o) => nameOf(ha.get(o), o)).join(', ') }));
}

type Bag = Record<string, any>;
/** Was sich außer der Temperatur einstellen lässt: Liste und Wert in den Attributen, dazu der passende Dienst */
export const GROUPS = [
	{ key: 'fan_mode', name: 'Lüfter', list: 'fan_modes' },
	{ key: 'preset_mode', name: 'Programm', list: 'preset_modes' },
	{ key: 'swing_mode', name: 'Schwenken', list: 'swing_modes' },
	{ key: 'swing_horizontal_mode', name: 'Seitlich schwenken', list: 'swing_horizontal_modes' }
] as const;

/** Schnellwahl: Die jetzige Einstellung der Klimaanlage festhalten */
export function captureQuick(state: string, a: Bag): Bag {
	const out: Bag = { mode: state };
	if (state === 'off') return out;
	if (a.temperature != null) out.temperature = a.temperature;
	for (const { key } of GROUPS) if (a[key] != null) out[key] = a[key];
	return out;
}
export function quickActive(q: Bag, state: string | undefined, a: Bag): boolean {
	if (!q.mode && q.temperature === undefined && !GROUPS.some((g) => q[g.key])) return false;
	if (q.mode && q.mode !== state) return false;
	if (state === 'off') return q.mode === 'off';
	return (q.temperature === undefined || Number(q.temperature) === Number(a.temperature)) && GROUPS.every((g) => !q[g.key] || q[g.key] === a[g.key]);
}
/** Nacheinander, damit die Klimaanlage die Betriebsart kennt, bevor die Temperatur kommt */
export async function applyQuick(id: string, q: Bag, linked: string[] = []) {
	const e = ha.get(id);
	const target = { entity_id: id };
	if (q.mode && q.mode !== e?.state) await setMode(id, q.mode, linked);
	if (q.mode === 'off') return;
	if (q.temperature !== undefined && !(await app.call('climate.set_temperature', { temperature: Number(q.temperature) }, target))) return;
	for (const { key } of GROUPS) if (q[key] && q[key] !== ha.get(id)?.attributes[key] && !(await app.call(`climate.set_${key}`, { [key]: q[key] }, target))) return;
}

/** Temperatursensor zum selben Gerät, für den Verlauf. Draußen misst ein anderer Wert als im Raum. */
export function roomSensor(id: string): string | undefined {
	const device = ha.registry.get(id)?.device_id;
	const now = Number(ha.get(id)?.attributes.current_temperature);
	if (!device || !Number.isFinite(now)) return undefined;
	return [...ha.registry.values()].filter((r) => r.device_id === device && ha.get(r.entity_id)?.attributes.device_class === 'temperature' && !/aussen|outdoor|outside/.test(r.entity_id)).map((r) => r.entity_id).sort((a, b) => Math.abs((ha.num(a) ?? 999) - now) - Math.abs((ha.num(b) ?? 999) - now))[0];
}

const PERIODS = [['taglicher', 'Heute'], ['wochentlicher', 'Diese Woche'], ['monatlicher', 'Dieser Monat'], ['jahrlicher', 'Dieses Jahr']];
/** Stromzähler der Daikin-Integration zum selben Gerät */
export function powerSensors(id: string, has: (id: string) => boolean): { label: string; heat: string; cool: string }[] {
	const stem = id.replace(/^climate\./, '').replace(/_room_temperature$/, '');
	const real = (period: string, kind: string) => {
		const sensor = `sensor.${stem}_climatecontrol_${period}_stromverbrauch_${kind}`;
		return has(sensor) ? sensor : '';
	};
	return PERIODS.map(([key, label]) => ({ label, heat: real(key, 'heizung'), cool: real(key, 'kuhlung') })).filter((r) => r.heat || r.cool);
}
