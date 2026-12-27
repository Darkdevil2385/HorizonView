<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { iconOf, nameOf, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Hint } from './find';
	import { hints } from './hints.svelte';

	/** `full`: im Fenster, mit den Geräten zum Aufklappen */
	let { list, full = false }: { list: Hint[]; full?: boolean } = $props();
	let open = $state('');
	let busy = $state('');
	async function run(h: Hint) {
		busy = h.id;
		await hints.run(h).finally(() => (busy = ''));
	}
	function tap(h: Hint) {
		if (full) open = open === h.id ? '' : h.id;
		else if (h.ids.length === 1) app.details(h.ids[0]);
		else app.panel = { kind: 'notices' };
	}
</script>

<ul class={{ full }}>
	{#each list as h (h.id)}
		<li class={h.level}>
			<div class="top">
				<button class="flex grow what" disabled={app.editing || (full && !h.ids.length)} aria-expanded={full && h.ids.length ? open === h.id : undefined} onclick={() => tap(h)}>
					<span class="round s mark"><Icon name={h.icon} /></span>
					<span class="grow"><b>{h.title}</b><small>{h.text}</small></span>
				</button>
				<span class="flex tools">
					{#if h.button}<button class="btn" disabled={busy === h.id || app.editing} onclick={() => run(h)}><Icon name={h.button.icon} size={17} />{h.button.label}</button>{/if}
					<button class="round s" disabled={app.editing} aria-label={t('Erledigt')} title={t('Erledigt')} onclick={() => hints.finish(h)}><Icon name="mdi:check" /></button>
				</span>
			</div>
			{#if full && open === h.id}
				<div class="devices">
					{#each h.ids as id (id)}
						{const e = $derived(ha.get(id))}
						<div class="flex">
							<button class="flex grow what" onclick={() => app.details(id)}><Icon name={iconOf(e, id)} size={18} /><span class="grow cut">{nameOf(e, id)}</span><small>{stateText(e)}</small></button>
							{#if ha.isAdmin}<button class="round s" aria-label={t('{name} nicht mehr melden', { name: nameOf(e, id) })} title={t('Nicht mehr melden')} onclick={() => hints.mute(id)}><Icon name="mdi:bell-off-outline" size={17} /></button>{/if}
						</div>
					{/each}
				</div>
			{/if}
		</li>
	{/each}
</ul>

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
		container-type: inline-size;
	}
	li {
		--tone: var(--accent);
		padding: 9px 10px;
		border-radius: 17px;
		background: color-mix(in srgb, var(--tone) 9%, var(--box));
	}
	.warn {
		--tone: #f59e0b;
	}
	.bad {
		--tone: #e5484d;
		background: color-mix(in srgb, var(--tone) 24%, var(--box));
	}
	.top {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
	}
	.what {
		text-align: start;
		min-width: 0;
		gap: 11px;
	}
	.top .what {
		flex: 1 1 190px;
	}
	.what:disabled {
		opacity: 1;
	}
	.mark {
		flex: none;
		color: #fff;
		background: var(--tone);
	}
	.info .mark {
		color: var(--on-accent);
	}
	b,
	small {
		display: block;
		overflow-wrap: anywhere;
	}
	b {
		font-size: 14px;
		line-height: 1.25;
	}
	.tools {
		margin-left: auto;
		gap: 7px;
	}
	.tools .btn {
		min-height: 36px;
		padding: 5px 13px;
	}
	.devices {
		display: grid;
		gap: 4px;
		margin-top: 9px;
		padding-top: 9px;
		border-top: 1px solid var(--line);
		font-size: 13px;
	}
	.devices .what {
		min-height: 36px;
	}
</style>
