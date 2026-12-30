<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { relative } from '$lib/ha/format';
	import { hints } from '$lib/hints/hints.svelte';
	import List from '$lib/hints/List.svelte';
	import { t } from '$lib/i18n';
	import { tell } from '$lib/notices';
	import Icon from '$lib/ui/Icon.svelte';
	// Auf einem anderen Gerät schon abgehakt?
	$effect(() => void hints.refresh());
</script>

{#if hints.list.length}<List list={hints.list} full />{/if}
{#if hints.list.length && ha.notices.length}<h3>{t('Aus Home Assistant')}</h3>{/if}
{#each ha.notices as n (n.notification_id)}
	{const x = $derived(tell(n))}
	{const place = $derived(ha.isAdmin ? x.log : undefined)}
	<section class={['glass', x.level]}>
		<span class="round s mark"><Icon name={x.icon} /></span>
		<div class="grow">
			<b>{x.title}</b>
			<p>{x.text}</p>
			<div class="between foot">
				{#if n.created_at}<small>{relative(new Date(n.created_at), app.now)}</small>{/if}
				{#if place}<button class="btn" onclick={() => (app.panel = { kind: 'log', place, from: { kind: 'notices' } })}><Icon name="mdi:text-box-search-outline" size={17} />{t('Im Protokoll ansehen')}</button>{/if}
			</div>
		</div>
		<button class="round s" aria-label={t('Meldung schließen')} title={t('Meldung schließen')} onclick={() => app.call('persistent_notification.dismiss', { notification_id: n.notification_id })}><Icon name="mdi:check" /></button>
		<!-- Die ganze Fläche führt ins Protokoll, für Tastatur und Vorleser gibt es den Knopf -->
		{#if place}<button class="cover" tabindex="-1" aria-hidden="true" onclick={() => (app.panel = { kind: 'log', place, from: { kind: 'notices' } })}></button>{/if}
	</section>
{/each}
{#if !hints.count}<div class="empty"><Icon name="mdi:bell-check-outline" />{t('Keine Meldungen')}</div>{/if}

<style>
	section {
		--tone: var(--accent);
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 11px;
		padding: 11px 10px;
		border-radius: 18px;
	}
	.warn {
		--tone: #f59e0b;
	}
	.bad {
		--tone: #e5484d;
	}
	.grow {
		min-width: 0;
	}
	.mark {
		flex: none;
		color: #fff;
		background: var(--tone);
	}
	.info .mark {
		color: var(--on-accent);
	}
	b {
		display: block;
		overflow-wrap: anywhere;
		line-height: 1.3;
	}
	p {
		margin: 5px 0 8px;
		white-space: pre-line;
		overflow-wrap: anywhere;
		font-size: 13px;
	}
	.foot {
		flex-wrap: wrap;
		gap: 7px;
	}
	.foot .btn {
		min-height: 36px;
		padding: 5px 13px;
	}
	.cover {
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	section > :global(.round:not(.mark)),
	.foot .btn {
		position: relative;
		z-index: 1;
	}
</style>
