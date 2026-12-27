<script lang="ts">
	import { heatMode } from '$cards/heating/logic';
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, domainOf, nameOf, number, relative } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from '$lib/ui/Map.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Bedienung für seltenere Arten von Geräten und Helfern */
	let { id }: { id: string } = $props();
	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const domain = $derived(domainOf(id));
	const can = $derived((bit: number) => Boolean((a.supported_features ?? 0) & bit));
	const call = (service: string, data: Record<string, unknown> = {}) => app.call(`${domain}.${service}`, data, { entity_id: id });

	/** Restzeit eines Timers in Sekunden, läuft im Sekundentakt */
	let tick = $state(Date.now());
	$effect(() => {
		if (domain !== 'timer' || e?.state !== 'active') return;
		const timer = setInterval(() => (tick = Date.now()), 1000);
		return () => clearInterval(timer);
	});
	const left = $derived.by(() => {
		if (e?.state === 'active' && a.finishes_at) return Math.max(0, Math.round((Date.parse(a.finishes_at) - tick) / 1000));
		const [h, m, s] = String((e?.state === 'paused' ? a.remaining : a.duration) ?? '0:0:0').split(':').map(Number);
		return h * 3600 + m * 60 + s;
	});
	const two = (n: number) => String(n).padStart(2, '0');

	const DATES: Record<string, { type: string; service: string; key: string }> = {
		date: { type: 'date', service: 'date.set_value', key: 'date' },
		time: { type: 'time', service: 'time.set_value', key: 'time' },
		datetime: { type: 'datetime-local', service: 'datetime.set_value', key: 'datetime' }
	};
	const date = $derived(domain === 'input_datetime' ? { type: a.has_date && a.has_time ? 'datetime-local' : a.has_date ? 'date' : 'time', service: 'input_datetime.set_datetime', key: a.has_date && a.has_time ? 'datetime' : a.has_date ? 'date' : 'time' } : DATES[domain]);
	const dateValue = $derived.by(() => {
		const state = e?.state ?? '';
		if (domain === 'datetime') {
			const d = new Date(state);
			return Number.isNaN(d.getTime()) ? '' : `${d.toLocaleDateString('sv')}T${two(d.getHours())}:${two(d.getMinutes())}`;
		}
		return date?.type === 'time' ? state.slice(0, 5) : state.replace(' ', 'T').slice(0, 16);
	});
	function setDate(value: string) {
		if (!value || !date) return;
		const out = date.type === 'time' ? `${value}:00` : date.type === 'date' ? value : domain === 'datetime' ? new Date(value).toISOString() : `${value.replace('T', ' ')}:00`;
		app.call(date.service, { [date.key]: out }, { entity_id: id });
	}
</script>

