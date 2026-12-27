import type { HassEntity } from 'home-assistant-js-websocket';
import { locale } from '$lib/i18n';
import { domainOf, fromHome } from './format';
import { ha } from './ha.svelte';

/** Zustände, die HorizonView selbst nicht kennt, z. B. „Schleudern“ einer Waschmaschine: So heißen sie in Home Assistant. */
class HomeStates {
	private words = $state.raw<{ language: string; texts: Record<string, string> }>();
	private asked = '';

	/** Geholt wird erst, wenn wirklich einer fehlt */
	private async load(language: string) {
		if (this.asked === language) return;
		this.asked = language;
		try {
			const { resources } = await import('./homeWords');
			const all = await Promise.all(['entity_component', 'entity'].map((category) => resources(language, category)));
			const texts = Object.fromEntries(all.flatMap((x) => Object.entries(x).filter(([key]) => /\.state\.[^.]+$/.test(key))));
			if (this.asked === language) this.words = { language, texts };
		} catch {
			// Dann bleibt der Zustand, wie er ist. Neuer Versuch nach einem Neuladen.
		}
	}

	of = (e: HassEntity): string | undefined => {
		const domain = domainOf(e.entity_id);
		const entry = ha.registry.get(e.entity_id);
		// Freier Text eines Sensors ist kein Zustand mit festem Namen
		if (ha.demo || !e.state || (domain === 'sensor' && !entry?.translation_key)) return;
		const language = locale().startsWith('de') ? 'de' : locale().startsWith('en') ? 'en' : locale();
		if (this.words?.language !== language) return void this.load(language);
		const { texts } = this.words;
		return (
			(entry?.translation_key ? texts[`component.${entry.platform}.entity.${domain}.${entry.translation_key}.state.${e.state}`] : undefined) ??
			texts[`component.${domain}.entity_component.${e.attributes.device_class ?? '_'}.state.${e.state}`] ??
			texts[`component.${domain}.entity_component._.state.${e.state}`]
		);
	};
}
fromHome.state = new HomeStates().of;
