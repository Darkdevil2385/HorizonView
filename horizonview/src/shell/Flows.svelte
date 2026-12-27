<script lang="ts">
	import Fields from '../editor/Fields.svelte';
	import SceneEditor from './SceneEditor.svelte';
	import { app } from '$lib/app.svelte';
	import { checkFlow, checkScene, describeFlow, DO, IDEAS, type Flow, type Idea, type Scene } from '$lib/flows';
	import { flows } from '$lib/flows.svelte';
	import { domainOf, iconOf, isOn, nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
		import { ruleText } from '$lib/states';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { allCards } from '$lib/layout/tree';
	import { flowFields } from './flowFields';

	$effect(() => flows.watch());
	type Draft = { kind: 'scene'; id?: string; data: Scene } | { kind: 'flow'; id?: string; data: Flow };
	let draft = $state<Draft>();
	let before = '';
	let busy = $state(false);
	let receivers = $state.raw<[string, string][]>([]);
	$effect(() => void flows.receivers().then((r) => (receivers = r)));
	const fields = $derived(flowFields(receivers));
	const wrong = $derived.by(() => {
		if (!draft) return;
		const checked = draft.kind === 'scene' ? checkScene($state.snapshot(draft.data)) : checkFlow($state.snapshot(draft.data));
		return 'error' in checked ? checked.error : undefined;
	});

	function open(next: Draft) {
		draft = next;
		before = JSON.stringify(next.data);
	}
	function start(idea: Idea) {
		const made = idea.make(flows.stock());
		if (!made) return app.say(t('Dafür habe ich keine passenden Geräte gefunden'), true);
		if ('scene' in made) open({ kind: 'scene', data: { ...made.scene, name: t(idea.name) } });
		else open({ kind: 'flow', data: { ...made.flow, name: t(idea.name) } });
	}
	async function editScene(id: string) {
		const scene = await flows.scene(id).catch((error) => void app.say(error.message, true));
		if (scene) open({ kind: 'scene', id, data: scene });
	}
	const leave = () => (JSON.stringify(draft?.data) === before || confirm(t('Ohne Speichern zurück? Deine Änderungen gehen verloren.'))) && (draft = undefined);
	async function save() {
		if (!draft) return;
		if (wrong) return app.say(t(wrong), true);
		busy = true;
		const { kind, id, data } = $state.snapshot(draft) as Draft;
		const ok = kind === 'scene' ? await flows.saveScene(data, id) : await flows.saveFlow(data as Flow, id);
		busy = false;
		if (ok) draft = undefined;
	}
	async function remove() {
		if (!draft?.id || !confirm(t('{name} wirklich löschen? Das lässt sich nicht zurücknehmen.', { name: draft.data.name }))) return;
		busy = true;
		if (await flows.remove(draft.kind === 'scene' ? 'scenes' : 'flows', draft.id)) draft = undefined;
		busy = false;
	}
	/** Szenen-Karte, in der diese Szene noch fehlt */
	const card = $derived(app.dash?.views.flatMap(allCards).find((c) => c.type === 'scenes'));
	const missing = (entity: string) => card && !(card.config.items ?? []).some((x: Config) => x.entity === entity);
	async function add(entity: string) {
		app.change((d) => {
			const target = d.views.flatMap(allCards).find((c) => c.id === card?.id);
			if (target) target.config.items = [...(target.config.items ?? []), { entity }];
		});
		// Beim Bearbeiten entscheidet „Speichern“ wie immer selbst
		if (!app.editing) await app.save();
		else app.say(t('In die Szenen-Karte aufgenommen'));
	}
	/** Neue Aktion gewählt: Geräte, die nicht dazu passen, fallen heraus */
	function edit(fn: (c: Config) => void) {
		if (!draft) return;
		fn(draft.data as unknown as Config);
		if (draft.kind === 'flow') for (const s of draft.data.steps ?? []) {
			const fits = s.type === 'temperature' ? ['climate'] : (s.type ?? 'device') === 'device' ? DO[s.to ?? 'on']?.domains : undefined;
			if (s.entities && fits) s.entities = s.entities.filter((id) => fits.includes(domainOf(id)));
			if (s.entity && s.type !== 'scene') delete s.entity;
		}
	}
	const describe = (f: Flow) => describeFlow(f, (id) => nameOf(ha.get(id), id), (r) => ruleText(r, ha.get(r.entity), r.entity));
</script>

{#if !ha.isAdmin}
	<div class="empty"><Icon name="mdi:lock-outline" />{t('Szenen und Abläufe kann nur ein Administrator ändern.')}</div>
{:else if draft}
	<button class="btn back" onclick={leave}><Icon name="mdi:arrow-left" size={18} />{t('Alle Szenen und Abläufe')}</button>
	{#if draft.kind === 'scene'}<SceneEditor bind:scene={draft.data} />
	{:else}<Fields {fields} config={draft.data as unknown as Config} change={edit} />{/if}
	{#if wrong}<small class="warn"><Icon name="mdi:information-outline" size={16} />{t(wrong)}</small>{/if}
	<div class="flex foot">
		<button class="btn primary" disabled={busy || Boolean(wrong)} onclick={save}><Icon name="mdi:content-save-outline" size={18} />{t('Speichern')}</button>
		{#if draft.kind === 'scene'}<button class="btn" disabled={Boolean(wrong)} onclick={() => draft?.kind === 'scene' && flows.tryScene($state.snapshot(draft.data) as Scene)}><Icon name="mdi:play-outline" size={18} />{t('Ausprobieren')}</button>{/if}
		{#if draft.id}<button class="btn bad" disabled={busy} onclick={remove}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>{/if}
	</div>
{:else}
	<p class="dim">{t('Eine Szene stellt mehrere Geräte auf einmal ein. Ein Ablauf macht das von selbst, zum Beispiel um 23 Uhr. Beides liegt in Home Assistant und läuft auch ohne offenes Dashboard.')}</p>
	<div class="between"><b>{t('Szenen')}</b><button class="btn" onclick={() => open({ kind: 'scene', data: { name: '', entities: {} } })}><Icon name="mdi:plus" size={18} />{t('Neue Szene')}</button></div>
	{#each flows.scenes as entity (entity)}
		{const id = $derived(flows.own(entity))}
		<div class="line item">
			<span class="round s"><Icon name={iconOf(ha.get(entity), entity)} /></span><b class="cut grow">{nameOf(ha.get(entity), entity)}</b>
			{#if missing(entity)}<button class="round s" aria-label={t('In die Szenen-Karte aufnehmen')} title={t('In die Szenen-Karte aufnehmen')} onclick={() => add(entity)}><Icon name="mdi:view-grid-plus-outline" /></button>{/if}
			{#if id}<button class="round s" aria-label={t('Bearbeiten')} title={t('Bearbeiten')} onclick={() => editScene(id)}><Icon name="mdi:pencil-outline" /></button>{/if}
			<button class="round s" aria-label={t('Starten')} title={t('Starten')} onclick={() => app.call('scene.turn_on', {}, { entity_id: entity })}><Icon name="mdi:play" /></button>
		</div>
	{:else}<small>{t('Noch keine Szenen')}</small>{/each}
	<div class="between"><b>{t('Abläufe')}</b><button class="btn" onclick={() => open({ kind: 'flow', data: { name: '', starts: [{ type: 'time', at: '22:00' }], steps: [] } })}><Icon name="mdi:plus" size={18} />{t('Neuer Ablauf')}</button></div>
	{#each flows.list as f (f.id)}
		<div class="line item">
			<button class="grow" onclick={() => open({ kind: 'flow', id: f.id, data: $state.snapshot(f.flow) as Flow })}><b class="cut">{f.flow.name}</b><small>{f.edited ? t('In Home Assistant von Hand geändert. Speichern überschreibt das.') : describe(f.flow)}</small></button>
			<button class="round s" aria-label={t('Jetzt ausführen')} title={t('Jetzt ausführen')} onclick={() => app.call('automation.trigger', {}, { entity_id: f.entity })}><Icon name="mdi:play" /></button>
			<Switch on={isOn(ha.get(f.entity))} label={t('{name} aktiv', { name: f.flow.name })} onchange={() => app.toggle(f.entity)} />
		</div>
	{:else}{#if !flows.loading}<small>{t('Noch keine Abläufe von HorizonView')}</small>{/if}{/each}
	<b>{t('Fertige Vorschläge')}</b>
	<small>{t('Passend zu deinen Geräten ausgefüllt. Nichts passiert, bevor du speicherst.')}</small>
	<div class="ideas">
		{#each IDEAS as idea (idea.id)}<button onclick={() => start(idea)}><span class="round s"><Icon name={idea.icon} /></span><span><b>{t(idea.name)}</b><small>{t(idea.help)}</small></span></button>{/each}
	</div>
	<small>{t('Schlösser aufschließen, Tore öffnen und die Alarmanlage ausschalten geht hier absichtlich nicht. Für alles, was darüber hinausgeht, sind die Automationen in Home Assistant da.')}</small>
{/if}

<style>
	.back {
		justify-self: start;
	}
	.item > button.grow {
		display: grid;
		text-align: left;
	}
	.warn {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--warn);
	}
	.foot {
		flex-wrap: wrap;
	}
	.ideas {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: 9px;
	}
	.ideas button {
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 11px 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--box);
		text-align: left;
	}
	.ideas button > span:last-child > * {
		display: block;
	}
</style>