{#if domain === 'input_text' || domain === 'text'}
	<section class="glass sheet">
		<input class="field" type={a.mode === 'password' ? 'password' : 'text'} aria-label={nameOf(e, id)} value={e?.state === 'unknown' ? '' : e?.state} minlength={a.min} maxlength={a.max} autocomplete="off" onchange={(ev) => call('set_value', { value: ev.currentTarget.value })} />
	</section>
{:else if date}
	<section class="glass sheet"><input class="field" type={date.type} aria-label={nameOf(e, id)} value={dateValue} onchange={(ev) => setDate(ev.currentTarget.value)} /></section>
{:else if domain === 'counter'}
	<section class="glass sheet">
		<div class="between">
			<button class="round" aria-label={t('Weniger')} onclick={() => call('decrement')}><Icon name="mdi:minus" /></button>
			<b class="big">{e?.state}</b>
			<button class="round" aria-label={t('Mehr')} onclick={() => call('increment')}><Icon name="mdi:plus" /></button>
		</div>
		<button class="btn" onclick={() => call('reset')}><Icon name="mdi:restore" size={18} />{t('Zurücksetzen')}</button>
	</section>
{:else if domain === 'timer'}
	<section class="glass sheet">
		<b class="big center">{Math.floor(left / 3600) ? `${Math.floor(left / 3600)}:` : ''}{two(Math.floor((left % 3600) / 60))}:{two(left % 60)}</b>
		<div class="two">
			{#if e?.state === 'active'}<button class="btn" onclick={() => call('pause')}><Icon name="mdi:pause" />{t('Pause')}</button>
			{:else}<button class="btn primary" onclick={() => call('start')}><Icon name="mdi:play" />{t('Start')}</button>{/if}
			<button class="btn" disabled={e?.state === 'idle'} onclick={() => call('cancel')}><Icon name="mdi:stop" />{t('Abbrechen')}</button>
		</div>
		{#if e?.state === 'idle'}
			<label class="line"><span class="grow">{t('Dauer in Minuten')}</span><input class="field short" type="number" min="1" max="1440" placeholder={String(Math.round(left / 60))} onchange={(ev) => Number(ev.currentTarget.value) > 0 && call('start', { duration: Math.round(Number(ev.currentTarget.value) * 60) })} /></label>
		{/if}
	</section>
{:else if domain === 'valve'}
	<section class="glass sheet">
		<div class="two">
			<button class="btn" onclick={() => call('open_valve')}><Icon name="mdi:valve-open" />{t('Öffnen')}</button>
			<button class="btn" onclick={() => call('close_valve')}><Icon name="mdi:valve-closed" />{t('Schließen')}</button>
		</div>
		{#if can(4)}<Slider value={a.current_position} step={5} label={t('Öffnung in Prozent')} onset={(v) => call('set_valve_position', { position: v })} />{/if}
	</section>
{:else if domain === 'water_heater'}
	<section class="glass sheet">
		{#if can(1)}
			<div class="between"><span class="label">{t('Zieltemperatur')}</span><b>{a.temperature ?? '–'} °C</b></div>
			<Slider value={a.temperature} min={a.min_temp ?? 30} max={a.max_temp ?? 70} step={a.target_temp_step ?? 1} label={t('Zieltemperatur')} onset={(v) => call('set_temperature', { temperature: v })} />
			{#if a.current_temperature !== undefined}<small>{t('Wasser jetzt {n} °C', { n: number(Number(a.current_temperature)) })}</small>{/if}
		{/if}
		{#if can(2) && a.operation_list?.length}<Select label={t('Betriebsart')} value={a.operation_mode} options={a.operation_list.map((o: string) => [o, t(heatMode(o))] as const)} onchange={(v) => call('set_operation_mode', { operation_mode: v })} />{/if}
		{#if can(4)}<div class="line"><span class="grow">{t('Abwesend')}</span><Switch on={a.away_mode === 'on'} label={t('Abwesend')} onchange={(on) => call('set_away_mode', { away_mode: on })} /></div>{/if}
	</section>
{:else if domain === 'lawn_mower'}
	<section class="glass sheet two">
		<button class="btn" onclick={() => call('start_mowing')}><Icon name="mdi:play" />{t('Start')}</button>
		<button class="btn" onclick={() => call('pause')}><Icon name="mdi:pause" />{t('Pause')}</button>
		<button class="btn" onclick={() => call('dock')}><Icon name="mdi:home-import-outline" />{t('Zur Station')}</button>
	</section>
{:else if domain === 'person' || domain === 'device_tracker'}
	<section class="glass map"><Map ids={[id]} zoom={15} /></section>
	{#if a.gps_accuracy !== undefined || a.battery_level !== undefined}
		<section class="glass sheet">
			{#if a.battery_level !== undefined}<div class="between"><span>{t('Akku')}</span><b>{a.battery_level} %</b></div>{/if}
			{#if a.gps_accuracy !== undefined}<div class="between"><span>{t('Genauigkeit')}</span><b>{a.gps_accuracy} m</b></div>{/if}
		</section>
	{/if}
{:else if domain === 'fan'}
	<section class="glass sheet">
		{#if can(1) || a.percentage !== undefined}<span class="label">{t('Stufe')}</span><Slider value={a.percentage ?? 0} step={a.percentage_step ?? 1} label={t('Stufe')} onset={(v) => call('set_percentage', { percentage: v })} />{/if}
		{#if a.preset_modes?.length}<Select label={t('Programm')} value={a.preset_mode} options={a.preset_modes.map((o: string) => [o, o] as const)} onchange={(v) => call('set_preset_mode', { preset_mode: v })} />{/if}
		{#if can(2)}<div class="line"><span class="grow">{t('Schwenken')}</span><Switch on={Boolean(a.oscillating)} label={t('Schwenken')} onchange={(on) => call('oscillate', { oscillating: on })} /></div>{/if}
		{#if can(4)}<div class="seg">{#each [['forward', 'Vorwärts'], ['reverse', 'Rückwärts']] as [value, name] (value)}<button class={{ on: a.direction === value }} onclick={() => call('set_direction', { direction: value })}>{t(name)}</button>{/each}</div>{/if}
	</section>
{:else if domain === 'automation' || domain === 'script'}
	<section class="glass sheet">
		<div class="between"><span>{t('Zuletzt gelaufen')}</span><b>{a.last_triggered ? relative(new Date(a.last_triggered), app.now) : t('Noch nie')}</b></div>
		{#if domain === 'automation'}<button class="btn" onclick={() => call('trigger')}><Icon name="mdi:play" size={18} />{t('Jetzt ausführen')}</button>
		{:else if e?.state === 'on'}<button class="btn" onclick={() => call('turn_off')}><Icon name="mdi:stop" size={18} />{t('Anhalten')}</button>{/if}
	</section>
{:else if domain === 'image' && a.entity_picture}
	<section class="glass"><img src={ha.url(a.entity_picture)} alt={nameOf(e, id)} /></section>
{:else if domain === 'sun'}
	<section class="glass sheet">
		{#each [['Aufgang', a.next_rising], ['Untergang', a.next_setting]] as [name, at] (name)}{#if at}<div class="between"><span>{t(name)}</span><b>{dayName(new Date(at), app.now)}, {clock(new Date(at))}</b></div>{/if}{/each}
	</section>
{/if}

<style>
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.center {
		text-align: center;
	}
	.short {
		width: 90px;
	}
	.map {
		position: relative;
		height: 280px;
		overflow: hidden;
		border-radius: 18px;
	}
	img {
		display: block;
		width: 100%;
		border-radius: 18px;
	}
</style>
