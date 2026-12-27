<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { relative } from '$lib/ha/format';
	import { hints } from '$lib/hints/hints.svelte';
	import List from '$lib/hints/List.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	// Auf einem anderen Gerät schon abgehakt?
	$effect(() => void hints.refresh());
	/** Einfaches Markdown als reiner Text: Links und Sternchen auflösen, kein HTML */
	const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#]{1,3}/g, '');
</script>

{#if hints.list.length}<List list={hints.list} full />{/if}
{#if hints.list.length && ha.notices.length}<h3>{t('Aus Home Assistant')}</h3>{/if}
{#each ha.notices as n (n.notification_id)}
	<section class="glass">
		<div class="between"><b>{n.title || t('Meldung')}</b><button class="round s" aria-label={t('Meldung schließen')} onclick={() => app.call('persistent_notification.dismiss', { notification_id: n.notification_id })}><Icon name="mdi:check" /></button></div>
		<p>{plain(n.message)}</p>
		{#if n.created_at}<small>{relative(new Date(n.created_at), app.now)}</small>{/if}
	</section>
{/each}
{#if !hints.count}<div class="empty"><Icon name="mdi:bell-check-outline" />{t('Keine Meldungen')}</div>{/if}

<style>
	section {
		padding: 14px;
		border-radius: 18px;
	}
	p {
		margin: 6px 0;
		white-space: pre-line;
		overflow-wrap: anywhere;
		font-size: 13px;
	}
</style>
