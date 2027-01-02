<script lang="ts">
	import {
		ArrowDown,
		ArrowUp,
		ChartCandlestick,
		Columns3,
		SlidersHorizontal,
		ScanSearch,
		Search,
		X,
		ChevronLeft,
		ChevronRight,
		Info
	} from '@lucide/svelte';
	import { tick } from 'svelte';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { fmtDateStr, fmtNum, fmtCompact, trendClass } from '#lib/format.ts';
	import type { ResearchStock } from '#lib/types.ts';
	import {
		research,
		chartUrl,
		amount,
		percent,
		position,
		valuation,
		read,
		save
	} from '#lib/terminal/research.svelte.ts';
	import FibSettings from '#lib/terminal/FibSettings.svelte';
	import Bookmark from '#lib/terminal/Bookmark.svelte';
	import RelativeStrength from '#lib/terminal/RelativeStrength.svelte';
	import SectorRotation from '#lib/terminal/SectorRotation.svelte';
	import MarketBreadth from '#lib/terminal/MarketBreadth.svelte';
	import SmartRanking from '#lib/terminal/SmartRanking.svelte';
	import TopPicksTrial from '#lib/terminal/TopPicksTrial.svelte';
	import ScreenerSnapshotComparison from '#lib/components/ScreenerSnapshotComparison.svelte';
	import { saveScreenerSnapshot, type ScreenerSnapshot } from '#lib/screener-snapshots.ts';
	const lab = research();
	const data = $derived(lab.query.data);
	const topPicksTab = 5;
	const smartTab = 6;
	const breadthTab = 7;
	const rotationTab = 8;
	const strengthTab = 9;
	const tabs = [
		'Semua Saham',
		'Valuasi Murah',
		'Zona Fibonacci',
		'Valuasi + Fibonacci',
		'Watchlist',
		'Top Picks · Uji Coba',
		'Smart Stock Ranking',
		'Market Breadth',
		'Sector Rotation',
		'Relative Strength'
	];
	const columns = {
		code: 'Emiten',
		close: 'Penutupan',
		percent: 'Hari ini',
		ratio: 'Valuasi',
		industry_median: 'Median',
		discount: 'Diskon',
		roe_pct: 'ROE',
		fib_low: 'Zona Fibonacci',
		distance: 'Jarak',
		position: 'Status',
		sector: 'Sektor',
		industry: 'Industri',
		per: 'PER',
		pbv: 'PBV',
		value: 'Transaksi',
		median_value_20: 'Median transaksi 20 sesi'
	};
	type Key = keyof typeof columns;
	const keys = Object.keys(columns) as Key[];
	const defaults = keys.slice(0, 10);
	const numbers = {
		per: 'PER maks.',
		pbv: 'PBV maks.',
		roe_pct: 'ROE min. (%)',
		discount: 'Diskon min. (%)',
		value: 'Transaksi min. (Rp)'
	};
	const metrics = Object.keys(numbers) as (keyof typeof numbers)[];
	const blank = () => ({
		sector: '',
		industry: '',
		per: undefined as number | undefined,
		pbv: undefined as number | undefined,
		roe_pct: undefined as number | undefined,
		discount: undefined as number | undefined,
		value: undefined as number | undefined,
		minLiquidityBillions: undefined as number | undefined
	});
	type Preset = {
		filter: ReturnType<typeof blank>;
		band: string;
		lookback: number;
		tab: number;
		sort?: Key;
		asc?: boolean;
		snapshots?: ScreenerSnapshot[];
	};
	let presets = $state(read<Record<string, Preset>>('presets', {}));
	let name = $state(''),
		presetName = $state(''),
		presetNotice = $state(''),
		showSnapshots = $state(false),
		storageError = $state('');
	let visible = $state(read<Key[]>('columns', defaults)),
		tab = $state(3),
		q = $state(''),
		filter = $state(blank()),
		sort = $state<Key>('discount'),
		asc = $state(false),
		offset = $state(0),
		selected = $state('');
	let filters: HTMLDialogElement,
		presetDialog: HTMLDialogElement,
		chooser: HTMLDialogElement,
		method: HTMLDialogElement;
	const industries = $derived(
		[
			...new Set(
				lab.stocks
					.filter((r) => !filter.sector || r.sector === filter.sector)
					.map((r) => r.industry)
					.filter(Boolean)
			)
		].sort()
	);
	const liquidity = $derived(
		filter.minLiquidityBillions != null &&
			Number.isFinite(filter.minLiquidityBillions) &&
			filter.minLiquidityBillions > 0
			? filter.minLiquidityBillions * 1_000_000_000
			: null
	);
	const active = $derived(
		Object.entries(filter).filter(([key, value]) =>
			key === 'minLiquidityBillions' ? liquidity !== null : value !== '' && value != null
		).length
	);
	function snapshotSignature(settings: Pick<Preset, 'tab' | 'band' | 'lookback' | 'filter'>) {
		const f = settings.filter;
		return JSON.stringify([
			settings.tab,
			settings.band,
			settings.lookback,
			f.sector || '',
			f.industry || '',
			...metrics.map((key) => f[key] ?? null),
			f.minLiquidityBillions && f.minLiquidityBillions > 0 ? f.minLiquidityBillions : null
		]);
	}
	const currentSignature = $derived(
		snapshotSignature({ tab, band: lab.band, lookback: lab.lookback, filter })
	);
	const snapshotPreset = $derived(presetName ? presets[presetName] : undefined);
	const snapshotSignatureForPreset = $derived(
		snapshotPreset ? snapshotSignature(snapshotPreset) : ''
	);
	const snapshotHistory = $derived(
		(snapshotPreset?.snapshots ?? []).filter(
			(snapshot) => snapshot.signature === snapshotSignatureForPreset
		)
	);
	const snapshotMatches = $derived(currentSignature === snapshotSignatureForPreset && !q.trim());
	const snapshotReady = $derived(
		lab.ready && !lab.query.isValidating && Array.isArray(data?.universe) && !!data?.price_date
	);
	const snapshotSavedToday = $derived(
		snapshotHistory.some((snapshot) => snapshot.day === data?.price_date)
	);
	const matching = $derived.by(() => {
		if (tab >= topPicksTab || !lab.ready) return [];
		const target = q.trim().toLowerCase();
		return lab.stocks
			.filter((r) => {
				if (tab === 4 && !lab.watched.has(r.code)) return false;
				if ((tab === 1 || tab === 3) && r.valuation !== 'cheap') return false;
				if ((tab === 2 || tab === 3) && r.position !== 'inside') return false;
				if (
					(filter.sector && filter.sector !== r.sector) ||
					(filter.industry && filter.industry !== r.industry)
				)
					return false;
				if (target && !(r.code + ' ' + r.name).toLowerCase().includes(target)) return false;
				if (liquidity !== null && (r.median_value_20 == null || r.median_value_20 < liquidity)) {
					return false;
				}
				return metrics.every((k) => {
					const limit = filter[k],
						value = r[k];
					return (
						limit == null ||
						(value != null && (k === 'per' || k === 'pbv' ? value <= limit : value >= limit))
					);
				});
			})
			.sort((a, b) => {
				const x = a[sort],
					y = b[sort];
				if (x == null || y == null)
					return x == null && y == null ? a.code.localeCompare(b.code) : x == null ? 1 : -1;
				const diff =
					typeof x === 'number' && typeof y === 'number'
						? x - y
						: String(x).localeCompare(String(y));
				return (asc ? diff : -diff) || a.code.localeCompare(b.code);
			});
	});
	const size = 40;
	const start = $derived(offset >= matching.length ? 0 : offset);
	const rows = $derived(matching.slice(start, start + size));
	const focus = $derived(rows.find((r) => r.code === selected));
	let preview = $state<HTMLDivElement>();

	async function selectStock(code: string) {
		selected = code;
		await tick();
		preview?.scrollIntoView({ block: 'start' });
	}

	function sortBy(k: Key) {
		asc = k === sort ? !asc : k === 'code' || k === 'distance';
		sort = k;
		offset = 0;
	}
	function reset() {
		filter = blank();
		q = '';
		offset = 0;
		lab.band = '61.8-78.6';
		lab.lookback = 90;
	}
	function persistPresets(next: Record<string, Preset>, notice: string) {
		storageError = '';
		presetNotice = '';
		if (!save('presets', next)) {
			storageError = 'Perubahan gagal disimpan di browser ini.';
			return false;
		}
		presets = next;
		presetNotice = notice;
		return true;
	}
	function storePreset(key: string, replace = false) {
		key = key.trim();
		if (!key) return;
		if (!replace && Object.keys(presets).some((item) => item.toLowerCase() === key.toLowerCase())) {
			presetNotice = '';
			storageError = 'Nama sudah dipakai. Pilih preset tersebut untuk memperbaruinya.';
			return;
		}
		const next = {
			...presets,
			[key]: {
				filter: { ...filter },
				band: lab.band,
				lookback: lab.lookback,
				tab,
				sort,
				asc,
				snapshots: replace ? presets[key]?.snapshots : undefined
			}
		};
		if (persistPresets(next, replace ? `Preset ${key} diperbarui.` : `Preset ${key} disimpan.`)) {
			presetName = key;
			name = '';
		}
	}
	function removePreset() {
		const next = { ...presets };
		delete next[presetName];
		if (persistPresets(next, `Preset ${presetName} dihapus.`)) presetName = '';
	}
	function loadPreset() {
		applyPreset();
		presetDialog.close();
	}
	function applyPreset() {
		const p = presets[presetName];
		if (!p) return;
		filter = { ...blank(), ...p.filter };
		lab.band = p.band;
		lab.lookback = p.lookback;
		tab = p.tab;
		sort = p.sort ?? 'discount';
		asc = p.asc ?? false;
		q = '';
		selected = '';
		offset = 0;
	}
	function captureSnapshot() {
		const day = data?.price_date;
		if (
			!day ||
			!snapshotPreset ||
			snapshotPreset.tab >= 4 ||
			!snapshotReady ||
			!snapshotMatches ||
			snapshotSavedToday
		)
			return;
		const codes = [...new Set(matching.map((row) => row.code))].sort();
		const snapshots = saveScreenerSnapshot(snapshotPreset.snapshots ?? [], {
			day,
			signature: snapshotSignatureForPreset,
			codes
		});
		persistPresets(
			{ ...presets, [presetName]: { ...snapshotPreset, snapshots } },
			`Snapshot ${fmtDateStr(day)} disimpan.`
		);
	}
	$effect(() => {
		save('columns', visible);
	});
	function status(row: ResearchStock) {
		if (row.valuation === 'cheap' && row.position === 'inside') return 'Keduanya cocok';
		return row.position
			? position[row.position]
			: row.valuation
				? valuation[row.valuation]
				: 'Data terbatas';
	}
