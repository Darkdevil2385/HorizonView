<script lang="ts">
	/** Fächer eines Kindes, Tag für Tag. Die Eingabetaste springt zur nächsten Stunde. */
	import { t } from '$lib/i18n';
	import { WEEKDAY_LABEL, WEEKDAYS } from '$lib/timers';
	import type { Config } from '$lib/types';
	import { COMMON, HOURS, subjects, type Hour } from './lessons';
	let { config, parent, change }: { config: Config; parent?: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const uid = $props.id();
	let day = $state(0);
	let week = $state<'a' | 'b'>('a');
	const turn = $derived(parent?.ab ? week : 'a');
	const hours = $derived((parent?.hours ?? HOURS) as Hour[]);
	const names = $derived((config[turn]?.[day] ?? []) as string[]);
	const known = $derived([...new Set([...subjects(parent ?? {}), ...COMMON.map((s) => t(s))])]);
	function put(i: number, value: string) {
		change((c) => {
			const all: string[][] = Array.from({ length: Math.max(day + 1, c[turn]?.length ?? 0) }, (_, d) => [...(c[turn]?.[d] ?? [])]);
			// Keine Lücken, `undefined` ginge beim Speichern verloren
			all[day] = Array.from({ length: Math.max(all[day].length, i + 1) }, (_, n) => (n === i ? value.slice(0, 40) : (all[day][n] ?? '')));
			c[turn] = all;
		}, `${turn}.${day}.${i}`);
	}
	function next(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (e.key !== 'Enter') return;
		e.preventDefault();
		const all = [...e.currentTarget.closest('.plan')!.querySelectorAll('input')];
		all[all.indexOf(e.currentTarget) + 1]?.focus();
	}
</script>

<div class="plan">
	{#if parent?.ab}<div class="seg">{#each ['a', 'b'] as const as w (w)}<button type="button" class={{ on: week === w }} aria-pressed={week === w} onclick={() => (week = w)}>{w === 'a' ? t('Woche A') : t('Woche B')}</button>{/each}</div>{/if}
	<div class="seg">{#each WEEKDAYS.slice(0, parent?.saturday ? 6 : 5) as d, i (d)}<button type="button" class={{ on: day === i }} aria-pressed={day === i} onclick={() => (day = i)}>{t(WEEKDAY_LABEL[d])}</button>{/each}</div>
	{#each hours as h, i (`${turn}${day}-${i}`)}
		<label class="flex"><span><b>{i + 1}.</b><small>{h.from}</small></span><input class="field" list={uid} placeholder={t('Frei')} aria-label={t('{n}. Stunde', { n: i + 1 })} value={names[i] ?? ''} oninput={(e) => put(i, e.currentTarget.value)} onkeydown={next} /></label>
	{/each}
	<datalist id={uid}>{#each known as s (s)}<option value={s}></option>{/each}</datalist>
</div>

<style>
	.plan {
		display: grid;
		gap: 7px;
	}
	span {
		display: grid;
		flex: none;
		width: 42px;
		font-size: 13px;
		line-height: 1.2;
	}
	small {
		font-size: 11px;
	}
	.field {
		min-height: 38px;
	}
</style>
