<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { armModes } from './alarm';
	import { ha, Refused } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';

	interface Props {
		id: string;
		/** Welche Arten zum Scharfschalten, ohne Angabe alle */
		modes?: string[];
		/** Tastenfeld erst zeigen, wenn es gebraucht wird */
		later?: boolean;
		/** Offene Fenster und Türen: vor dem Scharfschalten nachfragen */
		open?: string[];
	}
	let { id, modes: only, later, open = [] }: Props = $props();
	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const modes = $derived(armModes(e, only));
	const armed = $derived(!['disarmed', 'unavailable', 'unknown'].includes(e?.state ?? 'unknown'));
	/** Beim Scharfschalten verlangt nicht jede Anlage einen Code, beim Ausschalten jede mit `code_format` */
	const needsCode = $derived(Boolean(a.code_format) && (armed || a.code_arm_required !== false));
	let code = $state('');
	let error = $state('');
	let busy = $state(false);
	/** Was nach dem Code passieren soll, wenn das Tastenfeld erst dann erscheint */
	let next = $state('');
	const keypad = $derived(needsCode && (!later || next !== ''));
	$effect(() => {
		void armed;
		next = '';
	});
	const press = (service: string) => {
		if (later && needsCode && next !== service) return void ((next = service), (code = ''), (error = ''));
		if (service !== 'disarm' && open.length && !sure(t('Noch offen: {names}. Trotzdem scharf schalten?', { names: open.join(', ') }))) return;
		void run(service);
	};

	async function run(service: string) {
		busy = true;
		error = '';
		try {
			await ha.call(`alarm_control_panel.alarm_${service}`, code ? { code } : {}, { entity_id: id });
		} catch (err) {
			if (!(err instanceof Refused)) error = (err as Error)?.message || t('Das hat nicht geklappt');
		} finally {
			code = '';
			busy = false;
		}
	}
</script>

{#if keypad && a.code_format === 'number'}
	<div class="code" aria-label={t('{n} Ziffern eingegeben', { n: code.length })}>{#each { length: Math.max(4, code.length) } as _, i (i)}<i class={{ on: i < code.length }}></i>{/each}</div>
	<div class="keys">
		{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as n (n)}<button class="key" onclick={() => (code += n)}>{n}</button>{/each}
		<button class="key" aria-label={t('Alles löschen')} onclick={() => (code = '')}><Icon name="mdi:close" /></button>
		<button class="key" onclick={() => (code += '0')}>0</button>
		<button class="key" aria-label={t('Letzte Ziffer löschen')} onclick={() => (code = code.slice(0, -1))}><Icon name="mdi:backspace-outline" /></button>
	</div>
{:else if keypad}<input class="field" type="password" autocomplete="off" placeholder={t('Code')} aria-label={t('Code')} bind:value={code} />{/if}
{#if error}<p role="alert">{error}</p>{/if}
<div class="modes">
	{#if armed}<button class="btn primary" title={t('Ausschalten')} disabled={busy || (keypad && !code)} onclick={() => press('disarm')}><Icon name="mdi:shield-off-outline" size={18} />{t('Ausschalten')}</button>
	{:else}{#each modes.filter((m) => !next || m[1] === next) as [, service, label, icon] (service)}<button class={['btn', { primary: next === service }]} title={t(label)} disabled={busy || !e || (keypad && !code)} onclick={() => press(service)}><Icon name={icon} size={18} />{t(label)}</button>{/each}{/if}
	{#if next}<button class="btn" onclick={() => ((next = ''), (code = ''), (error = ''))}><Icon name="mdi:close" size={18} />{t('Abbrechen')}</button>{/if}
</div>

<style>
	.code {
		display: flex;
		justify-content: center;
		gap: 12px;
		padding: 8px;
	}
	.code i {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 2px solid var(--dim);
	}
	.code .on {
		background: var(--accent);
		border-color: var(--accent);
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 76px));
		justify-content: center;
		gap: 9px;
		margin-bottom: 14px;
	}
	.key {
		display: grid;
		place-items: center;
		min-height: 54px;
		border-radius: 18px;
		background: var(--box);
		font-size: 21px;
		font-weight: 650;
	}
	.key:active {
		background: var(--hover);
	}
	.modes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
		gap: 8px;
	}
	p {
		color: var(--bad);
		text-align: center;
		margin-bottom: 10px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .key {
		min-height: 40px;
		font-size: 18px;
		border-radius: 14px;
	}
	:global([data-fit~='1']) .keys {
		gap: 6px;
		margin-bottom: 9px;
	}
	:global([data-fit~='1']) .modes {
		grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
		gap: 6px;
	}
	/* Nur noch Symbole, der Text bleibt für Vorleser */
	:global([data-fit~='2']) .modes {
		grid-template-columns: repeat(auto-fit, minmax(40px, 1fr));
	}
	:global([data-fit~='2']) .modes .btn {
		gap: 0;
		padding-inline: 4px;
		font-size: 0;
	}
	:global([data-fit~='2']) .key {
		min-height: 30px;
		font-size: 15px;
	}
	:global([data-fit~='2']) .code {
		padding: 3px;
	}
</style>
