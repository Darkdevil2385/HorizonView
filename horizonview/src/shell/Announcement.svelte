<script lang="ts">
	/** Angekommene Durchsagen, groß und über allem */
	import { announce } from '$lib/announce/announce.svelte';
	import { clock } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	announce.start();
</script>

{#if announce.showing.length}
	<div class="stage" role="alert">
		{#each announce.showing as a (a.id)}
			<button class="one" aria-label={t('Durchsage schließen')} onclick={() => announce.dismiss(a)}>
				<span class="who"><Icon name="mdi:bullhorn-outline" size={22} />{a.by ? t('Durchsage von {name}', { name: a.by }) : t('Durchsage')}<time>{clock(new Date(a.at))}</time></span>
				<span class={['text', { long: a.text.length > 60, longer: a.text.length > 140 }]}>{a.text}</span>
				<small>{t('Antippen schließt')}</small>
			</button>
		{/each}
	</div>
{/if}

<style>
	/* Auch über Bildschirmschoner und Kamera */
	.stage {
		position: fixed;
		z-index: 86;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: safe center;
		align-items: center;
		gap: 14px;
		padding: 20px;
		overflow-y: auto;
		background: #000a;
	}
	.one {
		display: grid;
		gap: 16px;
		width: min(100%, 820px);
		padding: clamp(20px, 4vw, 40px);
		border-radius: var(--round);
		background: var(--sheet);
		border: 2px solid var(--accent);
		box-shadow: 0 12px 50px #0008;
		text-align: left;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--accent);
		font-weight: 650;
	}
	time {
		margin-left: auto;
		color: var(--fg);
		opacity: 0.7;
	}
	.text {
		font-size: clamp(30px, 6vw, 60px);
		font-weight: 750;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.long {
		font-size: clamp(24px, 4.4vw, 42px);
	}
	.longer {
		font-size: clamp(19px, 3vw, 28px);
	}
	small {
		opacity: 0.65;
	}
</style>
