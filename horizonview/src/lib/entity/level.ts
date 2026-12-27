import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone, number, stateText } from '$lib/ha/format';
import { t } from '$lib/i18n';
import { lightOf } from './light';

/** Was sich an einem Gerät stufenlos stellen lässt */
export interface Level {
	value: number;
	min: number;
	max: number;
	step: number;
	/** Name des Reglers */
	label: string;
	/** Wert in Worten, auch während des Ziehens */
	text: (value: number) => string;
}

const percent = (value: number) => `${Math.round(value)} %`;
/** Ein Wisch aus Versehen soll kein Tor öffnen */
const GATES = ['garage', 'gate', 'door'];

export function levelOf(e: HassEntity | undefined): Level | undefined {
	if (!e || isGone(e)) return;
	const a = e.attributes;
	const can = (bit: number) => Boolean(Number(a.supported_features ?? 0) & bit);
	switch (domainOf(e.entity_id)) {
		case 'light': {
			const l = lightOf(e);
			return l.dims ? { value: l.level, min: 0, max: 100, step: 1, label: t('Helligkeit'), text: (v) => (v ? percent(v) : t('Aus')) } : undefined;
		}
		case 'cover':
			if (!can(4) || GATES.includes(String(a.device_class))) return;
			return { value: Number(a.current_position ?? (e.state === 'closed' ? 0 : 100)), min: 0, max: 100, step: 5, label: t('Öffnung in Prozent'), text: (v) => (v <= 0 ? t('Geschlossen') : v >= 100 ? t('Offen') : t('{p} % offen', { p: Math.round(v) })) };
		case 'fan':
			return can(1) ? { value: e.state === 'on' ? Number(a.percentage ?? 100) : 0, min: 0, max: 100, step: Number(a.percentage_step) || 1, label: t('Lüfterstufe'), text: (v) => (v ? percent(v) : t('Aus')) } : undefined;
		case 'media_player':
			// Aus oder ohne eigene Lautstärke: nichts zu stellen
			return can(4) && Number.isFinite(a.volume_level) && !['off', 'standby'].includes(e.state) ? { value: Math.round(a.volume_level * 100), min: 0, max: 100, step: 1, label: t('Lautstärke'), text: percent } : undefined;
		case 'number':
		case 'input_number': {
			const [value, min, max] = [Number(e.state), Number(a.min ?? 0), Number(a.max ?? 100)];
			if (!Number.isFinite(value) || max <= min) return;
			return { value, min, max, step: Number(a.step) || 1, label: t('Wert'), text: (v) => (v === value ? stateText(e) : `${number(v, 2)}${a.unit_of_measurement ? ` ${a.unit_of_measurement}` : ''}`) };
		}
	}
}

/** Dienst und Angaben, um den Wert zu setzen */
export function setLevel(id: string, value: number): [service: string, data: Record<string, unknown>] {
	const domain = domainOf(id);
	if (domain === 'light') return value ? ['light.turn_on', { brightness_pct: value }] : ['light.turn_off', {}];
	if (domain === 'cover') return ['cover.set_cover_position', { position: value }];
	if (domain === 'fan') return ['fan.set_percentage', { percentage: value }];
	if (domain === 'media_player') return ['media_player.volume_set', { volume_level: value / 100 }];
	return [`${domain}.set_value`, { value }];
}
