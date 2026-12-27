<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	interface User {
		id: string;
		name: string | null;
		username?: string | null;
		is_owner?: boolean;
		is_active?: boolean;
		system_generated?: boolean;
		group_ids?: string[];
	}
	const load = async () => (await ha.send<User[]>({ type: 'config/auth/list' })).filter((u) => !u.system_generated && u.is_active !== false);
	const users = load();
	const isAdmin = (u: User) => Boolean(u.is_owner || u.group_ids?.includes('system-admin'));
	const nameOf = (id: string) => app.list.find((d) => d.id === id)?.name ?? t('Gelöschtes Dashboard');
	const pick = (u: User, name: string, id: string) =>
		app.assign(u.id, id ? { ...app.settings.users?.[u.id], dashboard: id } : undefined, id ? t('{name} bekommt jetzt „{dash}“', { name, dash: nameOf(id) }) : t('{name} wählt jetzt selbst', { name }));
</script>

<small>{t('Gilt, sobald HorizonView dort neu geladen wird. Mit festem Dashboard sieht ein Benutzer nur dieses. Admins können immer wechseln.')}</small>
{#await users then list}
	{#each list as u (u.id)}
		{const name = $derived(u.name || u.username || u.id)}
		{const mine = $derived(app.settings.users?.[u.id])}
		{const options = $derived<[string, string][]>([['', t('Wählt selbst')], ...app.list.map((d): [string, string] => [d.id, d.name]), ...(mine && !app.list.some((d) => d.id === mine.dashboard) ? [[mine.dashboard, t('Gelöschtes Dashboard')] as [string, string]] : [])])}
		<div class="user">
			<div class="between"><b class="cut">{name}</b>{#if isAdmin(u)}<small>Admin</small>{/if}</div>
			<Select value={mine?.dashboard ?? ''} {options} label={t('Dashboard von {name}', { name })} onchange={(id) => pick(u, name, id)} />
			{#if mine && !isAdmin(u)}<div class="between"><small>{t('Darf ein anderes wählen')}</small><Switch on={Boolean(mine.free)} label={`${name}: ${t('Darf ein anderes wählen')}`} onchange={(free) => app.assign(u.id, { ...mine, free }, t('Gespeichert'))} /></div>{/if}
		</div>
	{/each}
{:catch}<small>{t('Die Benutzer konnten nicht geladen werden.')}</small>{/await}

<style>
	.user {
		display: grid;
		gap: 7px;
		padding: 11px 13px;
		border: 1px solid var(--line);
		border-radius: 16px;
	}
</style>
