<script module lang="ts">
	export const toolNames = [
		'ML Detector',
		'Smart Money',
		'Transaction Intelligence',
		'Predictive Market Radar',
		'ML Confluence',
		'Predictive Intelligence'
	] as const;
</script>

<script lang="ts">
	import { formationKinds } from '#lib/types.ts';
	import {
		BookOpen,
		ScanLine,
		Activity,
		ChartNoAxesCombined,
		Radar,
		ListChecks,
		ChartSpline,
		ChevronDown
	} from '@lucide/svelte';
	import { research, chartUrl, amount, percent, coneHorizons } from './research.svelte.ts';
	import { fmtCompact, fmtDateStr } from '#lib/format.ts';
	import { useSmartMoneyPatternsBoard } from '#lib/hooks.svelte.ts';
	import type { ResearchStock, ChartResearch, IndicatorBar } from '#lib/types.ts';
	import ChartInsight from './ChartInsight.svelte';
	import Forecast from './Forecast.svelte';
	import type { Layers } from './chart.ts';
	let {
		stock,
		bar,
		insightOpen = $bindable(),
		layers,
		setLayer,
		selected = $bindable(),
		horizon = $bindable(),
		result,
		failed
	}: {
		stock?: ResearchStock;
		bar: IndicatorBar;
		insightOpen: boolean;
		layers: Layers;
		setLayer: (key: keyof Layers, value: boolean) => void;
		selected: string[];
		horizon: number;
		result: ChartResearch | null;
		failed: boolean;
	} = $props();
	const lab = research();
	const modules = [
		{ label: toolNames[0], icon: ScanLine, layer: 'detector' },
		{ label: toolNames[1], icon: Activity, layer: 'flow' },
		{ label: toolNames[2], icon: ChartNoAxesCombined, layer: 'transactions' },
		{ label: toolNames[3], icon: Radar, layer: 'radar' },
		{ label: toolNames[4], icon: ListChecks, layer: 'confluence' },
		{ label: toolNames[5], icon: ChartSpline, layer: 'cone' }
	] as const;
	const guideTopics = {
		detector: 'detector',
		flow: 'arus-asing',
		transactions: 'transaksi',
		radar: 'detector',
		confluence: 'confluence',
		cone: 'cone'
	};
	let active = $state(-1),
		pattern = $state('Sweep bawah'),
		search = $state('');
	const board = useSmartMoneyPatternsBoard(() => modules[active]?.layer === 'radar');
	const groups = $derived(
		board.data?.date === lab.query.data?.price_date ? (board.data?.groups ?? []) : []
	);
	const patterns = $derived(
		[
			...new Set([
				'Sweep bawah',
				'Sweep atas',
				'Bull trap',
				'Bear trap',
				'Double bottom',
				'Double top',
				'Triple bottom',
				'Triple top',
				'Rounding bottom',
				...formationKinds,
				'Rounding top',
				'Rectangle',
				'Ascending triangle',
				'Descending triangle',
				'Symmetrical triangle',
				'Bull flag',
				'Bear flag',
				'Cup and handle',
				'Inverted cup and handle',
				'Bullish pennant',
				'Bearish pennant',
				'Head and shoulders',
				'Inverse head and shoulders',
				'Broadening formation',
				'Ascending channel',
				'Descending channel',
				'Rising wedge',
				'Falling wedge',
				'Breakout konsolidasi',
				'Lonjakan nilai',
				...lab.stocks.flatMap((s) => s.tags ?? [])
			])
		].sort()
	);
	const codes = $derived(
		new Set(groups.find((g) => g.label === pattern)?.emitters.map((e) => e.code))
	);
	const matches = $derived.by(() => {
		if (!lab.ready || ![3, 4].includes(active)) return [];
		const query = search.trim().toUpperCase();
		return lab.stocks
			.filter((s) => {
				if (!s.code.includes(query)) return false;
				if (active === 3) return codes.has(s.code) || s.tags?.includes(pattern);
				return selected.length > 0 && selected.every((k) => s.checks?.[k] === true);
			})
			.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
	});
	const compact = (v: number | null | undefined) =>
		v == null ? '—' : fmtCompact(v).replace('.', ',');
	export function reveal(tool: string) {
		if (tool === 'insight') {
			active = -1;
			insightOpen = true;
		} else {
			const index = Number(tool);
			if (modules[index] && active !== index) choose(index);
		}
	}
	function choose(i: number) {
		insightOpen = false;
		active = active === i ? -1 : i;
		if (active >= 0) setLayer(modules[active].layer, true);
		search = '';
	}
