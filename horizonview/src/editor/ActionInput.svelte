<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Action, ActionType } from '$lib/types';
	import Switch from '$lib/ui/Switch.svelte';
	import EntityPicker from './EntityPicker.svelte';
	let { value, onset }: { value?: Action; onset: (v: Action | undefined) => void } = $props();

	const TYPES: [ActionType | '', string][] = [['', 'Automatisch passend'], ['toggle', 'Ein- und ausschalten'], ['details', 'Details zeigen'], ['view', 'Zu einer Seite wechseln'], ['service', 'Aktion ausführen'], ['url', 'Webseite öffnen'], ['none', 'Nichts tun']];
	const patch = (next: Partial<Action>) => onset({ ...(value ?? { type: 'none' }), ...next });
	let services = $state.raw<string[]>([]);
	$effect(() => {
		if (value?.type !== 'service' || services.length) return;
		ha.send<Record<string, Record<string, unknown>>>({ type: 'get_services' })
			.then((all) => (services = Object.entries(all).flatMap(([d, s]) => Object.keys(s).map((n) => `${d}.${n}`)).sort()))
			.catch(() => {});
	});
	let bad = $state(false);
	function data(text: string) {
		try {
			const parsed = text.trim() ? JSON.parse(text) : undefined;
			bad = parsed !== undefined && (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null);
			if (!bad) patch({ data: parsed });
		} catch {
			bad = true;
		}
	}
	const uid = $props.id();
</script>

<Select label={t('Aktion')} value={value?.type ?? ''} options={TYPES.map(([id, label]) => [id, t(label)] as const)} onchange={(v) => onset(v ? { type: v as ActionType } : undefined)} />
{#if value?.type === 'view'}
	<Select label={t('Seite')} placeholder={t('Seite wählen')} value={value.view} options={(app.dash?.views ?? []).map((v) => [v.id, v.name] as const)} onchange={(view) => patch({ view })} />
{:else if value?.type === 'url'}
	<input class="field" aria-label={t('Adresse')} placeholder="https://" value={value.url ?? ''} oninput={(e) => patch({ url: e.currentTarget.value })} />
{:else if value?.type === 'toggle' || value?.type === 'details'}
	<small>{t('Anderes Gerät als das der Karte (optional)')}</small>
	<EntityPicker label={t('Gerät')} value={value.entity} onset={(entity) => patch({ entity: entity || undefined })} />
{:else if value?.type === 'service'}
	<input class="field" list={uid} aria-label={t('Aktion')} placeholder="light.turn_on" value={value.service ?? ''} oninput={(e) => patch({ service: e.currentTarget.value.trim() })} />
	<datalist id={uid}>{#each services as s (s)}<option value={s}></option>{/each}</datalist>
	<small>{t('Für diese Geräte')}</small>
	<EntityPicker many label={t('Geräte')} value={[value.target?.entity_id ?? []].flat() as string[]} onset={(ids) => patch({ target: ids.length ? { entity_id: ids } : undefined })} />
	<small>{t('Zusätzliche Daten (optional)')}</small>
	<textarea class={['field', { bad }]} aria-label={t('Zusätzliche Daten')} placeholder={'{"brightness_pct": 40}'} value={value.data ? JSON.stringify(value.data) : ''} onchange={(e) => data(e.currentTarget.value)}></textarea>
	{#if bad}<small class="bad">{t('Das ist noch nicht richtig geschrieben. Beispiel: {"brightness_pct": 40}')}</small>{/if}
{/if}
{#if value && ['toggle', 'service'].includes(value.type)}<div class="between"><span>{t('Vorher nachfragen')}</span><Switch on={value.confirm === true} label={t('Vorher nachfragen')} onchange={(on) => patch({ confirm: on || undefined })} /></div>{/if}

<style>
	textarea {
		min-height: 62px;
		font-family: ui-monospace, monospace;
		font-size: 12px;
	}
	.bad {
		color: var(--bad);
		border-color: var(--bad);
	}
</style>
