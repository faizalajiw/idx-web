<script lang="ts">
	import { ChartNoAxesCombined, ArrowLeftRight, History } from '@lucide/svelte';
	import { page } from '$app/state';
	import { useForeignFlow } from '#lib/hooks.svelte.ts';
	import type { QueryResult } from '#lib/query.svelte.ts';
	import type { MarketLeaders, MarketOverview } from '#lib/types.ts';
	import { fmtCompact, fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { research, chartUrl, percent } from './research.svelte.ts';
	let {
		market,
		leaders,
		open
	}: {
		market: QueryResult<MarketOverview>;
		leaders: QueryResult<MarketLeaders>;
		open: boolean;
	} = $props();
	const lab = research();
	const foreign = useForeignFlow(20, () => open);
	let metric = $state('Nilai');
	let buy = $state(true);
	type Quote = {
		code: string;
		percent?: number | null;
		close?: number | null;
		value?: number | null;
		net?: number | null;
	};
	const movers = $derived(
		metric === 'Nilai'
			? leaders.data?.rows
			: metric === 'Naik'
				? market.data?.top_gainers
				: market.data?.top_losers
	);
</script>

{#snippet rows(items: Quote[] | undefined, mode: string, failed: unknown)}
	{#each items ?? [] as row (row.code)}
		<a class="quote" class:chosen={page.params.code === row.code} href={chartUrl(row.code)}>
			<TickerLogo code={row.code} size={23} /><b>{row.code}</b>
			<span
				class="ml-num {mode === 'value' ? '' : trendClass(mode === 'net' ? row.net : row.percent)}"
			>
				{mode === 'net'
					? fmtCompact(row.net).replace('.', ',')
					: mode === 'value'
						? 'Rp ' + fmtCompact(row.value).replace('.', ',')
						: mode === 'close'
							? fmtNum(row.close)
							: percent(row.percent)}
			</span></a
		>
	{:else}<p class="minor">
			{failed ? 'Data tidak tersedia' : !items ? 'Memuat…' : 'Belum ada saham'}
		</p>{/each}
{/snippet}
<section>
	<h2><ChartNoAxesCombined size={17} />Aktivitas pasar</h2>
	<div class="ml-tabs">
		{#each ['Nilai', 'Naik', 'Turun'] as item (item)}<button
				aria-pressed={metric === item}
				onclick={() => (metric = item)}>{item}</button
			>{/each}
	</div>
	<p class="minor">
		{metric === 'Nilai' ? 'Nilai transaksi' : 'Perubahan harian'} · {fmtDateStr(
			metric === 'Nilai' ? leaders.data?.date : lab.fresh.data?.panel_latest
		)}
	</p>
	{@render rows(
		movers?.slice(0, 8),
		metric === 'Nilai' ? 'value' : 'move',
		metric === 'Nilai' ? leaders.error : market.error
	)}
</section>
<section>
	<h2><ArrowLeftRight size={17} />Arus asing</h2>
	<div class="ml-tabs">
		<button aria-pressed={buy} onclick={() => (buy = true)}>Beli bersih</button><button
			aria-pressed={!buy}
			onclick={() => (buy = false)}>Jual bersih</button
		>
	</div>
	<p class="minor">Net asing · {fmtDateStr(foreign.data?.date)}</p>
	{@render rows(
		(buy ? foreign.data?.top_net_in : foreign.data?.top_net_out)?.slice(0, 6),
		'net',
		foreign.error
	)}
</section>
{#if lab.recent.length}<section>
		<h2><History size={16} />Terakhir dilihat</h2>
		{@render rows(
			lab.recent.map((code) => lab.byCode.get(code) ?? { code }),
			'close',
			false
		)}
	</section>{/if}

<style>
	section {
		padding: 13px 12px;
		background: var(--bg-card);
		border: 1px solid var(--border);
		border-radius: 9px;
	}
	section + section {
		margin-top: 10px;
	}
	h2,
	.quote {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	h2 {
		font-size: 14px;
		font-weight: 620;
		margin: 0 2px 10px;
	}
	h2 :global(svg) {
		color: var(--mint);
	}
	.minor {
		margin: 9px 2px;
		color: var(--muted);
		font-size: 12px;
	}
	.quote {
		padding: 9px 5px;
		border-bottom: 1px solid var(--border);
		font-size: 13px;
	}
	.quote:last-child {
		border: 0;
	}
	.quote b {
		font-weight: 600;
	}
	.quote span {
		margin-left: auto;
		font-size: 12px;
	}
	.quote:hover,
	.chosen {
		background: var(--wash);
	}
	.chosen b {
		color: var(--mint);
	}
</style>
