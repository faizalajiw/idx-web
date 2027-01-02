<script lang="ts">
	import { formationKinds, type FalseBreakoutReason } from '#lib/types.ts';
	import {
		prioritizePatterns,
		activeLabels,
		type PatternChoice,
		patternsFor,
		patternSlug,
		flagKinds,
		pennantKinds,
		channelKinds,
		wedgeKinds,
		roundingKinds,
		tripleKinds,
		cupKinds,
		shoulderKinds,
		triangleKinds
	} from './patternOptions.ts';
	import { page } from '$app/state';
	import { untrack, onMount, tick } from 'svelte';
	import type { LogicalRange } from 'lightweight-charts';
	import {
		ChartCandlestick,
		ChartLine,
		ChartSpline,
		GitCompareArrows,
		SlidersHorizontal,
		Zap,
		PanelLeft,
		ZoomIn,
		ZoomOut,
		Maximize,
		Minimize,
		RotateCcw,
		History,
		Minus,
		Eraser,
		Expand
	} from '@lucide/svelte';
	import { useTechnical, useChartResearch } from '#lib/hooks.svelte.ts';
	import { fmtCompact, fmtNum, fmtDateStr, trendClass } from '#lib/format.ts';
	import type { IndicatorBar } from '#lib/types.ts';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import Bookmark from './Bookmark.svelte';
	import StockNote from './StockNote.svelte';
	import { toolNames } from './ResearchTools.svelte';
	import Analysis from './Analysis.svelte';
	import {
		research,
		chartUrl,
		amount,
		percent,
		read,
		save,
		position,
		coneHorizons
	} from './research.svelte.ts';
	import { plot, type Options, type Overlay, type Layers } from './chart.ts';
	import ChartLegend from './ChartLegend.svelte';
	import { readInsight } from './insight.ts';
	import Replay from './Replay.svelte';
	import StockComparison from './StockComparison.svelte';
	let {
		code,
		compact = false,
		insightOpen = $bindable(false)
	}: { code: string; compact?: boolean; insightOpen?: boolean } = $props();
	const lab = research(),
		tech = useTechnical(() => code);
	let panel = $state(false),
		more = $state(false),
		full = $state(false),
		drawing = $state(false),
		dark = $state(true),
		marks = $state<number[]>([]);
	let hovered = $state<IndicatorBar>(),
		node = $state<HTMLDivElement>(),
		canvas = $state<ReturnType<typeof plot>>();
	let replay = $state.raw<IndicatorBar[]>();
	let comparisonOpen = $state(false);
	type ChartMode = 'smart' | 'clean' | 'full' | 'custom';
	const chartModes = {
		smart: 'Smart Auto',
		clean: 'Clean',
		full: 'Full Analysis',
		custom: 'Custom'
	};
	const savedMode = read<ChartMode>('chartMode', read('studies', null) ? 'custom' : 'smart');
	let mode = $state<ChartMode>(untrack(() => (compact ? 'custom' : savedMode)));
	let manualOptions = $state<Options>({
		...{ fib: true, sr: false, ma: true, rsi: true, volume: true, line: false, sessions: 120 },
		...read<Partial<Options>>('chart', {})
	});
	const bars = $derived(
		tech.data?.code === code
			? tech.data.bars.filter(
					(b) =>
						b.close != null &&
						Number.isFinite(b.close) &&
						b.close > 0 &&
						(!lab.fresh.data?.panel_latest || b.date <= lab.fresh.data.panel_latest)
				)
			: []
	);
	const latest = $derived(bars.at(-1)),
		active = $derived(hovered ?? latest);
	const entry = $derived(lab.byCode.get(code));
	const aligned = $derived(
		latest?.date === lab.query.data?.price_date && latest?.close === entry?.close
	);
	const historical = $derived(
		aligned &&
			!lab.query.error &&
			!lab.fresh.error &&
			lab.fresh.data?.status === 'basi' &&
			lab.fresh.data.withhold &&
			lab.fresh.data.panel_latest === latest?.date
	);
	const stock = $derived(aligned && (lab.ready || historical) ? entry : undefined);
	let manualLayers = $state<Layers>({
		detector: false,
		flow: false,
		transactions: false,
		radar: false,
		confluence: false,
		cone: untrack(() => !compact),
		setup: untrack(() => !compact),
		...untrack(() => (compact ? {} : read<Partial<Layers>>('studies', {})))
	});
	let selected = $state(
		read('chartChecks', [
			'Valuasi murah',
			'Zona Fibonacci',
			'Sweep bawah',
			'Akumulasi',
			'Volume > rata-rata'
		])
	);
	const defaultHorizon = coneHorizons[0];
	const savedHorizon = read('horizon', defaultHorizon);
	let horizon = $state(coneHorizons.includes(savedHorizon) ? savedHorizon : defaultHorizon);
	const chartKinds = [
		'Rectangle',
		...triangleKinds,
		'Broadening formation',
		...channelKinds,
		...wedgeKinds,
		...flagKinds,
		...pennantKinds,
		...roundingKinds,
		...formationKinds,
		...tripleKinds,
		...cupKinds,
		...shoulderKinds,
		'Double bottom',
		'Double top'
	] as const;
	let analysis: ReturnType<typeof Analysis> | undefined = $state();
	async function openTool(tool: string) {
		more = false;
		panel = true;
		await tick();
		analysis?.navigate(tool);
	}
	let patternKind = $state<PatternChoice>(read('autoPattern', true) ? 'auto' : '');
	function choosePattern(choice: PatternChoice) {
		if (mode === 'clean' && choice) customize();
		patternKind = choice;
		if (choice === 'auto' || choice === '') save('autoPattern', choice === 'auto');
	}
	$effect(() => {
		patternKind = read('autoPattern', true) ? 'auto' : '';
		const requested = page.url.searchParams.get('double');
		const shape = chartKinds.find((k) => patternSlug(k) === page.url.searchParams.get('pattern'));
		if (!compact && shape) {
			patternKind = shape;
			panel = true;
			return;
		}
		if (!compact && (requested === 'bottom' || requested === 'top')) {
			patternKind = requested === 'bottom' ? 'Double bottom' : 'Double top';
			panel = true;
		}
	});
	const ranking = $derived(
		mode !== 'clean' && patternKind === 'auto'
			? prioritizePatterns(stock, bars, manualOptions.sessions)
			: undefined
	);
	const chartPattern = $derived(
		mode === 'clean'
			? undefined
			: patternKind === 'auto'
				? ranking?.[0]?.pattern
				: patternsFor(stock, patternKind)[0]
	);
	const breakoutCheck = $derived(chartPattern && stock?.breakout_confirmation?.[chartPattern.kind]);
	const falseBreakout = $derived(chartPattern && stock?.false_breakout?.[chartPattern.kind]);
	const falseReasons: Record<FalseBreakoutReason, string> = {
		close_inside: 'Penutupan kembali ke dalam batas pola',
		weak_volume: 'Volume breakout di bawah rata-rata 20 sesi',
		weak_momentum: 'Momentum 5 sesi tidak searah breakout',
		weak_sector: 'Kekuatan sektor 5 sesi tidak searah breakout',
		near_level: 'Penutupan masih dalam 1% dari batas pola',
		wick_rejection: 'Ekor candle sempat menembus kembali batas pola'
	};
	const options = $derived<Options>(
		mode === 'custom'
			? manualOptions
			: {
					...manualOptions,
					volume: true,
					ma: mode !== 'clean',
					rsi: mode !== 'clean',
					fib:
						mode === 'full' || (mode === 'smart' && !chartPattern && stock?.position === 'inside'),
					sr:
						mode === 'full' ||
						(mode === 'smart' &&
							!chartPattern &&
							stock?.support != null &&
							stock?.resistance != null)
				}
	);
	function setMode(next: ChartMode) {
		mode = next;
		save('chartMode', next);
	}
	function customize() {
		if (mode === 'custom') return;
		manualOptions = { ...options };
		manualLayers = { ...layers };
		setMode('custom');
	}
	function toggleOverlay(key: Overlay) {
		customize();
		manualOptions[key] = !manualOptions[key];
	}
	function setLayer(key: keyof Layers, value: boolean) {
		if (layers[key] === value) return;
		customize();
		manualLayers[key] = value;
	}
	const needsHistory = $derived(
		mode === 'smart' ||
			mode === 'full' ||
			(mode === 'custom' &&
				((!!patternKind && patternKind !== 'auto') ||
					manualLayers.detector ||
					manualLayers.cone ||
					manualLayers.setup ||
					manualLayers.transactions ||
					manualLayers.flow))
	);
	const tools = useChartResearch(
		() => (stock?.checks && (needsHistory || (panel && insightOpen)) ? code : null),
		() => horizon
	);
	const result = $derived.by(() => {
		const data = tools.data;
		if (tools.error || !stock || data?.code !== code || data.date !== latest?.date) return null;
		return {
			...data,
			projection:
				lab.ready && data.projection?.horizon === horizon && data.projection.base === stock.close
					? data.projection
					: null,
			scenario: lab.ready && data.scenario?.entry_ref === stock.close ? data.scenario : null
		};
	});
	const smartTrend = $derived(
		mode === 'smart' && stock && latest ? readInsight(stock, latest, result).trend : undefined
	);
	const failed = $derived(!!tools.error || tools.data === null || (!!tools.data && !result));
	const layers = $derived<Layers>(
		mode === 'custom'
			? manualLayers
			: {
					detector: mode === 'full' || (mode === 'smart' && !!result?.events.length),
					flow:
						mode === 'full' || (mode === 'smart' && !!result?.activity.some((a) => a.net != null)),
					transactions:
						mode === 'full' ||
						(mode === 'smart' && !!result?.activity.some((a) => a.value_ratio != null)),
					radar: mode === 'full' || (mode === 'smart' && !!(chartPattern || stock?.tags?.length)),
					confluence: mode !== 'clean',
					cone: mode === 'full' || (mode === 'smart' && !!result?.projection),
					setup: mode === 'full' || (mode === 'smart' && !!result?.scenario)
				}
	);
	const projection = $derived(layers.cone ? (result?.projection ?? undefined) : undefined);
	const scenario = $derived(layers.setup ? (result?.scenario ?? undefined) : undefined);
	$effect(() => {
		if (!compact) {
			if (mode === 'custom') save('studies', manualLayers);
			save('chartChecks', selected);
			save('horizon', horizon);
		}
	});
	onMount(() => {
		panel =
			(!!patternKind && patternKind !== 'auto') ||
			insightOpen ||
			(!compact && mode === 'custom' && window.innerWidth >= 1050);
		const update = () => (dark = !document.documentElement.classList.contains('light'));
		const watcher = new MutationObserver(update);
		watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		update();
		return () => watcher.disconnect();
	});
	$effect(() => {
		if (!compact && page.url.searchParams.get('fib') === '1') {
			customize();
			manualOptions.fib = true;
			panel = true;
		}
	});
	$effect(() => {
		if (!compact) save('chart', manualOptions);
	});
	$effect(() => {
		const symbol = code;
		marks = [];
		drawing = false;
		hovered = undefined;
		if (!compact)
			lab.recent = [symbol, ...untrack(() => lab.recent).filter((x) => x !== symbol)].slice(0, 6);
	});
	let view:
		{ symbol: string; sessions: number; future: number; range: LogicalRange | null } | undefined;
	$effect(() => {
		void dark;
		if (!node || !bars.length) return;
		const symbol = code,
			sessions = options.sessions,
			visibleProjection = mode === 'smart' && (chartPattern || scenario) ? undefined : projection,
			future = visibleProjection?.horizon ?? 0;
		const graph = plot(
			node,
			bars,
			stock,
			{ ...options },
			[...marks],
			{
				chartPattern,
				falseBreakout: !drawing && !historical ? falseBreakout : undefined,
				events: layers.detector
					? mode === 'smart'
						? (result?.events.slice(-8) ?? [])
						: (result?.events ?? [])
					: [],
				activity: result?.activity ?? [],
				flow: layers.flow,
				transactions: layers.transactions,
				projection: visibleProjection,
				scenario: mode === 'smart' && chartPattern ? undefined : scenario
			},
			(b) => (hovered = b),
			(p) => {
				if (drawing) {
					marks = [...marks, p];
					drawing = false;
				}
			}
		);
		if (
			view?.symbol === symbol &&
			view.sessions === sessions &&
			view.future === future &&
			view.range
		) {
			graph.scale.setVisibleLogicalRange(view.range);
		}
		canvas = graph;
		return () => {
			view = { symbol, sessions, future, range: graph.scale.getVisibleLogicalRange() };
			graph.remove();
			hovered = undefined;
		};
	});
	function closePanel() {
		panel = false;
		insightOpen = false;
	}
	function keys(e: KeyboardEvent) {
		if (document.querySelector('dialog[open],[role="dialog"]')) return;
		if (e.key === 'Escape') {
			if (more) more = false;
			else if (drawing) drawing = false;
			else if (full) full = false;
			else closePanel();
		}
		if (e.key === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey && e.target === document.body)
			full = !full;
	}