</script>

<svelte:head><title>Screener · Market Labs</title></svelte:head>
<section class="ml-panel screen">
	<div class="titlebar">
		<h1 class="ml-line"><ScanSearch size={19} class="mint" />Screener Saham</h1>
		{#if tab < topPicksTab}
			{#if data?.price_date}<span class="text-muted">Penutupan {fmtDateStr(data.price_date)}</span
				>{/if}
			<button
				class="ml-icon"
				aria-label="Cara penyaringan"
				title="Cara penyaringan"
				onclick={() => method.showModal()}><Info size={16} /></button
			>
			<div class="tools">
				<label class="ml-line ml-input"
					><Search size={15} /><input
						type="search"
						placeholder="Cari di hasil"
						aria-label="Cari di hasil"
						bind:value={q}
						oninput={() => (offset = 0)}
					/></label
				>
				<button class="ml-btn" onclick={() => filters.showModal()}
					><SlidersHorizontal size={15} />Filter {active || ''}</button
				>
				<button class="ml-btn preset-trigger" onclick={() => presetDialog.showModal()}
					>Preset</button
				>
				<button
					class="ml-btn col-btn"
					aria-label="Pilih kolom"
					title="Pilih kolom"
					onclick={() => chooser.showModal()}><Columns3 size={15} /></button
				>
			</div>
		{/if}
	</div>
	<div class="controls">
		<div class="ml-tabs">
			{#each tabs as label, i (label)}<button
					aria-pressed={tab === i}
					onclick={() => {
						tab = i;
						offset = 0;
					}}>{label}</button
				>{/each}
		</div>
		<select
			class="ml-select small"
			aria-label="Kriteria"
			bind:value={tab}
			onchange={() => (offset = 0)}
			>{#each tabs as label, i (label)}<option value={i}>{label}</option>{/each}</select
		>
		{#if tab < topPicksTab}
			<select
				class="ml-select"
				aria-label="Sektor"
				bind:value={filter.sector}
				onchange={() => {
					filter.industry = '';
					offset = 0;
				}}
			>
				<option value="">Semua sektor</option>{#each data?.sectors ?? [] as s (s)}<option
						>{s}</option
					>{/each}</select
			>
			{#if active || q}<button class="mint" onclick={reset}>Reset</button>{/if}
			<div class="small ml-line">
				<select
					class="ml-select"
					aria-label="Urutkan"
					bind:value={sort}
					onchange={() => (offset = 0)}
				>
					{#each keys as k (k)}<option value={k}>Urutkan · {columns[k]}</option>{/each}
				</select>
				<button class="ml-btn" aria-label="Balik urutan" onclick={() => sortBy(sort)}
					>{#if asc}<ArrowUp size={15} />{:else}<ArrowDown size={15} />{/if}</button
				>
			</div>
		{/if}
	</div>
	{#if tab === smartTab}
		<SmartRanking day={lab.ready ? data?.price_date : null} />
	{:else if tab === topPicksTab}
		<TopPicksTrial />
	{:else if lab.query.error || lab.fresh.error}
		<p role="alert" class="ml-empty">
			Data sesi belum bisa diverifikasi. <button
				class="mint"
				onclick={() => {
					void lab.query.mutate();
					void lab.fresh.mutate();
				}}>Coba lagi</button
			>
		</p>
	{:else if !data || !lab.fresh.data}<p class="ml-empty" role="status">Memuat data penutupan…</p>
	{:else if !data.price_date || !data.stock_count}<p class="ml-empty">
			Data harga atau fundamental IDX belum tersedia.
		</p>
	{:else if !lab.ready}<p class="ml-empty text-warn" role="status">
			Hasil ditahan. {lab.fresh.data.withhold
				? lab.fresh.data.reason
				: 'Tanggal sesi belum sesuai.'}
		</p>
	{:else if tab === strengthTab}
		<RelativeStrength stocks={data.universe ?? []} day={data.price_date} />
	{:else if tab === rotationTab}
		<SectorRotation periods={data.rotation ?? []} day={data.price_date} />
	{:else if tab === breadthTab}
		<MarketBreadth stocks={data.universe ?? []} day={data.price_date} />
	{:else if tab === 4 && lab.watch.error}
		<p class="ml-empty" role="alert">
			Watchlist gagal dimuat. <button class="mint" onclick={() => void lab.watch.mutate()}
				>Coba lagi</button
			>
		</p>
	{:else if tab === 4 && !lab.watch.data}
		<p class="ml-empty" role="status">Memuat watchlist…</p>
	{:else}
		<div class="meta">
			<h2>{matching.length} saham cocok</h2>
			{#if liquidity !== null}<span>Median transaksi 20 sesi ≥ Rp {fmtCompact(liquidity)}</span
				>{/if}
			<span>{data.comparable_count} dari {data.stock_count} punya pembanding</span>
			<span>Fundamental {fmtDateStr(data.fundamentals_date)}</span>
			<span>Fib {lab.band.replaceAll('.', ',').replace('-', '–')}% · {lab.lookback} sesi</span>
		</div>
		{#if !rows.length}
			<p class="ml-empty">
				{tab === 4 ? 'Tidak ada saham pantauan yang sesuai.' : 'Tidak ada saham yang cocok.'}
				<button
					class="mint"
					onclick={() => {
						reset();
						tab = 0;
					}}>Lihat semua saham</button
				>
			</p>
		{:else}
			<div class="table-scroll">
				<table aria-label="Hasil screener">
					<thead
						><tr>
							{#each keys.filter((k) => visible.includes(k)) as k (k)}<th
									class={k}
									aria-sort={sort === k ? (asc ? 'ascending' : 'descending') : 'none'}
								>
									<button onclick={() => sortBy(k)}
										>{columns[k]}{#if k === sort}{#if asc}<ArrowUp size={12} />{:else}<ArrowDown
													size={12}
												/>{/if}{/if}</button
									></th
								>{/each}
							<th class="actions">Aksi</th></tr
						></thead
					>
					<tbody>
						{#each rows as row (row.code)}
							<tr class:focused={row === focus}>
								{#each keys.filter((k) => visible.includes(k)) as k (k)}
									<td class={k} data-label={columns[k]}>
										{#if k === 'code'}
											<div class="ml-line">
												<TickerLogo code={row.code} size={27} />
												<div>
													<button
														class="ticker"
														aria-label={'Pratinjau ' + row.code}
														aria-pressed={row === focus}
														onclick={() => void selectStock(row.code)}>{row.code}</button
													>
													<a
														href={chartUrl(row.code)}
														title={row.name}
														aria-label={'Buka chart ' + row.code}>{row.name}</a
													>
												</div>
											</div>
										{:else if k === 'close'}<b>{fmtNum(row.close)}</b>
											{#if data?.intraday?.[row.code]}
												{@const quote = data.intraday[row.code]}
												<div class="text-muted" title="Harga snapshot intraday, diambil dalam WIB">
													Snapshot {fmtNum(quote.price)} · {new Date(
														quote.captured_at
													).toLocaleTimeString('id-ID', {
														timeZone: 'Asia/Jakarta',
														hour: '2-digit',
														minute: '2-digit'
													})} WIB{quote.stale ? ' · Tertunda' : ''}
												</div>
											{/if}
										{:else if k === 'percent'}<span class={trendClass(row.percent)}
												>{percent(row.percent)}</span
											>
										{:else if k === 'ratio'}{row.ratio_type} {amount(row.ratio, '×')}
										{:else if k === 'discount'}<span class={trendClass(row.discount)}
												>{amount(row.discount, '%')}</span
											>
										{:else if k === 'roe_pct' || k === 'distance'}{amount(row[k], '%')}
										{:else if k === 'fib_low'}{row.fib_low == null
												? '—'
												: amount(row.fib_low) + ' – ' + amount(row.fib_high)}
										{:else if k === 'position'}<span
												class:mint={row.position === 'inside' && row.valuation === 'cheap'}
												title={row.position ? position[row.position] : 'Swing belum terkonfirmasi'}
												>{status(row)}</span
											>
										{:else if k === 'sector' || k === 'industry'}{row[k] || '—'}
										{:else if k === 'value'}{fmtCompact(row.value)}
										{:else if k === 'median_value_20'}{fmtCompact(row.median_value_20)}
										{:else}{amount(row[k], '×')}{/if}
									</td>
								{/each}
								<td class="actions"
									><div class="ml-line">
										<Bookmark code={row.code} /><a
											class="ml-icon"
											aria-label={'Chart ' + row.code}
											title="Buka chart"
											href={chartUrl(row.code)}><ChartCandlestick size={17} /></a
										>
									</div></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if matching.length > size}<div class="pager ml-line">
					<button
						class="ml-icon"
						aria-label="Sebelumnya"
						disabled={!start}
						onclick={() => (offset = start - size)}><ChevronLeft size={15} /></button
					>{start + 1}–{start + rows.length} / {matching.length}<button
						class="ml-icon"
						aria-label="Berikutnya"
						disabled={start + size >= matching.length}
						onclick={() => (offset = start + size)}><ChevronRight size={15} /></button
					>
				</div>{/if}
		{/if}{/if}
</section>
{#if tab < topPicksTab && focus && lab.ready && !lab.query.error}<div
		class="preview"
		bind:this={preview}
	>
		{#await import('#lib/terminal/Workspace.svelte')}
			<p class="ml-empty" role="status">Memuat pratinjau {focus.code}…</p>
		{:then { default: Workspace }}
			<Workspace code={focus.code} compact />
		{:catch}
			<p class="ml-empty" role="alert">
				Pratinjau gagal dimuat. <a class="mint" href={chartUrl(focus.code)}
					>Buka chart {focus.code}</a
				>.
			</p>
		{/await}
	</div>{/if}
<dialog class="ml-dialog" bind:this={filters}>
	<header>
		Filter saham<button class="ml-icon" aria-label="Tutup filter" onclick={() => filters.close()}
			><X size={17} /></button
		>
	</header>
	<div class="ml-fields" oninput={() => (offset = 0)}>
		<label
			>Industri<select bind:value={filter.industry}
				><option value="">Semua industri</option>{#each industries as industry (industry)}<option
						>{industry}</option
					>{/each}</select
			></label
		>
		{#each metrics as k (k)}<label
				>{numbers[k]}<input
					type="number"
					step="any"
					placeholder="Bebas"
					bind:value={filter[k]}
				/></label
			>{/each}
		<label
			>Median transaksi 20 sesi min. (Rp miliar)
			<input
				type="number"
				min="0"
				step="any"
				placeholder="Mis. 1"
				bind:value={filter.minLiquidityBillions}
			/>
		</label>
		<FibSettings />
	</div>
	<p class="text-muted">
		Filter median mengecualikan saham dengan data transaksi kurang dari 20 sesi terakhir.
	</p>
	<div class="ml-line justify-between mt-4">
		<button onclick={reset}>Reset filter</button><button
			class="ml-btn mint"
			onclick={() => filters.close()}>Lihat hasil</button
		>
	</div>
</dialog>
<dialog class="ml-dialog" bind:this={presetDialog} aria-labelledby="screener-presets-title">
	<header>
		<span id="screener-presets-title">Preset Screener</span>
		<button class="ml-icon" aria-label="Tutup preset" onclick={() => presetDialog.close()}
			><X size={17} /></button
		>
	</header>
	<p class="text-muted">
		Simpan kriteria, filter, pengaturan Fibonacci, dan urutan hasil di browser ini.
	</p>
	{#if Object.keys(presets).length}
		<label class="preset-field"
			>Preset tersimpan
			<select class="ml-select" bind:value={presetName}>
				<option value="">Pilih preset</option>
				{#each Object.keys(presets) as key (key)}<option value={key}>{key}</option>{/each}
			</select>
		</label>
		<div class="preset-actions">
			<button class="ml-btn mint" disabled={!presetName} onclick={loadPreset}>Terapkan</button>
			<button
				class="ml-btn"
				aria-expanded={showSnapshots}
				disabled={!presetName}
				onclick={() => (showSnapshots = !showSnapshots)}>Bandingkan snapshot</button
			>
			<button class="ml-btn" disabled={!presetName} onclick={() => storePreset(presetName, true)}
				>Perbarui dari filter saat ini</button
			>
			<button class="ml-btn" disabled={!presetName} onclick={removePreset}>Hapus preset</button>
		</div>
		{#if showSnapshots && snapshotPreset}
			<section class="preset-snapshots" aria-label="Perbandingan snapshot Screener">
				{#if snapshotPreset.tab >= 4}
					<p class="text-muted">Snapshot tersedia untuk preset saham, valuasi, dan Fibonacci.</p>
				{:else}
					<ScreenerSnapshotComparison snapshots={snapshotHistory} />
					{#if !snapshotMatches}
						<button class="ml-btn" onclick={applyPreset}>Gunakan filter preset</button>
					{:else if !snapshotReady}
						<p class="text-muted">Tunggu hasil closing yang lengkap dan terbaru.</p>
					{:else if snapshotSavedToday}
						<p class="text-muted">
							Snapshot closing {fmtDateStr(data?.price_date)} sudah tersimpan.
						</p>
					{:else}
						<button class="ml-btn" onclick={captureSnapshot}
							>Simpan snapshot {fmtDateStr(data?.price_date)}</button
						>
					{/if}
				{/if}
			</section>
		{/if}
	{/if}
	<form
		class="preset-actions"
		onsubmit={(event) => {
			event.preventDefault();
			storePreset(name);
		}}
	>
		<label class="preset-field"
			>Nama preset baru<input class="ml-input" maxlength="32" bind:value={name} /></label
		>
		<button class="ml-btn" type="submit" disabled={!name.trim()}>Simpan preset baru</button>
	</form>
	{#if storageError}<p role="alert" class="text-warn">{storageError}</p>{/if}
	{#if presetNotice}<p role="status">{presetNotice}</p>{/if}
</dialog>
<dialog class="ml-dialog" bind:this={chooser}>
	<header>
		Kolom tabel<button class="ml-icon" aria-label="Tutup kolom" onclick={() => chooser.close()}
			><X size={17} /></button
		>
	</header>
	<div class="grid grid-cols-2 gap-3">
		{#each keys as k (k)}<label class="ml-line"
				><input
					type="checkbox"
					value={k}
					bind:group={visible}
					disabled={['code', 'close', 'ratio', 'fib_low'].includes(k)}
				/><span><span class="sr-only">Kolom </span>{columns[k]}</span></label
			>{/each}
	</div>
	<button class="ml-btn mt-4" onclick={() => (visible = [...defaults])}>Kolom awal</button>
</dialog>
<dialog class="ml-dialog" bind:this={method}>
	<header>
		Cara penyaringan<button class="ml-icon" aria-label="Tutup" onclick={() => method.close()}
			><X size={16} /></button
		>
	</header>
	<div class="space-y-3">
		<p>
			Valuasi murah berarti PER di bawah median industri. Untuk bank, perbandingan memakai PBV.
			Setiap kelompok memerlukan minimal tiga rasio positif yang sebanding.
		</p>
		<p>
			Diskon menunjukkan selisih rasio terhadap median dalam persen. Angka negatif berarti rasio
			lebih tinggi dari median.
		</p>
		<p>
			Zona {lab.band.replaceAll('.', ',').replace('-', '–')}% diukur dari swing naik yang
			terkonfirmasi dalam {lab.lookback} sesi. Jarak menunjukkan selisih absolut ke batas terdekat sebagai
			persentase harga penutupan.
		</p>
		<p>
			Harga yang menembus titik terendah atau puncak swing membatalkan zona. Tanda “—” berarti data
			tidak tersedia.
		</p>
		{#if data}<a href={data.fundamentals_source} class="mint"
				>Statistik Digital IDX · {fmtDateStr(data.fundamentals_date)}</a
			>{/if}
	</div>
</dialog>

<style>
	.screen {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 360px;
	}
	.titlebar,
	.controls,
	.tools,
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.titlebar,
	.controls,
	.meta {
		padding: 11px 15px;
	}
	.titlebar {
		border-bottom: 1px solid var(--border);
	}
	h1 {
		font-weight: 650;
		font-size: 17px;
		letter-spacing: -0.35px;
	}
	.tools,
	.controls select {
		margin-left: auto;
	}
	.tools label {
		color: var(--muted);
	}
	.preset-trigger,
	.preset-snapshots button,
	.preset-actions button,
	.preset-field input,
	.preset-field select {
		min-height: 44px;
	}
	.preset-field {
		display: grid;
		gap: 5px;
		min-width: 0;
	}
	.preset-field select,
	.preset-field input {
		width: 100%;
		min-width: 0;
	}
	.preset-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 8px;
		margin: 10px 0;
	}
	.preset-actions .preset-field {
		flex: 1 1 150px;
	}
	.tools input {
		width: 155px;
		color: var(--fg);
		outline: 0;
	}
	.tools label:focus-within {
		border-color: var(--mint);
	}
	.controls {
		padding-bottom: 0;
	}
	.controls select {
		max-width: 185px;
	}
	.meta {
		font-size: 12px;
		color: var(--muted);
		gap: 6px 18px;
	}
	h2 {
		color: var(--mint);
		font-weight: 600;
	}
	.table-scroll {
		flex: 1;
		min-height: 0;
		overflow: auto;
		border-radius: 0 0 9px 9px;
	}
	table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
		white-space: nowrap;
		text-align: right;
	}
	th,
	td {
		padding: 7px 10px;
		border-top: 1px solid var(--border);
		font-size: 12px;
	}
	th {
		position: sticky;
		top: 0;
		z-index: 2;
		background: var(--bg-elev);
		color: var(--muted);
		font-weight: 500;
	}
	th button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	th[aria-sort]:not([aria-sort='none']),
	th button:hover,
	.ticker:hover,
	a:hover {
		color: var(--mint);
	}
	td {
		font-family: var(--font-geist-mono);
		background: var(--bg-card);
	}
	td.code,
	.position,
	.sector,
	.industry {
		font-family: var(--font-geist-sans);
	}
	.code {
		text-align: left;
		position: sticky;
		left: 0;
		z-index: 1;
		padding-left: 15px;
	}
	th.code {
		z-index: 3;
	}
	.code a {
		display: block;
		max-width: 145px;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--muted);
		font-size: 11px;
	}
	.code a:hover {
		text-decoration: underline;
	}
	.ticker {
		font-weight: 670;
		font-size: 13px;
	}
	.focused .ticker {
		color: var(--mint);
	}
	tr:hover td,
	.focused td {
		background: color-mix(in srgb, var(--mint) 6%, var(--bg-card));
	}
	.actions {
		text-align: center;
		position: sticky;
		right: 0;
	}
	.actions div {
		justify-content: center;
		gap: 0;
	}
	.pager {
		justify-content: end;
		padding: 3px 9px;
	}
	.preview {
		margin-top: 12px;
		min-height: min(100%, 28rem);
	}
	.small {
		display: none;
	}
	@container (max-width:1050px) {
		.code a {
			max-width: 114px;
		}
		td,
		th {
			padding-inline: 7px;
		}
	}
	@container (max-width:840px) {
		.tools {
			margin-left: 0;
		}
		.controls select {
			margin-left: 0;
		}
		.titlebar {
			gap: 6px;
		}
		.tools input {
			width: 120px;
		}
		.titlebar > span {
			font-size: 12px;
		}
	}
	@container (max-width:680px) {
		.titlebar,
		.controls,
		.meta {
			padding: 9px 10px;
		}
		.tools {
			width: 100%;
		}
		.tools label {
			flex: 1;
			min-width: 0;
			height: 40px;
		}
		.tools input {
			width: 100%;
			min-width: 0;
		}
		.col-btn,
		.meta span:first-of-type {
			display: none;
		}
		.ml-tabs {
			display: none;
		}
		.controls {
			display: grid;
			grid-template-columns: 1.25fr 1fr;
			gap: 6px;
		}
		.controls select:only-of-type {
			grid-column: 1 / -1;
		}
		.controls select {
			width: 100%;
			max-width: 100%;
			font-size: 12px;
			padding-inline: 6px;
		}
		.small {
			display: flex;
			min-width: 0;
		}
		.controls > div.small {
			grid-column: 1/-1;
		}
		.controls .mint {
			grid-column: 1/-1;
			text-align: left;
		}
		.meta {
			padding-top: 0;
			gap: 4px 10px;
			font-size: 11px;
		}
		h1 {
			font-size: 15px;
		}
		table,
		tbody {
			display: block;
		}
		thead {
			display: none;
		}
		tr {
			display: grid;
			grid-template-columns: 1fr 1fr auto;
			padding: 10px;
			gap: 8px 4px;
			border-top: 1px solid var(--border);
		}
		tr.focused {
			background: var(--wash);
		}
		td {
			display: none;
			border: 0;
			padding: 0;
			text-align: left;
		}
		tr td,
		tr:hover td,
		tr.focused td {
			background: none;
		}
		td.code,
		td.actions,
		td.ratio,
		td.fib_low,
		td.close {
			display: block;
			position: static;
			padding: 0;
		}
		td.code {
			grid-area: 1/1/2/3;
		}
		.code a {
			max-width: 42vw;
		}
		td.actions {
			grid-area: 1/3;
		}
		td.close {
			grid-area: 2/1;
		}
		td.ratio {
			grid-area: 2/2;
		}
		td.fib_low {
			grid-area: 3/1/4/4;
		}
		td:not(.code, .actions):before {
			content: attr(data-label);
			color: var(--muted);
			font: 11px var(--font-geist-sans);
			display: block;
		}
		td.fib_low:before {
			display: inline;
			margin-right: 8px;
		}
	}
</style>
