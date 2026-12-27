<script lang="ts">
	/** Abgelaufene Timer, über allem und auf jeder Seite */
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { shared } from '$lib/shared/shared.svelte';
	import { unlockSound } from '$lib/shared/sound';
	import Icon from '$lib/ui/Icon.svelte';
	const ago = (end: number) => Math.floor((shared.now - end) / 60_000);
</script>

<svelte:window onpointerdown={unlockSound} />
{#if shared.ringing.length && !app.editing}
	<div class="ringing" role="alert">
		{#each shared.ringing as r (r.id)}
			<div class="one">
				<span class="bell"><Icon name={r.icon || 'mdi:bell-ring'} size={26} /></span>
				<span class="grow"><b class="cut">{r.name || t('Timer')}</b><small>{ago(r.end) ? t('Seit {n} Min abgelaufen', { n: ago(r.end) }) : t('Abgelaufen')}</small></span>
				<button class="btn" onclick={() => shared.again(r, 60_000)}>{t('+1 Min')}</button>
				<button class="btn primary" onclick={() => shared.dismiss(r)}><Icon name="mdi:check" size={18} />{t('Fertig')}</button>
			</div>
		{/each}
	</div>
{/if}

<style>
	/* Auch über dem Bildschirmschoner */
	.ringing {
		position: fixed;
		z-index: 85;
		top: 14px;
		left: 50%;
		translate: -50% 0;
		display: grid;
		gap: 8px;
		width: min(94vw, 480px);
	}
	.one {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 14px;
		border-radius: 20px;
		background: var(--sheet);
		border: 2px solid var(--accent);
		box-shadow: 0 8px 34px #0006;
	}
	.one > .grow {
		display: grid;
	}
	.bell {
		display: grid;
		color: var(--accent);
		transform-origin: 50% 10%;
		animation: shake 1s ease-in-out infinite;
	}
	@keyframes shake {
		0%, 50%, 100% { rotate: 0deg; }
		10%, 30% { rotate: 14deg; }
		20%, 40% { rotate: -14deg; }
	}
	:global(.low) .bell {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.bell {
			animation: none;
		}
	}
	@media (max-width: 480px) {
		.btn {
			padding: 9px 11px;
		}
	}
</style>