</script>

<svelte:window onkeydown={keys} />
<div class="ml-panel workspace" class:full class:compact={compact && !full}>
	<div class="instrument">
		<div class="ml-line stock">
			<TickerLogo {code} size={34} />
			<div>
				{#if compact}<h2>{code}</h2>{:else}<h1>{code}</h1>{/if}<span class="company"
					>{entry?.name ?? code}</span
				>
			</div>
			<Bookmark {code} />
			<a
				class="ml-btn"
				href={'/paper?' +
					new URLSearchParams({
						code,
						...(latest?.close ? { price: String(latest.close) } : {})
					})}>Simulasi</a
			>
			{#if !compact}
				<StockNote {code} />
				<a class="ml-btn" href={'/fundamental/' + encodeURIComponent(code)}>Fundamental</a>
			{/if}
		</div>
		{#if latest}
			<div class="price ml-line">
				<strong>{fmtNum(latest.close)}</strong>
				{#if aligned && entry?.change != null}<span class={trendClass(entry.percent)}
						>{entry.change > 0 ? '+' : ''}{fmtNum(entry.change)} / {percent(entry.percent)}</span
					>{/if}
			</div>
			<span class="stamp">EOD · {fmtDateStr(latest.date)}</span>
		{/if}
		{#if compact}<a class="ml-btn" href={chartUrl(code)}><Expand size={14} />Buka chart</a>{/if}
	</div>
	{#if tech.error}<div role="alert" class="ml-empty">
			Grafik {code} tidak tersedia.
			<button class="mint" onclick={() => void tech.mutate()}>Coba lagi</button>
		</div>
	{:else if !tech.data}<p class="ml-empty">Memuat chart {code}…</p>
	{:else if !latest || !active}<p class="ml-empty">Riwayat OHLC belum tersedia.</p>
	{:else}
		{#if !lab.ready || !aligned}<div class="ml-alert">
				{historical
					? `Riwayat ${fmtDateStr(latest.date)}. Data terlambat. Cone dan Auto Setup menunggu sesi terbaru.`
					: lab.fresh.data?.withhold
						? lab.fresh.data.reason
						: lab.query.isLoading
							? 'Memuat data riset…'
							: 'Harga dan sesi riset belum cocok. Indikator riset disembunyikan.'}
			</div>{/if}
		<div class="toolbar ml-line">
			{#if !compact}<select
					class="ml-select"
					aria-label="Mode tampilan chart"
					value={mode}
					onchange={(event) => setMode(event.currentTarget.value as ChartMode)}
				>
					{#each Object.entries(chartModes) as [key, label]}<option value={key}>{label}</option
						>{/each}
				</select>{/if}
			<select
				class="ml-select pattern-pick"
				aria-label="Pilih pola langsung"
				title={patternKind === 'auto'
					? (chartPattern?.kind ?? 'Pola otomatis')
					: patternKind || 'Pola chart'}
				value={patternKind}
				onchange={(event) => {
					const value = event.currentTarget.value;
					const next = chartKinds.find((k) => k === value);
					choosePattern(value === 'auto' ? 'auto' : (next ?? ''));
					if (next && window.innerWidth >= 900) void openTool('patterns');
				}}
			>
				<option value="auto">Pola otomatis</option><option value="">Pola nonaktif</option>
				{#each chartKinds as name}<option>{name}</option>{/each}
			</select>
			<select
				class="ml-select shortcut"
				aria-label="Pintasan alat chart"
				onchange={(event) => {
					const input = event.currentTarget;
					void openTool(input.value);
					input.value = '';
				}}
			>
				<option value="" disabled selected>Pintasan</option>
				<optgroup label="Analisis">
					<option value="patterns">Pola chart dan radar</option>
					<option value="insight">Chart Insight</option>
					<option value="indicators">Indikator</option>
					<option value="valuation">Valuasi dan teknikal</option>
				</optgroup>
				<optgroup label="Market Labs">
					{#each toolNames as name, index}<option value={String(index)}>{name}</option>{/each}
				</optgroup>
			</select>
			<button
				class="ml-btn"
				aria-pressed={panel}
				onclick={() => {
					more = false;
					if (panel) closePanel();
					else panel = true;
				}}><PanelLeft size={15} />Alat</button
			>
			<button
				class="ml-btn chart-type"
				aria-label="Ganti tipe chart"
				onclick={() => (manualOptions.line = !manualOptions.line)}
				>{#if options.line}<ChartLine size={16} /><span>Garis</span>{:else}<ChartCandlestick
						size={16}
					/><span>Candle</span>{/if}</button
			>
			<select class="ml-select" aria-label="Rentang grafik" bind:value={manualOptions.sessions}>
				{#each [20, 60, 120, 250, 500] as sessions (sessions)}<option value={sessions}
						>{sessions} sesi</option
					>{/each}
			</select>
			{#if !compact}
				<button
					class="ml-btn replay"
					aria-label="Replay Chart"
					aria-haspopup="dialog"
					disabled={bars.length < 2}
					title={bars.length < 2 ? 'Replay membutuhkan dua sesi penutupan' : 'Replay Chart'}
					onclick={() => {
						more = false;
						replay = bars;
					}}><History size={16} /><span>Replay</span></button
				>
			{/if}
			<button
				class="ml-btn more"
				aria-label="Opsi chart"
				aria-expanded={more}
				onclick={() => (more = !more)}
			>
				<SlidersHorizontal size={16} />
			</button>
			<div class="extras" class:open={more}>
				{#if !compact}
					<button
						class="ml-btn"
						aria-label="Bandingkan saham"
						aria-haspopup="dialog"
						onclick={() => (comparisonOpen = true)}><GitCompareArrows size={15} />Bandingkan</button
					>
				{/if}
				<button
					class="ml-btn"
					disabled={historical}
					aria-pressed={layers.cone && !historical}
					title="Simulasi harga P10–P90"
					onclick={() => setLayer('cone', !layers.cone)}><ChartSpline size={15} />Cone</button
				>
				{#if layers.cone && !historical}
					<select class="ml-select" aria-label="Sesi simulasi" bind:value={horizon}>
						{#each coneHorizons as n (n)}<option value={n}>+{n}</option>{/each}
					</select>
				{/if}
				<button
					class="ml-btn setup"
					disabled={historical}
					aria-pressed={layers.setup && !historical}
					title="Simulasi Entry, TP1 dan SL"
					onclick={() => setLayer('setup', !layers.setup)}><Zap size={14} />Auto Setup</button
				>
				<button class="ml-btn" aria-pressed={options.fib} onclick={() => toggleOverlay('fib')}
					>Fib</button
				>
				<button class="ml-btn" aria-pressed={options.rsi} onclick={() => toggleOverlay('rsi')}
					>RSI</button
				>
				<button
					class="ml-icon ml-auto"
					aria-label="Garis horizontal"
					title="Garis horizontal"
					class:mint={drawing}
					onclick={() => {
						more = false;
						drawing = !drawing;
					}}><Minus size={17} /></button
				>
				<button
					class="ml-icon"
					disabled={!marks.length}
					aria-label="Hapus garis"
					title="Hapus garis"
					onclick={() => (marks = [])}><Eraser size={16} /></button
				>
				<button
					class="ml-icon"
					aria-label="Perkecil"
					title="Perkecil"
					onclick={() => canvas?.zoom(0.8)}><ZoomOut size={16} /></button
				>
				<button
					class="ml-icon"
					aria-label="Perbesar"
					title="Perbesar"
					onclick={() => canvas?.zoom(1.25)}><ZoomIn size={16} /></button
				>
				<button
					class="ml-icon"
					aria-label="Reset chart"
					title="Reset chart"
					onclick={() => canvas?.reset()}><RotateCcw size={16} /></button
				>
			</div>
			<button
				class="ml-icon"
				aria-label="Layar penuh"
				title="Layar penuh (F)"
				aria-pressed={full}
				onclick={() => {
					more = false;
					full = !full;
				}}
				>{#if full}<Minimize size={16} />{:else}<Maximize size={16} />{/if}</button
			>
		</div>
		<div class="plot">
			{#if panel}<aside class:insight={insightOpen}>
					<Analysis
						bind:this={analysis}
						bind:patternKind={() => patternKind, choosePattern}
						{ranking}
						{stock}
						bar={latest}
						bind:insightOpen
						{options}
						{layers}
						{toggleOverlay}
						{setLayer}
						bind:selected
						bind:horizon
						{result}
						{failed}
						close={closePanel}
					/>
				</aside>{/if}
			<div class="graph">
				<div class="stats">
					<div class="values ml-num">
						<span>{fmtDateStr(active.date)} · 1D</span><span>O <b>{fmtNum(active.open)}</b></span
						><span>H <b>{fmtNum(active.high)}</b></span><span>L <b>{fmtNum(active.low)}</b></span
						><span>C <b>{fmtNum(active.close)}</b></span>
						{#if active.open == null}
							<span>Open tidak tersedia</span>
						{/if}
						{#if options.volume}<span>Vol <b>{fmtCompact(active.volume).replace('.', ',')}</b></span
							>{/if}
						{#if options.ma}<span style="color:#dfa64c">MA20 {amount(active.ma_short)}</span><span
								style="color:#669afb">MA50 {amount(active.ma_long)}</span
							>{/if}
						{#if options.rsi}<span style="color:var(--chart-rsi)">RSI {amount(active.rsi)}</span
							>{/if}
					</div>
					{#if stock?.checks}
						<ChartLegend
							smart={mode === 'smart'}
							trend={smartTrend}
							pattern={chartPattern?.kind}
							{stock}
							{layers}
							{selected}
							{result}
							{scenario}
							{projection}
							{failed}
							{needsHistory}
							date={active.date}
						/>
					{/if}
				</div>
				{#if breakoutCheck && !drawing && !historical && !compact}
					<details class="breakout-check">
						<summary>
							{breakoutCheck.side === 'up' ? 'Tembus atas' : 'Tembus bawah'} ·
							{breakoutCheck.available < 3
								? 'Data pendukung belum lengkap'
								: breakoutCheck.passed === 3
									? 'Dukungan kuat'
									: breakoutCheck.passed > 0
										? 'Dukungan sebagian'
										: 'Dukungan lemah'}
							{#if breakoutCheck.available}
								· {breakoutCheck.passed}/{breakoutCheck.available} cek terpenuhi
							{/if}
						</summary>
						<p>
							Sesi breakout {fmtDateStr(breakoutCheck.date)}. Volume minimal 1,5× rata-rata 20 sesi
							sebelumnya. Momentum saham dan selisih return sektor terhadap pasar diukur selama 5
							sesi dan harus searah breakout. Rata-rata sektor dan pasar mengecualikan saham ini.
						</p>
						<ul>
							<li>
								Volume {breakoutCheck.volume_ratio == null
									? 'belum tersedia'
									: fmtNum(breakoutCheck.volume_ratio, 2) + '×'}
							</li>
							<li>
								Momentum {breakoutCheck.momentum_pct == null
									? 'belum tersedia'
									: fmtNum(breakoutCheck.momentum_pct, 2) + '%'}
							</li>
							<li>
								Sektor vs pasar {breakoutCheck.sector_edge_pp == null
									? 'belum tersedia'
									: fmtNum(breakoutCheck.sector_edge_pp, 2) + ' poin persentase'}
							</li>
						</ul>
					</details>
				{/if}
				{#if falseBreakout && !drawing && !historical && !compact}
					<details class="false-breakout" data-status={falseBreakout.status}>
						<summary>
							{#if falseBreakout.status === 'failed'}
								Breakout gagal · Kembali ke dalam (H+{falseBreakout.sessions_after})
							{:else if falseBreakout.status === 'late_failed'}
								Breakout gagal lanjutan · Kembali ke dalam (H+{falseBreakout.sessions_after})
							{:else}
								Risiko false breakout · {falseBreakout.reasons.length} sinyal lemah
							{/if}
						</summary>
						<p>
							Sesi {fmtDateStr(falseBreakout.date)} · Level {fmtNum(falseBreakout.level, 2)} · Penutupan
							{fmtNum(falseBreakout.close_price, 2)} ({fmtNum(falseBreakout.distance_pct, 2)}% dari
							batas){#if falseBreakout.reclaimed}. Penutupan terbaru kembali di luar batas.{/if}
						</p>
						<ul>
							{#each falseBreakout.reasons as reason (reason)}
								<li>{falseReasons[reason]}</li>
							{/each}
						</ul>
					</details>
				{/if}
				<div class="canvas" bind:this={node}></div>
				<div class="note">
					{#if patternKind === 'auto' && !drawing && chartPattern && chartPattern.state in activeLabels}
						<span class="mint" title={ranking?.[0]?.reason}
							>Prioritas otomatis · {activeLabels[
								chartPattern.state as keyof typeof activeLabels
							]}</span
						>
					{/if}
					{#if chartPattern && 'trigger' in chartPattern && !drawing}<span
							>{chartPattern.kind} · Konfirmasi {fmtNum(chartPattern.trigger)} · Batas {fmtNum(
								chartPattern.boundary
							)}</span
						>{#if chartPattern.direction}<span
								>{chartPattern.direction === 'up' ? 'Tembus atas' : 'Tembus bawah'}</span
							>{/if}
					{:else if chartPattern && 'rim' in chartPattern && !drawing}<span
							>{chartPattern.kind} · Bibir cup {fmtNum(chartPattern.rim)}</span
						>{:else if chartPattern && 'neckline' in chartPattern && !drawing}<span
							>{chartPattern.kind} · Neckline {fmtNum(chartPattern.neckline, 2)}</span
						>{:else if chartPattern && 'low' in chartPattern && !drawing}<span
							>{chartPattern.kind} · Support {fmtNum(chartPattern.low)} · Resistance {fmtNum(
								chartPattern.high
							)}</span
						>{:else if chartPattern && 'boundary' in chartPattern && !drawing}<span
							>{chartPattern.kind} · Konfirmasi {fmtNum(chartPattern.points[1][1])} · Batas {fmtNum(
								chartPattern.boundary
							)}</span
						>{:else if drawing}<span class="mint">Klik harga pada grafik untuk membuat garis.</span>
					{:else if options.fib && stock}<span class:mint={stock.position === 'inside'}
							>{stock.position
								? position[stock.position] +
									' · ' +
									amount(stock.fib_low) +
									' – ' +
									amount(stock.fib_high)
								: 'Swing naik belum terkonfirmasi'}</span
						>{/if}
					<a href="https://www.tradingview.com/" target="_blank" rel="noreferrer"
						>TradingView Lightweight Charts™ © 2026 TradingView, Inc.</a
					>
				</div>
			</div>
		</div>
	{/if}
</div>
{#if replay}
	<Replay {code} history={replay} {options} close={() => (replay = undefined)} />
{/if}
{#if comparisonOpen}
	<StockComparison {code} {bars} close={() => (comparisonOpen = false)} />
{/if}

<style>
	.workspace {
		overflow: hidden;
		container-type: inline-size;
	}
	.workspace:not(.compact) {
		container-type: size;
		display: flex;
		flex-direction: column;
		height: 100%;
	}
	.instrument,
	.toolbar,
	.values,
	.note {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		padding: 10px 13px;
	}
	.instrument,
	.toolbar {
		border-bottom: 1px solid var(--border);
	}
	.company,
	.stamp,
	.values,
	.note {
		color: var(--muted);
		font-size: 12px;
	}
	.company {
		display: block;
		max-width: 230px;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.stock {
		min-width: 0;
	}
	.stock > div {
		min-width: 0;
	}
	h1,
	h2 {
		color: var(--mint);
		font-weight: 680;
		font-size: 17px;
	}
	.price {
		font-family: var(--font-geist-mono);
		font-size: 12px;
	}
	strong {
		font-size: 21px;
		letter-spacing: -0.6px;
	}
	.stamp {
		margin-left: auto;
	}
	.pattern-pick {
		max-width: 145px;
		color: var(--mint);
	}
	.shortcut {
		width: 104px;
	}
	.toolbar {
		flex-wrap: wrap;
		gap: 6px;
		padding: 7px 12px;
	}
	.more {
		display: none;
	}
	.extras {
		display: contents;
	}
	.stats {
		max-height: 32%;
		overflow: auto;
		scrollbar-width: thin;
	}
	.plot {
		display: flex;
		flex: 1;
		min-height: 0;
		position: relative;
	}
	aside {
		flex: none;
		width: 280px;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		resize: horizontal;
		max-width: 40%;
		min-width: 235px;
		background: var(--bg-card);
		border-right: 1px solid var(--border);
	}
	@container (width > 860px) {
		aside.insight {
			width: 340px;
		}
	}
	.breakout-check {
		padding: 0 12px 6px;
		font-size: 0.75rem;
	}
	.breakout-check summary {
		cursor: pointer;
	}
	.breakout-check p,
	.breakout-check ul {
		margin: 6px 0;
		color: var(--muted);
	}
	.breakout-check ul {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
	}
	.false-breakout {
		padding: 0 12px 6px;
		font-size: 0.75rem;
	}
	.false-breakout summary {
		cursor: pointer;
		color: var(--down);
		font-weight: 500;
	}
	.false-breakout p,
	.false-breakout ul {
		margin: 6px 0;
		color: var(--muted);
	}
	.false-breakout ul {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
	}
	@media (max-width: 640px) {
		.breakout-check summary,
		.false-breakout summary {
			min-height: 44px;
			display: flex;
			align-items: center;
		}
	}
	.graph {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.canvas {
		flex: 1;
		min-height: 0;
		position: relative;
	}
	.values {
		font-size: 11px;
		gap: 4px 12px;
	}
	.values b {
		font-weight: 500;
		color: var(--fg);
	}
	.note {
		font-size: 11px;
		padding: 5px 10px;
	}
	.note a {
		margin-left: auto;
		font-size: 10px;
	}
	.full {
		position: fixed;
		inset: 0;
		z-index: 45;
		border-radius: 0;
	}
	:global(body:has(.workspace.full)) {
		overflow: hidden;
	}
	.compact .plot {
		height: 455px;
	}
	@container (max-width:860px) {
		aside {
			position: absolute;
			inset: 0 auto 0 0;
			z-index: 5;
			width: min(90%, 305px);
			max-width: none;
			resize: none;
		}
		.instrument {
			gap: 8px;
		}
		.toolbar {
			gap: 4px;
			flex-wrap: wrap;
		}
	}
	@container (max-width:570px) {
		.stock {
			width: 100%;
			flex-wrap: wrap;
		}
		.stock > :global(.ml-btn) {
			flex-shrink: 0;
		}
		.company {
			max-width: 190px;
		}
		.price strong {
			font-size: 18px;
		}
		.price {
			font-size: 11px;
		}
		.stamp {
			font-size: 10px;
		}
		.values {
			gap: 3px 8px;
			padding: 7px;
		}
		.compact .plot {
			height: 540px;
		}
		.note a {
			font-size: 9px;
		}
	}
	@container (max-width:570px) or (max-height:420px) {
		.toolbar {
			position: relative;
			justify-content: space-between;
			padding: 4px 6px;
			gap: 3px;
		}
		.toolbar :is(.ml-btn, .ml-select, .ml-icon) {
			justify-content: center;
			min-height: 44px;
			min-width: 44px;
			padding: 4px;
			font-size: 12px;
		}
		.more {
			display: flex;
			margin-left: auto;
		}
		.more[aria-expanded='true'] {
			color: var(--mint);
			background: var(--wash);
		}
		.extras {
			display: none;
		}
		.extras.open {
			position: absolute;
			inset: 100% 0 auto;
			z-index: 6;
			display: flex;
			flex-wrap: wrap;
			gap: 4px;
			padding: 6px;
			background: var(--bg-card);
			border-bottom: 1px solid var(--border);
		}
		.note {
			gap: 2px 8px;
		}
	}
	@container (max-width:570px) {
		.replay span {
			display: none;
		}
	}
	@container (max-width:410px) {
		.chart-type span {
			display: none;
		}
	}
	@container (max-height:420px) {
		.instrument,
		.values {
			padding-block: 4px;
		}
	}
</style>
