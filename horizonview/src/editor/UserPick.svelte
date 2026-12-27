<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';

	/** Benutzer von Home Assistant antippen, schreibt nach `config.users` */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const chosen = $derived((config.users ?? []) as string[]);
	let users = $state.raw<{ id: string; name: string }[]>();
	$effect(() => {
		void ha
			.send<{ id: string; name: string; is_active: boolean; system_generated: boolean }[]>({ type: 'config/auth/list' })
			.then((all) => (users = all.filter((u) => u.is_active && !u.system_generated)))
			.catch(() => (users = []));
	});
	const flip = (id: string) =>
		change((c) => {
			const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
			if (next.length) c.users = next;
			else delete c.users;
		});
</script>

<div class="chips">
	{#each users ?? [] as u (u.id)}<button type="button" class={['chip', { on: chosen.includes(u.id) }]} aria-pressed={chosen.includes(u.id)} onclick={() => flip(u.id)}>{u.name}</button>{:else}<small>{users ? t('Benutzer konnten nicht geladen werden') : t('Lädt …')}</small>{/each}
</div>
{#if chosen.length && !chosen.includes(ha.userId) && app.editing}<small>{t('Du selbst siehst sie dann nur noch beim Bearbeiten.')}</small>{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip {
		min-height: 32px;
	}
</style>
