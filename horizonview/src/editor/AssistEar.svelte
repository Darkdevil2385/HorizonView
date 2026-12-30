<script lang="ts">
	import type { AssistConfig } from '$lib/assist/assist';
	import { assist } from '$lib/assist/assist.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Select from '$lib/ui/Select.svelte';
	/** Womit zugehört wird, und ob es an diesem Gerät geht */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const options: [string, string][] = [['', t('Automatisch')], ['here', t('Mikrofon dieses Geräts')], ['device', t('Sprachgerät')]];
	const now = $derived({
		here: t('Hier hört das Mikrofon dieses Geräts zu.'),
		device: t('Hier hört das Sprachgerät zu. Es fragt „Ja?“ und antwortet auch selbst.'),
		https: t('Über eine http-Adresse gibt der Browser das Mikrofon nicht frei. Es geht über https, in der Kiosk-App für Wandgeräte ab 0.3.5 oder mit einem Sprachgerät.'),
		none: t('An diesem Gerät geht nur Schreiben.')
	}[assist.ear]);
</script>

<Select value={config.ear ?? ''} label={t('Zuhören mit')} {options} onchange={(v) => change((c) => { if (v) (c as AssistConfig).ear = v as AssistConfig['ear']; else delete c.ear; }, 'ear')} />
<small>{now}</small>