</script>

{#snippet stat(label: string, value: string)}
	<div class="row"><span>{label}</span><b>{value}</b></div>
{/snippet}
<button
	data-tool="insight"
	class="module"
	aria-expanded={insightOpen}
	onclick={() => {
		active = -1;
		insightOpen = !insightOpen;
	}}
>
	<BookOpen size={16} />Chart Insight<ChevronDown size={14} />
</button>
{#if insightOpen}
	<div class="content">
		<a class="ml-btn" href="/academy#confluence">Pelajari Chart Insight</a>
		{#if stock}
			<ChartInsight {stock} {bar} {result} {failed} {horizon} />
		{:else}
			<p>
				{lab.query.isLoading
					? 'Memuat riset…'
					: 'Insight menunggu harga dan sesi riset yang sesuai.'}
			</p>
		{/if}
	</div>
{/if}
{#each modules as module, i (module.layer)}
	{@const Icon = module.icon}
	<button data-tool={i} class="module" aria-expanded={active === i} onclick={() => choose(i)}>
		<Icon size={16} />{module.label}
		{#if layers[module.layer]}<span class="on" aria-label="Aktif di chart"></span>{/if}
		<ChevronDown size={14} />
	</button>
	{#if active === i}
		<div class="content">
			<a class="ml-btn" href={'/academy#' + guideTopics[module.layer]}>Pelajari {module.label}</a>
			<label
				><input
					type="checkbox"
					checked={layers[module.layer]}
					onchange={(e) => setLayer(module.layer, e.currentTarget.checked)}
				/>Tampilkan di chart</label
			>
			{#if i === 3 || i === 4}
				{#if i === 3}
					<select class="ml-select" aria-label="Pola radar" bind:value={pattern}>
						<optgroup label="Harga dan transaksi"
							>{#each patterns as tag (tag)}<option>{tag}</option>{/each}</optgroup
						>
						{#if groups.length}<optgroup label="Smart Money"
								>{#each groups as g (g.label)}<option>{g.label}</option>{/each}</optgroup
							>{/if}
					</select>
					<p>
						Kandidat EOD · {fmtDateStr(lab.query.data?.price_date)} · {lab.stocks.length} saham aktif
					</p>
					{#if board.error}<p>Pola arus asing gagal dimuat.</p>{/if}
				{:else}
					<p>
						Pilih syarat yang harus terpenuhi bersamaan. Tanda di kanan berlaku untuk {stock?.code ??
							'emiten ini'}.
					</p>
					{#each Object.entries(stock?.checks ?? lab.stocks.find((s) => s.checks)?.checks ?? {}) as [key] (key)}
						{@const pass = stock?.checks?.[key]}
						<label
							><input type="checkbox" bind:group={selected} value={key} />{key}<span
								class:mint={pass === true}>{pass == null ? 'N/A' : pass ? 'Ya' : 'Tidak'}</span
							></label
						>
					{/each}
				{/if}
				<input
					class="ml-input"
					type="search"
					placeholder="Cari kode"
					aria-label="Cari hasil modul"
					bind:value={search}
				/>
				{#if !lab.ready}<p>Menunggu sesi terverifikasi.</p>
				{:else if i === 4 && !selected.length}<p>Pilih minimal satu syarat.</p>
				{:else}
					<p>{matches.length} saham cocok · urut nilai transaksi</p>
					<div class="results">
						{#each matches as row (row.code)}
							<a class="row" class:mint={row.code === stock?.code} href={chartUrl(row.code)}
								>{row.code}<b>{compact(row.value)}</b></a
							>
						{/each}
					</div>
				{/if}
			{:else if !stock?.checks}<p>Riset menunggu data sesi yang sesuai.</p>
			{:else if i === 0}
				<p>30 sesi terakhir. Satu panah per candle, semua kandidat tercantum di sini.</p>
				{#if !layers.detector}<p>Aktifkan penanda untuk memuat deteksi.</p>
				{:else if failed}<p>Riwayat tidak tersedia.</p>
				{:else if !result}<p>Memindai candle…</p>
				{:else}
					<div class="results">
						{#each [...result.events].reverse() as e, index (index)}
							<div class="signal">
								<strong class={e.side > 0 ? 'text-up' : 'text-down'}>{e.label}</strong> · {fmtDateStr(
									e.date
								)}<br />{amount(e.level)}{e.end != null ? ' – ' + amount(e.end) : ''}
							</div>
						{:else}<p>Belum ada kandidat.</p>{/each}
					</div>
					<details>
						<summary>Aturan deteksi</summary>
						<p>
							Sweep menembus ekstrem 20 sesi dan ditutup kembali melewati level itu. Trap terjadi
							saat penutupan di luar rentang berbalik pada sesi berikutnya.
						</p>
						<p>
							Equal high/low memakai toleransi 0,2%. FVG memakai celah tiga candle. Penutupan di
							luar rentang mengikuti arah perubahan 20 sesi (BOS) atau berlawanan (CHoCH). Order
							block memakai candle berlawanan terakhir dalam enam sesi sebelum penembusan.
						</p>
					</details>
				{/if}
			{:else if i === 1}
				<strong class="mint">{stock.flow ?? 'Data belum cukup'}</strong>
				{@render stat('Net asing 10 sesi', compact(stock.net))}
				{@render stat('Porsi net', percent(stock.share))}
				<p>
					Akumulasi mulai +5%, distribusi mulai −5% dari nilai transaksi. Minimal lima sesi dengan
					data asing.
				</p>
			{:else if i === 2}
				{@render stat('Transaksi harian', compact(stock.value))}
				{@render stat('Nilai vs rerata', amount(stock.value_ratio, '×'))}
				{@render stat('Volume vs rerata', amount(stock.volume_ratio, '×'))}
				<p>
					{stock.tags?.includes('Lonjakan nilai') ? 'Lonjakan terdeteksi. ' : ''}Ambang lonjakan
					nilai 2× rerata 20 sesi sebelumnya. Data agregat harian tidak mengidentifikasi order
					individual atau split order.
				</p>
			{:else}
				<select class="ml-select" aria-label="Horizon proyeksi" bind:value={horizon}
					>{#each coneHorizons as n (n)}<option value={n}>{n} sesi</option>{/each}</select
				>
				<label
					><input
						type="checkbox"
						checked={layers.setup}
						onchange={(e) => setLayer('setup', e.currentTarget.checked)}
					/>Auto Setup</label
				>
				<p>
					Entry mengikuti harga penutupan. SL memakai titik terendah 20 sesi atau jarak berbasis
					volatilitas. TP1 mengikuti rasio risiko dan imbal hasil simulasi.
				</p>
				{#if !layers.cone}<p>Aktifkan proyeksi untuk melihat simulasi.</p>
				{:else if failed}<p>Proyeksi tidak tersedia.</p>
				{:else if !result}<p>Memuat simulasi…</p>
				{:else if result.projection?.horizon === horizon}<Forecast data={result.projection} />
				{:else}<p>Riwayat belum cukup.</p>{/if}
			{/if}
		</div>
	{/if}
{/each}

<style>
	.on {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--mint);
		flex: none;
	}
	.module,
	.row,
	label {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		text-align: left;
	}
	.module {
		padding: 12px 13px;
		border-bottom: 1px solid var(--border);
		font-weight: 560;
	}
	.module :global(svg:first-child),
	summary {
		color: var(--mint);
	}
	.module :global(svg:last-child),
	label span,
	.row b {
		margin-left: auto;
	}
	.module[aria-expanded='true'],
	.module:hover,
	.results a:hover {
		background: var(--wash);
	}
	.module[aria-expanded='true'] :global(svg:last-child) {
		transform: rotate(180deg);
	}
	.content {
		background: var(--bg);
		padding: 12px;
		border-bottom: 1px solid var(--border);
	}
	.content p {
		color: var(--muted);
		line-height: 1.55;
		margin: 8px 0;
	}
	.content select,
	.content input[type='search'] {
		width: 100%;
		margin: 4px 0;
	}
	label,
	.row,
	.signal,
	summary {
		padding: 6px 0;
	}
	label input {
		accent-color: var(--mint);
	}
	.row b {
		font: 500 12px var(--font-geist-mono);
	}
	.results {
		max-height: 230px;
		overflow: auto;
	}
	.results > * {
		border-bottom: 1px solid var(--border);
		padding: 8px 3px;
	}
</style>
