<script lang="ts">
	import { tick } from 'svelte';
	import { ChartNoAxesCombined, Layers, Scale, X } from '@lucide/svelte';
	import type { ResearchStock, IndicatorBar } from '#lib/types.ts';
	import type { Options, Overlay, Layers as ChartLayers } from './chart.ts';
	import { amount, position, valuation, research } from './research.svelte.ts';
	import { fmtDateStr, fmtNum, fmtCompact } from '#lib/format.ts';
	import FibSettings from './FibSettings.svelte';
	import DoublePatterns from './DoublePatterns.svelte';
	import type { PatternChoice, PatternPriority } from './patternOptions.ts';
	import ResearchTools from './ResearchTools.svelte';
	import type { ChartResearch } from '#lib/types.ts';
	let {
		stock: s,
		patternKind = $bindable(),
		ranking,
		bar,
		insightOpen = $bindable(),
		options,
		layers,
		toggleOverlay,
		setLayer,
		selected = $bindable(),
		horizon = $bindable(),
		result,
		failed,
		close
	}: {
		stock?: ResearchStock;
		patternKind: PatternChoice;
		ranking?: PatternPriority[];
		bar: IndicatorBar;
		insightOpen: boolean;
		options: Options;
		close: () => void;
		layers: ChartLayers;
		toggleOverlay: (key: Overlay) => void;
		setLayer: (key: keyof ChartLayers, value: boolean) => void;
		selected: string[];
		horizon: number;
		result: ChartResearch | null;
		failed: boolean;
	} = $props();
	const lab = research();
	let root: HTMLDivElement;
	let tools: ReturnType<typeof ResearchTools>;
	export async function navigate(tool: string) {
		const patterns = root.querySelector<HTMLDetailsElement>('details[data-tool="patterns"]');
		if (patterns) patterns.open = tool === 'patterns';
		if (tool === 'insight' || /^\d+$/.test(tool)) tools.reveal(tool);
		await tick();
		const target = root.querySelector<HTMLElement>('[data-tool="' + tool + '"]');
		if (target && root.parentElement) {
			const container = root.parentElement;
			const header = root.querySelector('header');
			container.scrollTop +=
				target.getBoundingClientRect().top -
				container.getBoundingClientRect().top -
				(header?.offsetHeight ?? 0);
			target.querySelector<HTMLElement>('select,button')?.focus({ preventScroll: true });
		}
	}
	const toggles: Record<Overlay, string> = {
		fib: 'Fibonacci otomatis',
		ma: 'MA 20 / 50',
		sr: 'Support / resistance',
		volume: 'Volume',
		rsi: 'RSI 14'
	};
	const keys = Object.keys(toggles) as Overlay[];
</script>

