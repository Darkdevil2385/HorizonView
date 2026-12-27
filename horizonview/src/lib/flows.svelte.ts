import { app, server } from './app.svelte';
import { buildScene, isFlowId, isSceneId, readFlow, readScene, type Flow, type Scene, type Stock } from './flows';
import { domainOf, isGone } from './ha/format';
import { ha } from './ha/ha.svelte';
import { house } from './house.svelte';
import { t } from './i18n';
import { guarded } from './safe';

export interface LoadedFlow {
	id: string;
	/** `automation.…` zum Starten und Pausieren */
	entity: string;
	flow: Flow;
	edited: boolean;
}

/** Abläufe von HorizonView und alle Szenen im Haus. Beides steht in Home Assistant, hier liegt nur eine Kopie zum Anzeigen. */
class Flows {
	list = $state.raw<LoadedFlow[]>([]);
	loading = $state(true);
	private entities = $derived(ha.ids().filter((id) => id.startsWith('automation.') && isFlowId(ha.get(id)?.attributes.id)));
	private key = $derived(this.entities.map((id) => `${id}@${ha.get(id)?.last_updated}`).join());
	private loaded: string | undefined;
	private run = 0;
	scenes = $derived(ha.ids().filter((id) => id.startsWith('scene.') && !ha.registry.get(id)?.hidden_by));

	/** In einem `$effect` aufrufen: liest neu, sobald sich an den Automationen etwas ändert */
	watch() {
		if (this.key === this.loaded) return;
		this.loaded = this.key;
		void this.load(this.entities);
	}
	private async load(ids: string[]) {
		const run = ++this.run;
		const found = await Promise.all(ids.map(async (entity) => {
			const id = String(ha.get(entity)?.attributes.id);
			const read = await ha.send<{ config: unknown }>({ type: 'automation/config', entity_id: entity }).then((r) => readFlow(r.config), () => undefined);
			return read && { id, entity, ...read };
		}));
		if (run !== this.run) return;
		this.list = found.filter((x) => x !== undefined).sort((a, b) => a.flow.name.localeCompare(b.flow.name));
		this.loading = false;
	}
	/** Kennung der Szene, wenn sie hier entstanden ist und sich hier ändern lässt */
	own = (entity: string): string | undefined => {
		const id = ha.get(entity)?.attributes.id;
		return isSceneId(id) ? id : undefined;
	};
	scene = async (id: string): Promise<Scene | undefined> => readScene(ha.demo ? await ha.send({ type: 'demo/scene', id }) : await server.scene(id));

	private async done(run: () => Promise<unknown>, text: string) {
		try {
			await run();
			app.say(text);
			return true;
		} catch (error) {
			app.say((error as Error).message || t('Das hat nicht geklappt'), true);
			return false;
		}
	}
	saveScene = (scene: Scene, id?: string) => this.done(() => (ha.demo ? ha.send({ type: 'demo/save', what: 'scenes', scene, id }) : server.saveScene(scene, id)), t('Szene gespeichert'));
	saveFlow = (flow: Flow, id?: string) => this.done(() => (ha.demo ? ha.send({ type: 'demo/save', what: 'flows', flow, id }) : server.saveFlow(flow, id)), t('Ablauf gespeichert'));
	remove = (what: 'scenes' | 'flows', id: string) => this.done(() => (ha.demo ? ha.send({ type: 'demo/save', what, id }) : server.removeOf(what, id)), t('Gelöscht'));
	/** Gleich im Haus zeigen, ohne zu speichern */
	tryScene = (scene: Scene) => app.call('scene.apply', { entities: buildScene(scene).entities });

	/** Für die Vorschläge: was es im Haus gibt, ohne Gruppen, Tore und Ausgeblendetes */
	stock(): Stock {
		const of = (domain: string) => house.all.filter((e) => {
			const entry = ha.registry.get(e.entity_id);
			return domainOf(e.entity_id) === domain && !isGone(e) && !entry?.hidden_by && !entry?.entity_category;
		});
		const ids = (domain: string) => of(domain).map((e) => e.entity_id);
		const lights = of('light').filter((e) => !Array.isArray(e.attributes.entity_id)).map((e) => e.entity_id);
		const placed = lights.filter((id) => ha.area(id));
		return { lights: placed.length ? placed : lights, shutters: of('cover').filter((e) => !guarded(e, e.entity_id)).map((e) => e.entity_id), media: ids('media_player'), climates: ids('climate'), locks: of('lock').filter((e) => !/auto|car/i.test(e.entity_id)).map((e) => e.entity_id) };
	}
	/** Wem Home Assistant eine Nachricht schicken kann */
	async receivers(): Promise<[string, string][]> {
		const all = await ha.send<Record<string, Record<string, { name?: string }>>>({ type: 'get_services' }).catch(() => undefined);
		const nice = (key: string) => key.replace(/^mobile_app_/, '').replaceAll('_', ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());
		return Object.keys(all?.notify ?? {}).filter((key) => !['send_message', 'persistent_notification', 'notify'].includes(key)).map((key) => [`notify.${key}`, nice(key)]);
	}
}
export const flows = new Flows();
