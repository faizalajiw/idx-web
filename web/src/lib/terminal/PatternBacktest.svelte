<script lang="ts">
	import type { ChartPattern } from '#lib/types.ts';
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtNum, fmtDateStr } from '#lib/format.ts';
	type Trade = {
		code: string;
		entry: string;
		exit: string;
		holding: number;
		net: number;
		equity: number;
		ihsg: number | null;
		reason: 'stop' | 'target' | 'time';
	};
	type Result = {
		date: string;
		start: string;
		stocks: number;
		signals: number;
		capital: number;
		equity: number;
		ihsg: number | null;
		matched: number;
		matched_equity: number | null;
		drawdown: number;
		win_rate: number | null;
		expectancy: number | null;
		holding: number | null;
		profit_factor: number | null;
		skipped: number;
		trades: Trade[];
	};
	let { kind }: { kind: ChartPattern['kind'] | '' } = $props();
	let open = $state(false),
		bars = $state(10),
		stop = $state(5),
		reward = $state(2),
		cost = $state(0.4),
		capital = $state(10000000);
	let request = $state({ kind: '', query: '' });
	const result = createQuery<Result>(() =>
		open && request.kind === kind && request.query
			? '/api/screener/pattern-backtest?' + request.query
			: null
	);
	const data = $derived(request.kind === kind ? result.data : undefined);
	let canvas: HTMLCanvasElement | undefined = $state();
	$effect(() => {
		const ctx = canvas?.getContext('2d');
		if (!ctx || !data?.trades.length) return;
		const equity = [data.capital, ...data.trades.map((t) => t.equity)];
		const benchmark =
			data.ihsg === null || data.matched !== data.trades.length
				? []
				: [data.capital, ...data.trades.map((t) => t.ihsg ?? data.capital)];
		const low = Math.min(...equity, ...benchmark),
			high = Math.max(...equity, ...benchmark);
		ctx.clearRect(0, 0, 320, 112);
		for (const [values, color] of [
			[equity, '#4dd6a6'],
			[benchmark, '#669afb']
		] as const) {
			if (!values.length) continue;
			ctx.beginPath();
			ctx.strokeStyle = color;
			ctx.lineWidth = 2;
			values.forEach((value, i) => {
				const x = 4 + (i * 312) / (values.length - 1);
				const y = 108 - 104 * (high === low ? 0.5 : (value - low) / (high - low));
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			});
			ctx.stroke();
		}
	});
	const pct = (n: number | null) => (n === null ? '–' : fmtNum(n, 2) + '%');
	const money = (n: number) => 'Rp ' + fmtNum(n);
	const reasons = { stop: 'Stop loss', target: 'Take profit', time: 'Batas bar' };
	function run(event: SubmitEvent) {
		event.preventDefault();
		const query = new URLSearchParams({
			kind,
			bars: String(bars),
			stop: String(stop),
			reward: String(reward),
			cost: String(cost),
			capital: String(capital)
		}).toString();
		if (request.query === query) void result.mutate();
		request = { kind, query };
	}
</script>

