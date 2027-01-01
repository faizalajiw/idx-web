<script lang="ts">
	import {
		createChart,
		LineSeries,
		LineType,
		type IChartApi,
		type ISeriesApi
	} from 'lightweight-charts';
	import type { PaperPosition } from '#lib/api.ts';
	import { fmtCompact, fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import { paperPerformance } from '#lib/paper-performance.ts';

	let { positions }: { positions: PaperPosition[] } = $props();
	let mode = $state<'pnl' | 'drawdown'>('pnl');
	let selectedDay = $state<string>();
	let node = $state<HTMLDivElement>();
	let chart = $state.raw<IChartApi>();
	let series = $state.raw<ISeriesApi<'Line'>>();
	const result = $derived(paperPerformance(positions));
	const selectedIndex = $derived(result.points.findIndex((point) => point.day === selectedDay));
	const index = $derived(selectedIndex === -1 ? result.points.length - 1 : selectedIndex);
	const selected = $derived(result.points[index]);
	const money = (cents: number) => `Rp ${fmtNum(cents / 100, 2)}`;
	const values = $derived.by(() => {
		const first = result.points[0];
		if (!first) return [];
		const baseline = new Date(Date.parse(first.day) - 86_400_000).toISOString().slice(0, 10);
		return [
			{ time: baseline, value: 0 },
			...result.points.map((point) => ({
				time: point.day,
				value: (mode === 'pnl' ? point.pnl : -point.drawdown) / 100
			}))
		];
	});

	$effect(() => {
		if (!node) return;
		const style = getComputedStyle(node);
		const color = (key: string) => style.getPropertyValue(key).trim();
		const instance = createChart(node, {
			autoSize: true,
			handleScroll: false,
			handleScale: false,
			layout: { background: { color: 'transparent' }, textColor: color('--muted'), fontSize: 11 },
			grid: { horzLines: { color: color('--chart-grid') }, vertLines: { visible: false } },
			rightPriceScale: { borderVisible: false },
			timeScale: { borderVisible: false, minBarSpacing: 0.1, lockVisibleTimeRangeOnResize: true },
			localization: { locale: 'id-ID', dateFormat: 'dd MMM yyyy' }
		});
		chart = instance;
		series = instance.addSeries(LineSeries, {
			lineType: LineType.WithSteps,
			priceFormat: { type: 'custom', minMove: 0.01, formatter: fmtCompact },
			priceLineVisible: false,
			lastValueVisible: false
		});
		instance.subscribeClick(({ time }) => {
			if (typeof time === 'string') selectedDay = time;
		});
		return () => instance.remove();
	});

	$effect(() => {
		if (!chart || !series || !node) return;
		const style = getComputedStyle(node);
		series.applyOptions({
			color: style.getPropertyValue(mode === 'pnl' ? '--mint' : '--down').trim()
		});
		series.setData(values);
		chart.timeScale().fitContent();
	});

	$effect(() => {
		if (chart && series && selected && values.length) {
			chart.setCrosshairPosition(values[index + 1].value, selected.day, series);
		}
	});
</script>

<section class="ml-panel performance" aria-labelledby="paper-performance-title">
	<h2 id="paper-performance-title">Kurva Kinerja Paper Trading</h2>
	{#if selected}
		<dl class="metrics">
			<div>
				<dt>P/L bersih kumulatif</dt>
				<dd class={trendClass(result.total)}>{money(result.total)}</dd>
			</div>
			<div>
				<dt>Puncak P/L kumulatif</dt>
				<dd>{money(result.peak)}</dd>
			</div>
			<div>
				<dt>Drawdown maksimum</dt>
				<dd>{money(result.maxDrawdown)}</dd>
			</div>
		</dl>
		<div class="modes" role="group" aria-label="Jenis kurva">
			<button
				type="button"
				class="ml-btn"
				aria-pressed={mode === 'pnl'}
				onclick={() => (mode = 'pnl')}>P/L kumulatif</button
			>
			<button
				type="button"
				class="ml-btn"
				aria-pressed={mode === 'drawdown'}
				onclick={() => (mode = 'drawdown')}>Drawdown</button
			>
		</div>
		<div class="curve" bind:this={node} aria-hidden="true"></div>
		<p class="point" aria-live="polite">
			<strong>{fmtDateStr(selected.day)}</strong> · {mode === 'pnl'
				? money(selected.pnl)
				: money(selected.drawdown)}
		</p>
		{#if result.points.length > 1}
			<label
				>Tanggal penutupan
				<input
					type="range"
					min="0"
					max={result.points.length - 1}
					step="1"
					value={index}
					aria-valuetext={fmtDateStr(selected.day) ?? undefined}
					oninput={(event) => (selectedDay = result.points[event.currentTarget.valueAsNumber].day)}
				/>
			</label>
		{/if}
		<p class="text-muted">
			Dari {result.count} posisi tertutup, dikelompokkan per tanggal WIB. Drawdown mengukur penurunan
			P/L dari puncak sebelumnya.
		</p>
	{:else}
		<p class="text-muted">
			Kurva tersedia setelah ada posisi tertutup dengan tanggal dan P/L bersih.
		</p>
	{/if}
	{#if result.excluded}
		<p class="text-warn">
			Data tanggal atau P/L belum valid pada {result.excluded} posisi tertutup.
		</p>
	{/if}
</section>

<style>
	.performance {
		padding: 14px;
		margin-bottom: 12px;
	}
	h2 {
		font-size: 1rem;
		font-weight: 650;
		margin: 0 0 10px;
	}
	.metrics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
		gap: 10px;
		margin: 0 0 10px;
	}
	dt,
	label {
		font-size: 0.84rem;
		color: var(--muted);
	}
	dd {
		margin: 4px 0 0;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.modes {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.modes button {
		min-height: 44px;
	}
	.modes button[aria-pressed='true'] {
		color: var(--mint);
		border-color: var(--mint);
	}
	.curve {
		height: clamp(160px, 28vh, 240px);
		width: 100%;
		min-width: 0;
		margin-top: 8px;
	}
	.point,
	p {
		margin: 8px 0 0;
	}
	label {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	input {
		width: min(100%, 280px);
		min-height: 44px;
		accent-color: var(--mint);
	}
</style>
