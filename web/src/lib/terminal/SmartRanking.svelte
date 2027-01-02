<script lang="ts">
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtNum, fmtCompact, fmtDateStr } from '#lib/format.ts';
	import { chartUrl } from './research.svelte.ts';
	import { patternSlug } from './patternOptions.ts';
	const categories = {
		momentum: ['Momentum Leader', 'Kenaikan harga selama 20 bar terakhir, dari yang tertinggi.'],
		flow: [
			'Smart Money Accumulation',
			'Akumulasi dengan beli bersih asing terbesar selama 10 bar. Arus asing dipakai sebagai proksi.'
		],
		breakout: [
			'Breakout Candidate',
			'Jarak penutupan ke harga tertinggi 20 bar sebelumnya, maksimal 3%. Jarak terkecil di atas.'
		],
		reversal: [
			'Early Reversal',
			'Kandidat pembalikan naik yang menunggu konfirmasi, diurutkan menurut skor confluence.'
		],
		value: [
			'Fundamental Value',
			'Diskon PER atau PBV terhadap median industri, dengan ROE positif.'
		],
		confluence: [
			'High Confluence',
			'Skor pola aktif tertinggi setiap saham, termasuk pola bearish.'
		]
	};
	type Category = keyof typeof categories;
	type Row = {
		category: Category;
		code: string;
		name: string;
		sector: string;
		pattern: string | null;
		metric: number;
		detail: number | null;
	};
	type Stats = {
		bars: number;
		side: string;
		bucket: number;
		test: boolean;
		n: number;
		stocks: number;
		wins: number;
		mean: number;
	};
	type Board = {
		date: string;
		start: string;
		split: string;
		stocks: number;
		rows: Row[];
		calibration: Stats[];
	};
	let { day }: { day?: string | null } = $props();
	const ranking = createQuery<Board>(
		() => (day ? '/api/screener/smart-ranking?date=' + day : null),
		{ refreshInterval: 300000 }
	);
	const data = $derived(ranking.data);
	let category = $state<Category>('momentum'),
		search = $state(''),
		sector = $state(''),
		calibrate = $state(false),
		bars = $state(10),
		side = $state('up');
	const sectors = $derived([...new Set(data?.rows.map((r) => r.sector).filter(Boolean))].sort());
	const rows = $derived(
		data?.rows.filter(
			(r) =>
				r.category === category &&
				(!sector || r.sector === sector) &&
				(r.code + ' ' + r.name).toUpperCase().includes(search.trim().toUpperCase())
		) ?? []
	);
	const stats = $derived(data?.calibration.filter((r) => r.bars === bars && r.side === side) ?? []);
	function link(row: Row) {
		const path = chartUrl(row.code);
		if (!row.pattern || row.category === 'value') return path;
		return (
			path +
			(row.pattern.startsWith('Double ')
				? '?double=' + row.pattern.split(' ')[1]
				: '?pattern=' + patternSlug(row.pattern))
		);
	}
	function metric(row: Row) {
		if (row.category === 'flow') return 'Rp ' + fmtCompact(row.metric);
		if (row.category === 'confluence' || row.category === 'reversal')
			return fmtNum(row.metric) + '/100';
		return fmtNum(row.metric, 2) + '%';
	}
</script>

