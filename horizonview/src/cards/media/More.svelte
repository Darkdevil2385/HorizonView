<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import { appOf, isOff, titleOf } from './apps';
	import Buttons from './Buttons.svelte';
	import { can } from './info';
	import { watchPlayer } from './player.svelte';
	import Pad from './Pad.svelte';
	import Progress from './Progress.svelte';
	import Tone from './Tone.svelte';
	import Volume from './Volume.svelte';

	let { config }: { config: Config; tab?: string } = $props();
	const p = watchPlayer(() => config);
	let broken = $state<string[]>([]);
	const picture = $derived([p.wide, p.cover].find((x) => x && !broken.includes(x)));
	/** Eingang und Klangprogramm, erst vom Gerät, dann vom Verstärker */
	const devices = $derived([...new Set([p.now?.entity, p.now?.audio, p.receiver])].flatMap((id) => (id && ha.get(id) && !isOff(ha.get(id)!.state) ? [ha.get(id)!] : [])));
	/** Klang und Gruppe gehören zu dem, was den Ton macht */
	const speaker = $derived([p.receiver, p.now?.audio, p.now?.entity].find((id) => id?.startsWith('media_player.')));
	const list = (x: unknown) => (Array.isArray(x) ? x : []).map((s) => [String(s), String(s)] as const);
</script>

{#if !p.now}<div class="empty"><Icon name="mdi:speaker" />{t('Wähle einen Fernseher oder Lautsprecher')}</div>
{:else}
	<div class="cols">
		<div class="stack">
			<section class="glass now">
				{#if picture}<img class={['picture', { square: picture === p.cover }]} src={picture} alt="" onerror={() => broken.push(picture)} />{/if}
				<div class="stack info">
					<div>
						<small>{[p.program?.name, p.device, p.off ? t('Aus') : p.unsure ? stateText(p.entity) : p.playing ? t('Wiedergabe') : t('Pausiert')].filter(Boolean).join(' · ')}</small>
						<h2>{p.title || p.program?.name || p.now.name}</h2>
						{#if p.line}<span class="dim">{p.line}</span>{/if}
					</div>
					{#if p.live || p.facts.length}<div class="facts">{#if p.live}<span class="chip">{t('Live')}</span>{/if}{#each p.facts as f (f.text)}<span class="chip">{#if f.icon}<Icon name={f.icon} size={14} />{/if}{f.text}</span>{/each}{#if p.film.info?.minutes && !p.length}<span class="chip">{t('{n} Min.', { n: p.film.info.minutes })}</span>{/if}</div>{/if}
					{#if !p.off}
						<Progress {p} ends />
						<div class="center"><Buttons {p} modes jump /></div>
					{/if}
					{#if p.title && p.film.info?.overview}<p>{p.film.info.overview}</p>{/if}
				</div>
			</section>
		</div>
		<div class="stack">
			{#if !p.off && p.sound && (p.steps || !Number.isNaN(p.loud))}
				<section class="glass sheet">
					<div class="between"><span class="label">{t('Lautstärke')}</span><small class="cut">{nameOf(ha.get(p.receiver) ?? p.sound)}</small></div>
					<Volume {p} slider />
				</section>
			{/if}
			{#if p.remote}<section class="glass sheet"><span class="label">{t('Fernbedienung')}</span><Pad {p} full shown={config.pad} /></section>{/if}
			{#each devices as d (d.entity_id)}
				{#if (can(d.attributes, 'source') && d.attributes.source_list?.length) || (can(d.attributes, 'sound') && d.attributes.sound_mode_list?.length)}
					<section class="glass sheet">
						<span class="label">{nameOf(d)}</span>
						{#if d.attributes.source_list?.length}<div><small>{t('Quelle')}</small><Select label={t('Quelle')} value={d.attributes.source} options={list(d.attributes.source_list)} onchange={(source) => p.call('select_source', { source }, d.entity_id)} /></div>{/if}
						{#if d.attributes.sound_mode_list?.length}<div><small>{t('Klangprogramm')}</small><Select label={t('Klangprogramm')} value={d.attributes.sound_mode} options={list(d.attributes.sound_mode_list)} onchange={(sound_mode) => p.call('select_sound_mode', { sound_mode }, d.entity_id)} /></div>{/if}
					</section>
				{/if}
			{/each}
			{#if config.tone !== false && !p.off && speaker}<Tone id={speaker} />{/if}
			{#if p.sources.length > 1}
				<section class="glass sheet">
					<span class="label">{t('Geräte')}</span>
					<div>
						{#each p.sources as s (s.entity)}
							<div class="line">
								<button class="flex grow" disabled={isOff(s.state)} aria-pressed={s.entity === p.now.entity} onclick={() => p.pick(s.entity)}><span class={['round s', { on: s.entity === p.now.entity && !p.off }]}><Icon name={appOf(s.attributes)?.icon ?? 'mdi:speaker'} /></span><span class="grow"><b class="cut name">{s.name}</b><small class="cut name">{[stateText(ha.get(s.entity)), titleOf(s.attributes) || appOf(s.attributes)?.name].filter(Boolean).join(' · ')}</small></span></button>
								<button class="round s" aria-label={t('Alles zu {name}', { name: s.name })} onclick={() => app.details(s.entity)}><Icon name="mdi:chevron-right" /></button>
							</div>
						{/each}
					</div>
				</section>
			{/if}
			{#if p.off ? p.canOn : p.canOff}<button class="btn" onclick={() => p.power(p.off)}><Icon name="mdi:power" />{p.off ? t('Einschalten') : t('Ausschalten')}</button>{/if}
		</div>
	</div>
{/if}

<style>
	.now {
		overflow: hidden;
		border-radius: 18px;
	}
	.picture {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
	}
	.square {
		width: min(240px, 70%);
		aspect-ratio: 1;
		margin: 18px auto 0;
		border-radius: 16px;
		box-shadow: 0 8px 28px #0005;
	}
	.info {
		padding: 15px;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.center {
		display: flex;
		justify-content: center;
	}
	p {
		color: var(--dim);
		font-size: 13px;
		line-height: 1.5;
	}
	.name {
		display: block;
	}
</style>
