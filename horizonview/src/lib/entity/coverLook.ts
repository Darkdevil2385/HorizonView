import type { HassEntity } from 'home-assistant-js-websocket';

export const canTilt = (e: HassEntity | undefined) => Boolean((e?.attributes.supported_features ?? 0) & 128);
export const isMoving = (e: HassEntity | undefined) => e?.state === 'opening' || e?.state === 'closing';
/** Wie das Bild aussieht: Rollo, Vorhang oder Tor */
export type Look = 'shutter' | 'curtain' | 'gate';
export const lookOf = (e: HassEntity | undefined, own?: string): Look => {
	if (own === 'shutter' || own === 'curtain' || own === 'gate') return own;
	const kind = e?.attributes.device_class;
	return kind === 'curtain' ? 'curtain' : kind === 'garage' || kind === 'gate' || kind === 'door' ? 'gate' : 'shutter';
};