<details bind:open>
	<summary>Advanced Pattern Backtesting</summary>
	{#if open}
		{#if !kind}<p>Pilih pola di menu Pola di chart.</p>
		{:else}
			<form onsubmit={run}>
				<strong>{kind}</strong>
				<div class="fields">
					<label
						>Stop loss (%)<input
							class="ml-input"
							type="number"
							min="0.5"
							max="30"
							step="0.1"
							required
							bind:value={stop}
						/></label
					>
					<label
						>Target (kelipatan risiko)<input
							class="ml-input"
							type="number"
							min="0.5"
							max="5"
							step="0.1"
							required
							bind:value={reward}
						/></label
					>
					<label
						>Maksimum bar<select class="ml-select" bind:value={bars}
							>{#each [5, 10, 15, 20] as n}<option value={n}>{n}</option>{/each}</select
						></label
					>
					<label
						>Biaya total (%)<input
							class="ml-input"
							type="number"
							min="0"
							max="5"
							step="0.01"
							required
							bind:value={cost}
						/></label
					>
					<label
						>Modal awal (Rp)<input
							class="ml-input"
							type="number"
							min="100000"
							max="1000000000"
							step="1"
							required
							bind:value={capital}
						/></label
					>
				</div>
				<button type="submit" disabled={result.isLoading}>Jalankan simulasi</button>
			</form>
			{#if result.error}<p role="status">Simulasi gagal dimuat. Coba jalankan ulang.</p>
			{:else if result.isLoading}<p role="status">Menghitung hasil simulasi…</p>
			{:else if data}
				<p>{fmtDateStr(data.start)} – {fmtDateStr(data.date)} · {data.stocks} saham aktif</p>
				<p>
					{data.signals} konfirmasi · {data.trades.length} transaksi · {data.skipped} dilewati karena
					posisi masih terpakai
				</p>
				{#if data.trades.length}
					<dl>
						<div>
							<dt>Modal akhir</dt>
							<dd>{money(data.equity)}</dd>
						</div>
						<div>
							<dt>Return bersih</dt>
							<dd>{pct(100 * (data.equity / data.capital - 1))}</dd>
						</div>
						<div>
							<dt>Return IHSG · {data.matched}/{data.trades.length} transaksi</dt>
							<dd>{pct(data.ihsg === null ? null : 100 * (data.ihsg / data.capital - 1))}</dd>
						</div>
						<div>
							<dt>Win rate</dt>
							<dd>{pct(data.win_rate)}</dd>
						</div>
						<div>
							<dt>Expectancy</dt>
							<dd>{pct(data.expectancy)}</dd>
						</div>
						<div>
							<dt>Profit factor</dt>
							<dd>{data.profit_factor === null ? '–' : fmtNum(data.profit_factor, 2)}</dd>
						</div>
						<div>
							<dt>Drawdown modal terealisasi</dt>
							<dd>{pct(data.drawdown)}</dd>
						</div>
						<div>
							<dt>Rerata durasi</dt>
							<dd>{data.holding === null ? '–' : fmtNum(data.holding, 1) + ' bar'}</dd>
						</div>
					</dl>
					<p>
						<span class="equity">Modal</span
						>{#if data.ihsg !== null && data.matched === data.trades.length}
							· <span class="benchmark">IHSG</span>{/if} · per transaksi
					</p>
					<canvas
						bind:this={canvas}
						width="320"
						height="112"
						aria-label="Kurva modal dan IHSG per transaksi"
					></canvas>
					{#if data.matched_equity != null && data.matched < data.trades.length}
						<p>
							Return strategi pada {data.matched} transaksi pembanding {pct(
								100 * (data.matched_equity / data.capital - 1)
							)}.
						</p>
					{/if}
					<div class="trades" role="region" aria-label="Riwayat transaksi">
						{#each data.trades as t}
							<div>
								<a href={'/chart/' + encodeURIComponent(t.code)}>{t.code}</a> · {reasons[t.reason]} ·
								{pct(t.net)}<br /><small
									>{fmtDateStr(t.entry)} – {fmtDateStr(t.exit)} · {money(t.equity)}</small
								>
							</div>
						{/each}
					</div>
				{:else}<p>Belum ada transaksi dengan data lengkap untuk pola ini.</p>{/if}
			{/if}
			<p>
				Simulasi beli saat buka berikutnya dengan seluruh modal, satu posisi sekaligus. Jika ada
				beberapa pilihan pada hari yang sama, kode saham pertama menurut abjad dipilih. Sinyal
				membutuhkan data sepanjang batas bar. Stop dipakai jika stop dan target tersentuh pada bar
				yang sama. Gap keluar memakai harga buka.
			</p>
			<p>
				IHSG memakai harga penutupan pada tanggal masuk dan keluar yang tersedia. Kurva IHSG tampil
				jika seluruh transaksi punya data pembanding. Drawdown dihitung setelah posisi ditutup.
			</p>
		{/if}
	{/if}
</details>

<style>
	details {
		min-width: 0;
		border-bottom: 1px solid var(--border);
		padding-bottom: 6px;
	}
	summary {
		cursor: pointer;
		color: var(--mint);
		font-weight: 600;
		padding: 9px 0;
	}
	p,
	small,
	dt {
		color: var(--fg-muted);
		line-height: 1.5;
	}
	p {
		margin: 6px 0;
	}
	.fields,
	dl {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	label {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	input,
	select {
		width: 100%;
		min-width: 0;
		min-height: 34px;
	}
	form {
		display: grid;
		gap: 8px;
	}
	button {
		background: var(--mint);
		color: #10201a;
		padding: 8px;
		border-radius: 4px;
		font-weight: 600;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.6;
	}
	dd {
		margin: 0;
		font-weight: 600;
	}
	canvas {
		width: 100%;
		display: block;
	}
	.equity {
		color: var(--mint);
	}
	.benchmark {
		color: #669afb;
	}
	.trades {
		max-height: 240px;
		overflow: auto;
	}
	.trades div {
		padding: 6px 0;
		border-top: 1px solid var(--border);
	}
	@media (max-width: 800px) {
		summary,
		select,
		input,
		button {
			min-height: 44px;
		}
	}
</style>