<section aria-label="Smart Stock Ranking">
	<div class="toolbar">
		<button class="ml-btn" aria-pressed={!calibrate} onclick={() => (calibrate = false)}
			>Peringkat saham</button
		>
		<button class="ml-btn" aria-pressed={calibrate} onclick={() => (calibrate = true)}
			>Historical Signal Calibration</button
		>
		{#if data && data.date === day}<small>{fmtDateStr(data.date)} · {data.stocks} saham aktif</small
			>{/if}
	</div>
	{#if !day}<p>Menunggu verifikasi sesi screener.</p>
	{:else if ranking.error || (data && data.date !== day)}<p>
			Data peringkat belum tersedia. <button class="ml-btn" onclick={() => ranking.mutate()}
				>Coba lagi</button
			>
		</p>
	{:else if !data}<p role="status">Menghitung peringkat dan hasil historis…</p>
	{:else if calibrate}
		<h2>Kalibrasi skor saat konfirmasi</h2>
		<div class="toolbar">
			<label
				>Arah pola<select class="ml-select" bind:value={side}
					><option value="up">Naik</option><option value="down">Turun</option></select
				></label
			>
			<label
				>Periode hasil<select class="ml-select" bind:value={bars}
					>{#each [5, 10, 20] as h}<option value={h}>{h} bar</option>{/each}</select
				></label
			>
		</div>
		<p>
			Skor dihitung ulang pada penutupan konfirmasi. Simulasi beli saat buka berikutnya, jual saat
			tutup bar ke-{bars}, biaya total 0,4%. Persentase positif mengukur hasil beli untuk kedua
			arah.
		</p>
		<p>
			Riwayat sejak {fmtDateStr(data.start)}. Periode uji mulai {fmtDateStr(data.split)}. Hasil yang
			melewati batas periode atau belum lengkap dikeluarkan.
		</p>
		{#if stats.length}
			<div class="calibration">
				{#each [20, 40, 60, 80] as bucket}
					<article>
						<h3>Skor {bucket}–{bucket === 80 ? 100 : bucket + 19}</h3>
						{#each [false, true] as test}
							{@const r = stats.find((s) => s.test === test && s.bucket === bucket)}
							<div class="sample">
								<b>{test ? 'Uji' : 'Awal'}</b>
								{#if r}
									<span>{fmtNum((100 * r.wins) / r.n, 2)}% positif</span>
									<div class="track"><div style:width={(100 * r.wins) / r.n + '%'}></div></div>
									<span>Rerata {fmtNum(r.mean, 2)}%</span>
									<small>{r.wins}/{r.n} positif · {r.stocks} saham</small>
									{#if r.n < 20}<small class="warning">Sampel kecil</small>{/if}
								{:else}<small>Belum ada sampel</small>{/if}
							</div>
						{/each}
					</article>
				{/each}
			</div>
		{:else}<p>Belum ada hasil untuk arah dan periode ini.</p>{/if}
		<p>
			Satu saham dapat menyumbang beberapa pola. Sampel memakai saham aktif di akhir periode,
			termasuk breakout yang kemudian gagal. Frekuensi historis bergantung pada periode dan
			kelengkapan data indikator.
		</p>
	{:else}
		<div class="toolbar">
			<label
				>Kategori<select class="ml-select" bind:value={category}
					>{#each Object.entries(categories) as [key, item]}<option value={key}>{item[0]}</option
						>{/each}</select
				></label
			>
			<label
				>Sektor<select class="ml-select" bind:value={sector}
					><option value="">Semua sektor</option>{#each sectors as name}<option>{name}</option
						>{/each}</select
				></label
			>
			<label
				>Cari saham<input
					class="ml-input"
					type="search"
					bind:value={search}
					placeholder="Kode atau emiten"
				/></label
			>
		</div>
		<p>{categories[category][1]} · {rows.length} saham</p>
		{#each rows as row, i (row.code)}
			<a class="stock" href={link(row)}>
				<small>{i + 1}</small>
				<span class="issuer"
					><TickerLogo code={row.code} size={28} loading="lazy" /><span
						><b>{row.code}</b><small>{row.name}</small></span
					></span
				>
				<span class="sector">{row.sector}</span>
				<span class="metric"
					><b>{metric(row)}</b>
					{#if category === 'breakout'}<small>Resistance {fmtNum(row.detail)}</small>
					{:else if category === 'value'}<small>{row.pattern} · ROE {fmtNum(row.detail, 2)}%</small>
					{:else if row.pattern}<small>{row.pattern}</small>{/if}
				</span>
			</a>
		{:else}<p>Tidak ada saham yang memenuhi kriteria.</p>{/each}
	{/if}
</section>

<style>
	section {
		min-height: 0;
		overflow: auto;
		padding: 12px 16px;
		font-variant-numeric: tabular-nums;
	}
	.toolbar {
		display: flex;
		align-items: end;
		flex-wrap: wrap;
		gap: 10px;
		margin-bottom: 14px;
	}
	label {
		display: grid;
		gap: 5px;
		min-width: 0;
	}
	button[aria-pressed='true'],
	.stock b {
		color: var(--mint);
	}
	p,
	small,
	.sector {
		color: var(--fg-muted);
		line-height: 1.5;
	}
	p {
		margin: 10px 0;
	}
	small {
		display: block;
		font-size: 12px;
	}
	h2 {
		font-size: 18px;
		margin: 12px 0;
	}
	h3 {
		font-size: 15px;
		margin: 0 0 8px;
	}
	.issuer {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
	}
	.issuer > span {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.stock {
		display: grid;
		grid-template-columns: 42px 2fr 1fr 1fr;
		gap: 10px;
		align-items: center;
		border-top: 1px solid var(--border);
		padding: 10px 4px;
	}
	.stock:hover,
	.stock:focus-visible {
		background: var(--border);
	}
	.metric {
		text-align: right;
	}
	.metric b {
		color: inherit;
	}
	.calibration {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
		gap: 16px;
		margin: 18px 0;
	}
	.sample {
		display: grid;
		gap: 6px;
		padding: 12px 0;
		border-top: 1px solid var(--border);
	}
	.track {
		height: 5px;
		background: var(--border);
	}
	.track div {
		height: 100%;
		background: var(--mint);
	}
	.warning {
		color: #e5ad45;
	}
	@media (max-width: 760px) {
		section {
			padding: 10px;
		}
		.toolbar label {
			width: 100%;
		}
		input,
		select,
		button {
			min-height: 44px;
			max-width: 100%;
		}
		.sector {
			display: none;
		}
		.stock {
			grid-template-columns: 24px minmax(0, 1fr) minmax(90px, 40%);
			gap: 6px;
			overflow-wrap: anywhere;
		}
		.calibration {
			grid-template-columns: 1fr;
		}
		article {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 8px;
		}
		h3 {
			grid-column: 1/-1;
		}
	}
</style>
