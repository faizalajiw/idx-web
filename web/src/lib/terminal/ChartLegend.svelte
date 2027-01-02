<script lang="ts">
	import type { ChartResearch, ChartScenario, Projection, ResearchStock } from '#lib/types.ts';
	import { fmtNum, fmtCompact } from '#lib/format.ts';
	import type { Layers } from './chart.ts';
	import { amount } from './research.svelte.ts';
	import RadarSummary from './RadarSummary.svelte';

	let {
		stock,
		smart = false,
		trend,
		pattern,
		layers,
		selected,
		result,
		projection,
		scenario,
		failed,
		needsHistory,
		date
	}: {
		stock: ResearchStock;
		smart?: boolean;
		trend?: string;
		pattern?: string;
		layers: Layers;
		selected: string[];
		result: ChartResearch | null;
		projection?: Projection;
		scenario?: ChartScenario;
		failed: boolean;
		needsHistory: boolean;
		date: string;
	} = $props();
	const activity = $derived(result?.activity?.find((a) => a.date === date));
	const events = $derived(result?.events.filter((e) => e.date === date) ?? []);
	const price = (v: number) => fmtNum(v, Number.isInteger(v) ? 0 : 2);
</script>

{#if smart}
	<section class="legend ml-num" aria-label="Ringkasan Smart Auto">
		<span>Chart Insight · <b>{trend}</b></span>
		{#if layers.radar}<span>Radar EOD · <b>{pattern ?? stock.tags?.[0]}</b></span>{/if}
		<span
			>Confluence · <b
				>{selected.filter((key) => stock.checks?.[key] === true).length}/{selected.filter(
					(key) => stock.checks?.[key] != null
				).length || '–'}</b
			></span
		>
		{#if !result}<span>{failed ? 'Data alat belum tersedia' : 'Memuat alat chart…'}</span>{/if}
		{#if layers.detector}<span
				>ML Detector · <b>{events.at(-1)?.label ?? result?.events.at(-1)?.label}</b></span
			>{/if}
		{#if layers.flow && activity?.net != null}<span
				>Net asing <b>{fmtCompact(activity.net).replace('.', ',')}</b></span
			>{/if}
		{#if layers.transactions && activity?.value_ratio != null}<span
				>{activity.spike ? 'Lonjakan transaksi' : 'Nilai transaksi'}
				<b>{amount(activity.value_ratio, '×')}</b></span
			>{/if}
		{#if scenario}<span
				>Simulasi · Entry {price(scenario.entry_ref)} · TP {price(scenario.target)} · SL {price(
					scenario.stop
				)}</span
			>{/if}
		{#if projection}<span
				>Proyeksi +{projection.horizon} sesi · P50 <b>{price(projection.bands[1].at(-1)!)}</b></span
			>{/if}
	</section>
{:else if needsHistory || layers.radar || layers.confluence}
	<div class="legend ml-num" aria-label="Indikator chart">
		{#if needsHistory && !result}
			<span>{failed ? 'Data indikator tidak tersedia.' : 'Memuat indikator…'}</span>
		{:else if result}
			{#if layers.cone}
				{#if projection}
					<span class="cone">Simulasi +{projection.horizon} sesi</span>
					{#each projection.bands as band, i (i)}<span
							>P{[10, 50, 90][i]} <b>{price(band.at(-1)!)}</b></span
						>{/each}
				{:else}<span>Proyeksi belum tersedia.</span>{/if}
			{/if}
			{#if layers.setup}
				{#if scenario}
					<span title="Simulasi dari harga penutupan">Entry <b>{price(scenario.entry_ref)}</b></span
					>
					<span class="text-up">TP1 {price(scenario.target)}</span>
					<span class="text-down">SL {price(scenario.stop)}</span>
					<span>Simulasi 1:{scenario.rr}</span>
				{:else}<span>Level simulasi belum tersedia.</span>{/if}
			{/if}
			{#if layers.detector}
				{#each events as e, i (i)}
					<span class={e.side > 0 ? 'text-up' : 'text-down'}
						>{e.label} {price(e.level)}{e.end == null ? '' : ' – ' + price(e.end)}</span
					>
				{:else}<span>Detector · {result.events.length} sinyal / 30 sesi</span>{/each}
			{/if}
			{#if layers.flow}
				<span
					>Net asing <b
						>{activity?.net == null ? '—' : fmtCompact(activity.net).replace('.', ',')}</b
					></span
				>
				<span>10 sesi terakhir · {stock.flow ?? '—'}</span>
			{/if}
			{#if layers.transactions}
				<span>Nilai transaksi <b>{amount(activity?.value_ratio, '×')}</b></span>
				<span><i></i> ≥2× rerata 20 sesi</span>
			{/if}
		{/if}
		{#if layers.radar}
			<RadarSummary {stock} />
		{/if}
		{#if layers.confluence}
			<span>Confluence EOD</span>
			{#each selected as key (key)}
				{@const pass = stock.checks?.[key]}
				<span class:mint={pass === true}>{key} {pass == null ? '—' : pass ? '✓' : '×'}</span>
			{:else}<span>Pilih syarat di Alat.</span>{/each}
		{/if}
	</div>
{/if}

<style>
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 13px;
		padding: 0 13px 8px;
		font-size: 11px;
		color: var(--muted);
		max-height: 85px;
		overflow: auto;
	}
	b {
		color: var(--fg);
		font-weight: 550;
	}
	i {
		display: inline-block;
		width: 7px;
		height: 7px;
		background: #dfa64c;
		border-radius: 50%;
	}
	.cone {
		color: #43b6e0;
	}
	:global(.light) .cone {
		color: #0076ab;
	}
</style>
