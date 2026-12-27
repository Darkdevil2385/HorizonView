<script lang="ts">
	import { t } from '$lib/i18n';
	import { play, unlockSound } from '$lib/shared/sound';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	/** Den gewählten Ton einmal anhören */
	let { config }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	function listen() {
		unlockSound();
		// Beim allerersten Ton braucht der Browser einen Moment
		setTimeout(() => play(String(config.sound || 'gong'), Number(config.volume ?? 70)), 120);
	}
</script>

<button type="button" class="btn" onclick={listen}><Icon name="mdi:volume-high" size={18} />{t('Anhören')}</button>