{#snippet item(label: string, value: string | null, good = false)}
	<div class="stat"><span>{label}</span><b class:mint={good}>{value ?? '—'}</b></div>
{/snippet}
<div class="analysis" bind:this={root}>
	<header class="ml-line">
		<ChartNoAxesCombined size={17} class="mint" />Market Labs Tools<button
			class="ml-icon ml-auto"
			aria-label="Tutup alat"
			onclick={close}><X size={15} /></button
		>
	</header>
	<DoublePatterns stock={s} {result} {failed} {ranking} bind:selection={patternKind} />
	<ResearchTools
		bind:this={tools}
		stock={s}
		{bar}
		bind:insightOpen
		{layers}
		{setLayer}
		bind:selected
		bind:horizon
		{result}
		{failed}
	/>
	<section data-tool="indicators">
		<h3 class="ml-line"><Layers size={15} />Indikator</h3>
		{#each keys as key (key)}
			<button
				class="switch"
				role="switch"
				aria-checked={options[key]}
				onclick={() => toggleOverlay(key)}>{toggles[key]}<i></i></button
			>
		{/each}
		{#if options.fib}<details>
				<summary>Atur Fibonacci</summary>
				<div class="ml-fields"><FibSettings /></div>
			</details>{/if}
	</section>
	{#if s}
		<section data-tool="valuation">
			<h3 class="ml-line"><Scale size={15} />Valuasi industri</h3>
			<p>
				{s.industry || 'Industri belum tersedia'} · {fmtDateStr(s.report_date) ??
					'Tanggal tidak tersedia'}
			</p>
			{@render item('PER', amount(s.per, '×'))}
			{@render item('PBV', amount(s.pbv, '×'))}
			{@render item('Median ' + s.ratio_type, amount(s.industry_median, '×'))}
			{@render item('Diskon', amount(s.discount, '%'), s.valuation === 'cheap')}
			{@render item('ROE', amount(s.roe_pct, '%'))}
		</section>
		<section>
			<h3>Teknikal harian</h3>
			{#if s.swing_low_date}
				{@render item('Low · ' + fmtDateStr(s.swing_low_date), fmtNum(s.levels['100'], 2))}
				{@render item('High · ' + fmtDateStr(s.swing_high_date), fmtNum(s.levels['0'], 2))}
				{@render item('Zona', amount(s.fib_low) + ' – ' + amount(s.fib_high))}
				{@render item('Retracement', amount(s.retracement, '%'))}
				{@render item('Jarak ke batas', amount(s.distance, '%'))}
			{:else}<p>Belum ada swing naik terkonfirmasi dalam {lab.lookback} sesi.</p>{/if}
			{@render item('MA 20 / 50', amount(bar.ma_short) + ' / ' + amount(bar.ma_long))}
			{#if bar.trend}{@render item(
					'Tren MA',
					bar.trend === 'up' ? 'Naik' : bar.trend === 'down' ? 'Turun' : 'Datar'
				)}{/if}
			{@render item('RSI 14', amount(bar.rsi))}
			{@render item('Volume', fmtCompact(bar.volume).replace('.', ','))}
			{@render item('Rentang 20 sesi', fmtNum(s.support) + ' – ' + fmtNum(s.resistance))}
		</section>
		<section>
			<h3>Hasil penyaringan</h3>
			{@render item(
				s.ratio_type,
				s.valuation ? valuation[s.valuation] : 'Data terbatas',
				s.valuation === 'cheap'
			)}
			{@render item(
				'Fibonacci',
				s.position ? position[s.position] : 'Belum ada zona',
				s.position === 'inside'
			)}
			{@render item(
				'Gabungan',
				!s.valuation || !s.position
					? 'Data terbatas'
					: s.valuation === 'cheap' && s.position === 'inside'
						? 'Cocok'
						: 'Tidak cocok',
				s.valuation === 'cheap' && s.position === 'inside'
			)}
		</section>
	{:else}<section>
			<p>{lab.query.isLoading ? 'Memuat riset…' : 'Riset belum tersedia untuk sesi ini.'}</p>
		</section>{/if}
</div>

<style>
	.analysis {
		font-size: 12px;
	}
	header,
	section {
		padding: 10px 13px;
		border-bottom: 1px solid var(--border);
	}
	header {
		position: sticky;
		top: 0;
		z-index: 2;
		background: var(--bg-card);
		font-weight: 650;
		font-size: 14px;
	}
	h3 {
		font-weight: 600;
		font-size: 13px;
		margin-bottom: 6px;
	}
	h3 :global(svg) {
		color: var(--mint);
	}
	p,
	summary,
	.stat {
		color: var(--muted);
	}
	p {
		margin-bottom: 7px;
	}
	.switch,
	.stat {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		gap: 5px;
		padding: 3px 0;
	}
	.switch {
		min-height: 29px;
	}
	.switch:hover,
	summary {
		color: var(--mint);
	}
	i {
		width: 27px;
		background: var(--border-strong);
		padding: 3px;
		border-radius: 10px;
	}
	i:before {
		content: '';
		display: block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--muted);
	}
	[aria-checked='true'] i {
		background: var(--mint);
	}
	[aria-checked='true'] i:before {
		margin-left: auto;
		background: var(--bg);
	}
	.stat b {
		font: 500 11.5px var(--font-geist-mono);
		text-align: right;
	}
	b:not(.mint) {
		color: var(--fg);
	}
	summary {
		padding: 6px 0;
	}
	.ml-fields {
		grid-template-columns: 1fr;
		margin-bottom: 4px;
	}
	@media (max-width: 800px) {
		.switch {
			min-height: 41px;
		}
	}
</style>
