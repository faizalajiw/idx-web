<script lang="ts">
	import { fmtCompact, fmtDateStr, fmtNum } from '#lib/format.ts';
	import type { ChartResearch, IndicatorBar, ResearchStock } from '#lib/types.ts';
	import { amount, percent, position, valuation } from './research.svelte.ts';
	import { readInsight } from './insight.ts';

	let {
		stock,
		bar,
		result,
		failed,
		horizon
	}: {
		stock: ResearchStock;
		bar: IndicatorBar;
		result: ChartResearch | null;
		failed: boolean;
		horizon: number;
	} = $props();
	let learn = $state(false);
	const insight = $derived(readInsight(stock, bar, result));
	const range = $derived(insight.range);
	const plan = $derived(result?.scenario);
	const cone = $derived(result?.projection);
	const distance = (price: number) => percent(100 * (price / stock.close - 1));
</script>

{#snippet row(title: string, value: string)}
	<div class="pair"><span>{title}</span><b class="ml-num">{value}</b></div>
{/snippet}

<section aria-label="Chart Insight">
	<div class="head">
		<span>{stock.code} · {fmtDateStr(bar.date)}</span>
		<div class="ml-tabs" role="group" aria-label="Mode penjelasan">
			<button aria-pressed={!learn} onclick={() => (learn = false)}>Ringkas</button>
			<button aria-pressed={learn} onclick={() => (learn = true)}>Belajar</button>
		</div>
	</div>
	<h3>{insight.trend}</h3>
	<p>
		Tutup <b>{fmtNum(stock.close)}</b> · MA20 {amount(bar.ma_short)} · MA50 {amount(bar.ma_long)}
		{#if bar.rsi != null}
			· RSI {amount(bar.rsi)}{/if}
	</p>
	{#each insight.observations as text (text)}
		<p>{text}</p>
	{/each}
	{#if !bar.open}
		<p class="note">
			Open tidak tersedia. Analisis memakai harga penutupan tanpa menilai bentuk candle.
		</p>
	{/if}
	{#if learn}
		<p class="note">
			MA20 dan MA50 merata-ratakan penutupan 20 dan 50 sesi. Tren naik memerlukan harga di atas MA20
			dan MA20 di atas MA50. Urutan terbalik menunjukkan tren turun.
		</p>
		{#if bar.ma_short && bar.ma_long}
			{#if stock.close <= bar.ma_short}
				<p>
					Untuk melihat tanda awal pemulihan, cek apakah harga kembali ditutup di atas MA20 dengan
					volume di atas rata-rata.
				</p>
			{:else if bar.ma_short <= bar.ma_long}
				<p>
					Pemulihan menguat jika MA20 melewati MA50 dan harga bertahan di atas MA20. Jika penutupan
					kembali di bawah MA20, sinyal ini melemah.
				</p>
			{:else}
				<p>
					Selama penutupan bertahan di atas MA20 dan MA20 tetap di atas MA50, kedua syarat tren naik
					masih terpenuhi.
				</p>
			{/if}
		{/if}
	{/if}

	<details open={learn}>
		<summary
			>Konfirmasi {#if insight.known}<b>{insight.passed} dari {insight.known} terpenuhi</b
				>{/if}</summary
		>
		{#each insight.checks as check (check.label)}
			<div class="pair">
				<span>{check.label}</span><b class:mint={check.pass === true}
					>{check.pass == null ? '—' : check.pass ? 'Ya' : 'Tidak'}</b
				>
			</div>
		{/each}
		<p class="note">
			Syarat tanpa data (—) tidak dihitung. Jumlah ini tidak mengukur peluang kenaikan.
		</p>
	</details>

	<div class="block">
		<h4>Skenario penutupan berikutnya</h4>
		{#if range}
			{@render row('Resistance', amount(range.high) + ' (' + distance(range.high) + ')')}
			{@render row('Support', amount(range.low) + ' (' + distance(range.low) + ')')}
			<p>
				Penutupan di atas {amount(range.high)} menembus resistance. Di bawah {amount(range.low)},
				support ditembus. Selebihnya, harga masih dalam rentang 20 sesi.
			</p>
			{#if learn}
				<p class="note">
					Bandingkan penutupan berikutnya dengan batas hari ini. Kalau harga sempat melewati
					resistance lalu ditutup kembali di dalam rentang, penembusan belum terkonfirmasi.
				</p>
			{/if}
		{:else}
			<p class="note">Rentang 20 sesi belum tersedia.</p>
		{/if}
	</div>

	<details open={learn}>
		<summary>Momentum dan volume</summary>
		{@render row('RSI 14', amount(bar.rsi))}
		{@render row('Volume vs. rata-rata 20 sesi', amount(stock.volume_ratio, '×'))}
		{@render row('Nilai vs. rata-rata 20 sesi', amount(stock.value_ratio, '×'))}
		{#if result}
			{#each insight.events as event, index (index)}
				{@render row(
					event.label,
					amount(event.level) + (event.end == null ? '' : ' – ' + amount(event.end))
				)}
			{:else}
				<p class="note">ML Detector tidak menemukan pola pada sesi ini.</p>
			{/each}
		{/if}
		{#if learn}
			<p class="note">
				RSI mengukur momentum. Batas atas 70 dan bawah 30 menandai kondisi ekstrem. Volume 2×
				berarti jumlah saham yang berpindah tangan dua kali rata-rata 20 sesi sebelumnya.
			</p>
		{/if}
	</details>

	<details open={learn}>
		<summary>Valuasi dan Fibonacci</summary>
		{@render row(
			stock.ratio_type + ' vs. median',
			amount(stock.ratio, '×') + ' / ' + amount(stock.industry_median, '×')
		)}
		{#if stock.valuation}<p>
				{valuation[stock.valuation]} industri{stock.discount != null && stock.discount !== 0
					? ' (' + amount(Math.abs(stock.discount), '%') + ')'
					: ''}.
			</p>{/if}
		{@render row('ROE', amount(stock.roe_pct, '%'))}
		{#if stock.report_date}<p class="note">Laporan {fmtDateStr(stock.report_date)}</p>{/if}
		{#if stock.position && stock.fib_low != null && stock.fib_high != null}
			{@render row(
				position[stock.position],
				amount(stock.fib_low) + ' – ' + amount(stock.fib_high)
			)}
		{:else}
			<p class="note">Zona Fibonacci belum tersedia.</p>
		{/if}
		{#if learn}
			<p class="note">
				Median membandingkan {stock.ratio_type} dengan emiten seindustri. Zona Fibonacci menandai bagian
				kenaikan sebelumnya yang sudah terkoreksi. Keduanya belum memastikan harga akan memantul.
			</p>
		{/if}
	</details>

	{#if result}
		<details open={learn}>
			<summary>Arus asing <b>{stock.flow ?? ''}</b></summary>
			{#each insight.net as flow (flow.sessions)}
				{@render row(
					'Net ' + flow.sessions + ' sesi',
					flow.value == null ? '—' : 'Rp ' + fmtCompact(flow.value).replace('.', ',')
				)}
			{/each}
			{#if learn}
				<p class="note">
					Nilai positif berarti asing membeli bersih. Total hanya tampil jika datanya lengkap. Smart
					Money bisa memberi label dari minimal 5 sesi dengan data dalam 10 sesi terakhir.
				</p>
			{/if}
		</details>
		<div class="block">
			<h4>Simulasi Cone · +{horizon} sesi</h4>
			{#if cone}
				<div class="bands">
					{#each ['P10', 'P50', 'P90'] as label, i (label)}
						<div>{label}<b class="ml-num">{amount(cone.bands[i].at(-1))}</b></div>
					{/each}
				</div>
				{#if learn}<p class="note">
						P50 adalah median harga simulasi. Sekitar 10% hasil simulasi berada di bawah P10 dan 10%
						di atas P90. Harga aktual bisa keluar dari rentang ini.
					</p>{/if}
			{:else}
				<p class="note">Cone belum tersedia untuk penutupan dan horizon ini.</p>
			{/if}
			{#if plan}
				<h4>Auto Setup</h4>
				{@render row('Stop simulasi', amount(plan.stop) + ' (' + distance(plan.stop) + ')')}
				{@render row('Target simulasi', amount(plan.target) + ' (' + distance(plan.target) + ')')}
				{@render row('Risiko / imbal hasil', '1 : ' + amount(plan.rr))}
				{#if learn}<p class="note">
						Auto Setup menghitung jarak stop dan target dari penutupan {fmtNum(plan.entry_ref)}.
						Rasio ini membandingkan kedua jarak, terpisah dari persentil Cone.
					</p>{/if}
			{/if}
		</div>
	{:else}
		<p class="note" role="status">
			{failed || !stock.checks
				? 'Riwayat arus asing, deteksi, dan simulasi belum tersedia untuk sesi ini.'
				: 'Memuat arus asing, deteksi, dan simulasi…'}
		</p>
	{/if}
</section>

<style>
	section {
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.head,
	.pair,
	.bands {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		color: var(--muted);
	}
	.head {
		flex-wrap: wrap;
		font-size: 11px;
	}
	.head button {
		padding: 3px 7px;
	}
	h3,
	h4,
	summary,
	b {
		font-weight: 600;
	}
	h3 {
		margin-top: 12px;
		font-size: 15px;
		line-height: 1.35;
	}
	p,
	.pair {
		margin-top: 5px;
	}
	.note {
		color: var(--muted);
	}
	.pair b,
	.bands b {
		color: var(--fg);
		font-weight: 500;
		text-align: right;
	}
	.pair b.mint {
		color: var(--mint);
	}
	.block,
	details {
		border-top: 1px solid var(--border);
		margin-top: 10px;
		padding-top: 10px;
	}
	summary {
		cursor: pointer;
	}
	summary::marker,
	summary b {
		color: var(--mint);
	}
	summary b {
		margin-left: 5px;
		font-weight: 500;
	}
	.bands {
		margin: 7px 0;
		flex-wrap: wrap;
	}
	.bands b {
		display: block;
		text-align: left;
	}
	.block h4:not(:first-child) {
		margin-top: 10px;
	}
</style>
