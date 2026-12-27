<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { shared } from '$lib/shared/shared.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import type { NowButton, Running } from './logic';
	import { runningFor } from './running.svelte';

	let { config }: { config: Config } = $props();
	const list = $derived(runningFor(config));
	let broken = $state<string[]>([]);
	const picture = (x: Running) => {
		const url = config.images === false ? undefined : ha.url(x.image);
		return url && !broken.includes(url) ? url : undefined;
	};
	const press = (b: NowButton) => (b.stop ? shared.change({ do: 'stop', id: b.stop }) : (!b.confirm || sure(b.confirm)) && app.call(b.call[0], {}, { entity_id: b.call[1] }));
	const open = (x: Running) => (x.action?.type && x.action.type !== 'none' ? app.run(x.action, x.open) : x.open ? app.details(x.open) : app.more('timer', {}));
</script>

<h3>{config.title || t('Gerade wichtig')}</h3>
{#if list.length}
	<div class={['items', { list: config.view === 'list' }]}>
		{#each list as x (x.id)}
			{const url = $derived(picture(x))}
			<div class="item">
				<button class="flex grow" disabled={app.editing} onclick={() => open(x)}>
					{#if url}<img src={url} alt="" onerror={() => broken.push(url)} />{:else}<span class="round mark"><Icon name={x.icon} /></span>{/if}
					<span class="grow"><b class="cut">{x.title}</b><small class="cut">{x.text}</small></span>
				</button>
				{#if config.controls !== false}{#each x.buttons as b (b.label)}<button class="round s" disabled={app.editing} aria-label={`${x.title}: ${b.label}`} title={b.label} onclick={() => press(b)}><Icon name={b.icon} /></button>{/each}{/if}
				{#if x.percent !== undefined}<i style:width="{x.percent}%"></i>{/if}
			</div>
		{/each}
	</div>
{:else}<div class="empty"><Icon name="mdi:sleep" />{t('Alles ruhig')}</div>{/if}

<style>
	h3 {
		margin-bottom: 10px;
	}
	.items {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
		gap: 9px;
	}
	.list {
		grid-template-columns: minmax(0, 1fr);
	}
	.item {
		position: relative;
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 0;
		min-height: 62px;
		padding: 9px 11px;
		border-radius: 18px;
		background: var(--box);
		overflow: hidden;
	}
	.item .grow .grow > * {
		display: block;
	}
	.item > .flex:disabled {
		opacity: 1;
	}
	.mark {
		color: var(--accent);
		background: color-mix(in srgb, var(--accent) 18%, transparent);
	}
	img {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 12px;
		object-fit: cover;
	}
	i {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--accent);
		transition: width 0.6s;
	}
</style>
