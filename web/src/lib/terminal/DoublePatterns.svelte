<script lang="ts">
	import PatternLabPanel from './PatternLabPanel.svelte';
	import PatternBacktest from './PatternBacktest.svelte';
	import PatternRanking from './PatternRanking.svelte';
	import { formationKinds } from '#lib/types.ts';
	import {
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
	import type { ChartPattern, ChartResearch, ResearchStock } from '#lib/types.ts';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import { research, chartUrl } from './research.svelte.ts';
	import { ChartNoAxesCombined, ChevronDown } from '@lucide/svelte';
	let {
		stock,
		result,
		failed,
		selection = $bindable(),
		ranking
	}: {
		stock?: ResearchStock;
		result: ChartResearch | null;
		failed: boolean;
		selection: import('./patternOptions.ts').PatternChoice;
		ranking?: import('./patternOptions.ts').PatternPriority[];
	} = $props();
	const kind = $derived(selection === 'auto' ? '' : selection);
	const lab = research();
	const labels = {
		forming: 'Sedang terbentuk',
		detected: 'Kandidat',
		confirmed: 'Terkonfirmasi',
		retest: 'Uji ulang',
		failed: 'Kembali ke dalam',
		invalid: 'Batal',
		expired: 'Kedaluwarsa'
	};
	let period = $state('all'),
		statusFilter = $state(''),
		query = $state(''),
		market = $state(''),
		minimum = $state(0),
		cost = $state(0.4);
	let direction = $state('');
	let sortRadar = $state('recent');
	$effect(() => {
		if (kind) {
			statusFilter = '';
			direction = '';
		}
	});
	const rangePattern = $derived(
		kind === 'Broadening formation' ||
			kind === 'Rectangle' ||
			kind.endsWith('triangle') ||
			kind.endsWith('wedge') ||
			kind.endsWith('channel')
	);
	function latest(s?: ResearchStock): ChartPattern | undefined {
		return patternsFor(s, kind)[0];
	}
	function matchesDirection(d: ChartPattern) {
		return !('low' in d) || !direction || d.direction === direction;
	}
	const current = $derived(latest(stock));
	const rows = $derived(
		!kind || !lab.ready
			? []
			: lab.stocks
					.flatMap((s) => {
						const d = latest(s);
						return d &&
							matchesDirection(d) &&
							(!statusFilter || d.state === statusFilter) &&
							s.code.includes(query.trim().toUpperCase())
							? [{ code: s.code, d, score: s.confluence_scores?.[kind] }]
							: [];
					})
					.sort(
						(a, b) =>
							(sortRadar === 'score' ? (b.score ?? -1) - (a.score ?? -1) : 0) ||
							b.d.changed.localeCompare(a.d.changed)
					)
	);
	const history = $derived<ChartPattern[]>(
		patternsFor(result, kind).filter((d) => d.kind === kind && d.detected)
	);
	const confirmed = $derived(
		history.filter(
			(d) =>
				d.confirmed &&
				matchesDirection(d) &&
				(period === 'all' || d.detected! >= '2027-01-02') &&
				(!market || d.market === market) &&
				(!minimum || (d.median_value ?? 0) >= minimum)
		)
	);
	const observed = $derived(confirmed.filter((d) => d.followed3));
	const valid = $derived(Number.isFinite(cost) && cost >= 0 && cost <= 10);
	function summary(h: number) {
		const values = confirmed.flatMap((d) =>
			d.returns?.[h] ? [100 * (d.returns[h] - 1) - cost] : []
		);
		return {
			n: values.length,
			mean: values.reduce((a, b) => a + b, 0) / values.length,
			positive: values.filter((v) => v > 0).length
		};
	}
</script>

<details data-tool="patterns" open={!!kind}>
	<summary><ChartNoAxesCombined size={16} />Pola chart<ChevronDown size={14} /></summary>
	<div class="body">
		<label
			>Pola di chart<select
				class="ml-select"
				bind:value={selection}
				onchange={() => {
					statusFilter = '';
					direction = '';
				}}
				><option value="auto">Otomatis</option><option value="">Nonaktif</option><option
					>Rectangle</option
				>{#each [...triangleKinds, 'Broadening formation', ...channelKinds, ...wedgeKinds, ...flagKinds, ...pennantKinds, ...roundingKinds, ...formationKinds, ...tripleKinds, ...cupKinds, ...shoulderKinds] as name}<option
						>{name}</option
					>{/each}<option>Double bottom</option><option>Double top</option></select
			></label
		>
		{#if selection === 'auto' && ranking}
			{#if ranking.length}
				<p><b>Prioritas pola otomatis</b></p>
				<ol class="auto-ranking">
					{#each ranking as candidate, i}
						<li>
							<b>{candidate.pattern.kind}</b>{i === 0 ? ' · Tampil di chart' : ''}
							<small
								>{candidate.reason} · {candidate.age === 0
									? 'Sesi terakhir'
									: candidate.age + ' sesi lalu'}
								{#if candidate.confluence != null}
									· Confluence {candidate.confluence}/100{/if}
								{#if candidate.volume != null}
									· Volume {fmtNum(candidate.volume, 2)}×{/if}</small
							>
						</li>
					{/each}
				</ol>
			{:else}<p>Belum ada pola aktif pada rentang ini.</p>{/if}
		{/if}
		<PatternLabPanel
			{result}
			{kind}
			choose={(value) => {
				selection = value;
				statusFilter = '';
				direction = '';
			}}
		/>
		<PatternBacktest {kind} />
		<PatternRanking
			day={lab.ready ? lab.query.data?.price_date : null}
			choose={(value) => {
				selection = value;
				statusFilter = '';
				direction = '';
			}}
		/>
		{#if kind}
			{#if formationKinds.some((name) => name === kind)}
				<p>
					{#if kind.startsWith('Diamond')}Rentang harga melebar lalu menyempit setelah tren awal.
					{:else if kind.includes('Adam')}Adam menandai titik balik tajam. Eve menandai titik balik
						yang lebih lebar.
					{:else if kind === 'VCP'}Tiga koreksi makin kecil dengan dasar yang naik. Volume akhir
						lebih rendah dari awal pola.
					{:else if kind === 'Darvas Box'}Puncak baru 20 sesi membatasi kotak. Dasar kotak bertahan
						selama tiga sesi berikutnya.
					{:else if kind.endsWith('Quasimodo')}Harga menembus titik balik sebelumnya lalu kembali ke
						area bahu kiri.
					{:else}Rasio antarayunan menentukan kandidat {kind}. Konfirmasi memakai rentang dua sesi
						sejak titik terakhir.
					{/if}
				</p>
				<p>Konfirmasi memakai harga penutupan sejak deteksi hingga 10 sesi berikutnya.</p>
			{:else if kind.endsWith('pennant')}
				<p>
					Tiang {kind === 'Bullish pennant' ? 'naik' : 'turun'} minimal 8% dalam 5 sesi. Selama 5 sesi
					berikutnya, resistance turun, support naik dan volume rata-rata berkurang.
				</p>
				<p>
					Konfirmasi saat harga ditutup {kind === 'Bullish pennant'
						? 'di atas resistance'
						: 'di bawah support'} dengan volume di atas rata-rata konsolidasi sebelum garis bertemu, maksimal
					5 sesi sejak deteksi.
				</p>
			{:else if kind.endsWith('flag')}
				<p>
					Tiang {kind === 'Bull flag' ? 'naik' : 'turun'} minimal 8% dalam 5 sesi. Volume rata-rata turun
					selama 5 sesi konsolidasi. Dalam 5 sesi berikutnya, harga harus ditutup {kind ===
					'Bull flag'
						? 'di atas'
						: 'di bawah'} kanal dengan volume di atas rata-rata konsolidasi.
				</p>
			{:else if kind.startsWith('Rounding ')}
				<p>
					Lengkungan harga penutupan selama 20–60 sesi dengan kedalaman minimal 8%. Konfirmasi saat
					harga ditutup {kind === 'Rounding bottom' ? 'di atas' : 'di bawah'} level awal dalam 10 sesi
					setelah deteksi.
				</p>
			{:else if kind.startsWith('Triple ')}
				<p>
					Tiga {kind === 'Triple bottom' ? 'lembah' : 'puncak'} berselisih maksimal 1,5%. Konfirmasi saat
					harga ditutup {kind === 'Triple bottom'
						? 'di atas kedua puncak'
						: 'di bawah kedua lembah'} perantara sejak deteksi hingga 10 sesi berikutnya.
				</p>
			{:else if kind.endsWith('handle')}
				<p>
					Cup terbentuk selama 15–60 sesi. Handle mulai dipantau setelah 3 sesi. Konfirmasi perlu
					penutupan {kind === 'Cup and handle' ? 'di atas' : 'di bawah'} bibir cup dalam 10 sesi berikutnya
					dengan volume di atas rata-rata handle.
				</p>
			{:else if kind.endsWith('shoulders')}
				<p>
					Konfirmasi saat harga ditutup {kind === 'Head and shoulders' ? 'di bawah' : 'di atas'} neckline
					sejak deteksi hingga 10 bar berikutnya.
				</p>
			{:else if kind === 'Broadening formation'}
				<p>
					Megaphone terbentuk saat puncak makin tinggi dan lembah makin rendah. Jarak kedua garis
					melebar minimal 15%. Konfirmasi saat harga ditutup di luar salah satu garis dalam 10 sesi
					setelah deteksi.
				</p>
			{:else if kind.endsWith('channel')}
				<p>
					Support dan resistance sejajar {kind === 'Ascending channel' ? 'menanjak' : 'menurun'}.
					Konfirmasi saat harga ditutup di luar kanal dalam 10 sesi setelah deteksi.
				</p>
			{:else if kind.endsWith('wedge')}
				<p>
					{kind === 'Rising wedge'
						? 'Support naik lebih cepat daripada resistance.'
						: 'Resistance turun lebih cepat daripada support.'} Konfirmasi saat harga ditutup di luar
					pola sebelum kedua garis bertemu, maksimal 10 sesi sejak deteksi.
				</p>
			{:else if kind.endsWith('triangle')}
				<p>
					{kind === 'Ascending triangle'
						? 'Resistance mendatar, support naik.'
						: kind === 'Descending triangle'
							? 'Support mendatar, resistance turun.'
							: 'Resistance turun dan support naik.'} Konfirmasi perlu penutupan di luar garis sebelum
					keduanya bertemu, maksimal 10 bar sejak deteksi.
				</p>
			{:else if kind === 'Rectangle'}
				<p>
					Rentang 20 bar dengan minimal dua sentuhan di tiap sisi. Penutupan di luar batas dalam 10
					bar berikutnya mengonfirmasi arah.
				</p>
			{/if}
			{#if current}
				<strong>{labels[current.state]} · {fmtDateStr(current.changed)}</strong>
				{#if 'trigger' in current}
					{#if 'expected' in current}
						<p>
							Harga perlu ditutup {current.expected === 'up' ? 'di atas' : 'di bawah'} level konfirmasi.
						</p>
						{#if current.ratios}<p>
								{kind.endsWith('Shark')
									? 'XA/0X · AB/XA · BC/AB · XC/0X'
									: 'AB/XA · BC/AB · CD/BC · AD/XA'}<br /><b
									>{current.ratios.map((x) => fmtNum(x, 3)).join(' · ')}</b
								>
							</p>
						{:else if current.drops}<p>
								Koreksi <b>{current.drops.map((x) => fmtNum(x * 100, 2) + '%').join(' → ')}</b>
							</p>{/if}
					{:else if 'span' in current}
						<p>
							Durasi <b>{current.span} sesi</b> · Kedalaman <b>{fmtNum(current.depth_pct, 2)}%</b>
						</p>
					{:else}
						<p>
							{current.kind === 'Triple bottom' ? 'Lembah' : 'Puncak'}
							<b
								>{fmtNum(current.points[0][1])} · {fmtNum(current.points[2][1])} · {fmtNum(
									current.points[4][1]
								)}</b
							>
						</p>
					{/if}
					<p>
						Konfirmasi <b>{fmtNum(current.trigger)}</b> · Batas batal
						<b>{fmtNum(current.boundary)}</b>
					</p>
					{#if current.breakout_volume != null}<p>
							Volume saat tembus <b>{fmtNum(current.breakout_volume, 2)}×</b> rata-rata 20 sesi sebelumnya.
						</p>{/if}
				{:else if 'rim' in current}
					<p>
						Bibir cup <b>{fmtNum(current.rim)}</b> · Kedalaman
						<b>{fmtNum(current.depth_pct, 2)}%</b>
					</p>
					<p>Handle sejak {fmtDateStr(current.points[4][0])}</p>
					{#if current.breakout_volume != null}<p>
							Volume saat tembus <b>{fmtNum(current.breakout_volume, 2)}×</b> rata-rata handle.
						</p>{/if}
				{:else if 'neckline' in current}
					<p>
						Bahu kiri <b>{fmtNum(current.points[0][1])}</b> · Kepala
						<b>{fmtNum(current.points[2][1])}</b>
						· Bahu kanan <b>{fmtNum(current.points[4][1])}</b>
					</p>
					<p>Neckline pada {fmtDateStr(current.end)} <b>{fmtNum(current.neckline, 2)}</b></p>
				{:else if 'low' in current}
					{#if 'end' in current}<p>Batas pada {fmtDateStr(current.end)}</p>{/if}
					<p>
						Support <b>{fmtNum(current.low, current.kind === 'Rectangle' ? 0 : 2)}</b> · Resistance
						<b>{fmtNum(current.high, current.kind === 'Rectangle' ? 0 : 2)}</b>
					</p>
					{#if 'breakout_volume' in current && !('pole_pct' in current) && current.breakout_volume != null}
						<p>
							Volume saat tembus <b>{fmtNum(current.breakout_volume, 2)}×</b> rata-rata 20 sesi sebelumnya.
						</p>
					{/if}
					{#if 'pole_pct' in current}
						<p>
							Tiang <b>{fmtNum(current.pole_pct, 2)}%</b> · {kind.endsWith('pennant')
								? 'Konsolidasi'
								: 'Kanal'} sejak {fmtDateStr(current.start)}
						</p>
						{#if current.breakout_volume != null}<p>
								Volume saat tembus <b>{fmtNum(current.breakout_volume, 2)}×</b> rata-rata konsolidasi.
							</p>{/if}
					{:else}<p>
							{current.points.length} sentuhan bergantian sejak {fmtDateStr(
								current.start
							)}.{current.direction
								? current.direction === 'up'
									? ' Tembus atas.'
									: ' Tembus bawah.'
								: ''}
						</p>{/if}
				{:else}<p>
						{kind === 'Double bottom' ? 'Lembah' : 'Puncak'}
						{fmtNum(current.points[0][1])} dan {fmtNum(current.points[2][1])} pada {fmtDateStr(
							current.points[0][0]
						)} dan {fmtDateStr(current.points[2][0])}.
					</p>
					<p>
						Konfirmasi saat tutup {kind === 'Double bottom' ? 'di atas' : 'di bawah'}
						<b>{fmtNum(current.points[1][1])}</b>. Batas batal <b>{fmtNum(current.boundary)}</b>.
					</p>
				{/if}{#if current.detected}<p>
						Deteksi {fmtDateStr(current.detected)}{current.confirmed
							? ' · Tembus ' + fmtDateStr(current.confirmed)
							: ''}
					</p>{:else}<p>Menunggu satu bar lagi untuk memeriksa titik kedua.</p>{/if}
			{:else}<p>
					{stock ? 'Belum ada pola ini dalam 21 bar terakhir.' : 'Menunggu data harga yang cocok.'}
				</p>{/if}
			<h4>Saring saham</h4>
			{#if rangePattern}
				<label
					>Arah tembus<select class="ml-select" bind:value={direction}
						><option value="">Semua arah</option><option value="up">Tembus atas</option><option
							value="down">Tembus bawah</option
						></select
					></label
				>
				<p>Filter arah juga berlaku untuk riwayat.</p>
			{/if}
			{#if lab.ready}
				<label
					>Status pola<select class="ml-select" bind:value={statusFilter}
						><option value="">Semua status</option
						>{#each Object.entries(labels).filter( ([k]) => (k === 'forming' ? kind.startsWith('Double ') : k !== 'invalid' || !rangePattern) ) as [key, label]}<option
								value={key}>{label}</option
							>{/each}</select
					></label
				>
				<input
					aria-label="Cari kode pola"
					class="ml-input"
					type="search"
					placeholder="Cari kode"
					bind:value={query}
				/>
				<label
					>Urutan radar<select class="ml-select" bind:value={sortRadar}
						><option value="recent">Terbaru</option><option value="score">Skor confluence</option
						></select
					></label
				>
				<p>{rows.length} saham · pola terakhir per saham</p>
				<div class="list">
					{#each rows as row (row.code)}
						<a
							href={!kind.startsWith('Double ')
								? chartUrl(row.code) + '?pattern=' + patternSlug(kind)
								: chartUrl(row.code) + '?double=' + (kind === 'Double bottom' ? 'bottom' : 'top')}
							><b>{row.code}</b>{row.score === undefined ? '' : row.score + '/100 · '}{labels[
								row.d.state
							]}{'direction' in row.d && row.d.direction
								? row.d.direction === 'up'
									? ' ↑'
									: ' ↓'
								: ''}</a
						>
					{/each}
				</div>
			{:else}<p>Daftar saham menunggu data terverifikasi.</p>{/if}
			<h4>Riwayat {stock?.code ?? ''}</h4>
			{#if !stock || failed}<p>Riwayat belum tersedia.</p>
			{:else if !result}<p>Memuat riwayat…</p>
			{:else if !history.length}<p>Belum ada kandidat dalam data historis.</p>
			{:else}
				<p>
					{history.length} kandidat sejak {fmtDateStr(history.at(-1)?.detected)}. Setiap pola
					dihitung sekali.
				</p>
				<label
					>Periode deteksi<select class="ml-select" bind:value={period}
						><option value="all">Semua riwayat</option><option value="forward"
							>Sejak 2 Jan 2027</option
						></select
					></label
				><label
					>IHSG saat konfirmasi<select class="ml-select" bind:value={market}
						><option value="">Semua kondisi</option><option value="up"
							>Naik atau tetap · 20 sesi</option
						><option value="down">Turun · 20 sesi</option></select
					></label
				>
				<label
					>Median transaksi 20 bar<select class="ml-select" bind:value={minimum}
						><option value={0}>Semua nilai</option><option value={1e9}>Minimal Rp1 miliar</option
						><option value={5e9}>Minimal Rp5 miliar</option><option value={1e10}
							>Minimal Rp10 miliar</option
						></select
					></label
				>
				<label
					>Biaya pulang pergi (%)<input
						class="ml-input"
						type="number"
						min="0"
						max="10"
						step="0.01"
						bind:value={cost}
					/></label
				>
				<p>
					{confirmed.length} konfirmasi sesuai filter. {observed.filter((d) => d.state === 'failed')
						.length} dari {observed.length} dengan 3 bar lengkap kembali ke dalam.
				</p>
				{#if valid}
					<table>
						<thead><tr><th>Bar</th><th>Rerata</th><th>Positif</th></tr></thead><tbody>
							{#each [5, 10, 20] as h}
								{@const stat = summary(h)}
								<tr
									><td>{h}</td><td>{stat.n ? fmtNum(stat.mean, 2) + '%' : '–'}</td><td
										>{stat.n ? stat.positive + ' / ' + stat.n : '–'}</td
									></tr
								>
							{/each}
						</tbody>
					</table>
					<p>
						Simulasi beli saat buka bar berikutnya, jual saat tutup bar ke-5, 10 atau 20. Biaya
						dipotong dari return. Hanya data lengkap. {kind === 'Rounding top' ||
						kind === 'Triple top' ||
						kind === 'Double top' ||
						kind === 'Inverted cup and handle' ||
						kind === 'Bear flag' ||
						kind === 'Bearish pennant' ||
						rangePattern
							? 'Angka negatif menunjukkan penurunan harga, bukan laba short.'
							: ''}
					</p>
					<p>Eksploratif. Pola dapat bertumpang tindih. Validasi di luar sampel belum selesai.</p>
				{:else}<p>Isi biaya 0 hingga 10%.</p>{/if}
			{/if}
		{/if}
	</div>
</details>

<style>
	.auto-ranking {
		padding-inline-start: 19px;
		margin: 6px 0 12px;
	}
	.auto-ranking li {
		padding: 3px 0;
	}
	.auto-ranking small {
		display: block;
		color: var(--muted);
	}

	details {
		border-bottom: 1px solid var(--border);
	}
	summary,
	a {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 40px;
		cursor: pointer;
		font-weight: 600;
	}
	summary {
		padding: 0 13px;
	}
	summary :global(svg:first-child),
	strong,
	a b {
		color: var(--mint);
	}
	summary :global(svg:last-child) {
		margin-left: auto;
	}
	details[open] summary :global(svg:last-child) {
		transform: rotate(180deg);
	}
	.body,
	label {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	.body {
		padding: 0 13px 12px;
		grid-template-columns: minmax(0, 1fr);
	}
	select,
	input {
		width: 100%;
		min-width: 0;
		min-height: 34px;
	}
	h4 {
		border-top: 1px solid var(--border);
		padding-top: 9px;
		margin-top: 4px;
	}
	.list {
		max-height: 160px;
		overflow: auto;
	}
	a {
		justify-content: space-between;
		font-weight: 400;
		border-bottom: 1px solid var(--border);
	}
	p {
		color: var(--fg-muted);
		line-height: 1.5;
		margin: 0;
	}
	table {
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	th:first-child,
	td:first-child {
		text-align: left;
	}
	@media (max-width: 800px) {
		a,
		summary,
		input,
		select {
			min-height: 44px;
		}
	}
</style>
