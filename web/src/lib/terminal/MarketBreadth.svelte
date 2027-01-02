<script lang="ts">
	import type { ResearchStock } from '#lib/types.ts';
	import { fmtNum, fmtCompact, fmtDateStr } from '#lib/format.ts';
	let { stocks, day }: { stocks: ResearchStock[]; day: string } = $props();
	function empty() {
		return { up: 0, flat: 0, down: 0, total: 0 };
	}
	type Mix = ReturnType<typeof empty>;
	function advance(mix: Mix, change: number, amount: number) {
		mix[change > 0 ? 'up' : change < 0 ? 'down' : 'flat'] += amount;
		mix.total += amount;
	}
	function summary(name: string) {
		return {
			name,
			count: empty(),
			value: empty(),
			unpriced: 0,
			valued: 0,
			highs: 0,
			lows: 0,
			ranges: 0
		};
	}
	type Summary = ReturnType<typeof summary>;
	function include(row: Summary, stock: ResearchStock) {
		const change = stock.change;
		if (change == null || !Number.isFinite(change)) {
			row.unpriced++;
			return;
		}
		advance(row.count, change, 1);
		if (stock.value != null && Number.isFinite(stock.value) && stock.value >= 0) {
			advance(row.value, change, stock.value);
			row.valued++;
		}
		if (stock.support != null && stock.resistance != null && stock.resistance > stock.support) {
			row.ranges++;
			if (stock.close >= stock.resistance) row.highs++;
			if (stock.close <= stock.support) row.lows++;
		}
	}
	const board = $derived.by(() => {
		const market = summary('Semua sektor');
		const groups = new Map<string, Summary>();
		for (const stock of stocks) {
			const name = stock.sector?.trim() || 'Tanpa sektor';
			let group = groups.get(name);
			if (!group) {
				group = summary(name);
				groups.set(name, group);
			}
			include(market, stock);
			include(group, stock);
		}
		return {
			market,
			groups,
			rows: [...groups.values()].sort(
				(a, b) =>
					share(b.count) - share(a.count) ||
					b.count.total - a.count.total ||
					a.name.localeCompare(b.name)
			)
		};
	});
	function share(mix: Mix) {
		return mix.total ? (100 * mix.up) / mix.total : -1;
	}
	const pct = (mix: Mix) => (mix.total ? fmtNum(share(mix), 2) + '%' : '–');
	let sector = $state('');
	const selected = $derived(board.groups.get(sector) ?? board.market);
	const count = $derived(selected.count);
</script>

{#snippet distribution(mix: Mix)}
	<span class="bar" aria-hidden="true">
		{#if mix.total}
			<span class="positive" style:width={(100 * mix.up) / mix.total + '%'}></span>
			<span class="neutral" style:width={(100 * mix.flat) / mix.total + '%'}></span>
			<span class="negative" style:width={(100 * mix.down) / mix.total + '%'}></span>
		{/if}
	</span>
{/snippet}

<section aria-label="Market Breadth Dashboard">
	<header>
		<div>
			<h2 aria-live="polite">Market Breadth · {selected.name}</h2>
			<small
				>Penutupan {fmtDateStr(day)} · {count.total} saham dengan data harga dari {stocks.length} saham
				aktif</small
			>
		</div>
		<select
			class="ml-select"
			aria-label="Sektor breadth"
			value={selected === board.market ? '' : selected.name}
			onchange={(e) => (sector = e.currentTarget.value)}
		>
			<option value="">Semua sektor</option>
			{#each board.rows as row}<option>{row.name}</option>{/each}
		</select>
	</header>
	{#if count.total}
		<div class="metrics">
			<div>
				<small>Saham naik</small><strong>{pct(count)}</strong><small
					>{count.up} dari {count.total} saham</small
				>
			</div>
			<div>
				<small>Selisih naik dan turun</small><strong
					>{count.up > count.down ? '+' : ''}{count.up - count.down}</strong
				>
			</div>
			<div>
				<small>Rasio naik / turun</small><strong
					>{count.down ? fmtNum(count.up / count.down, 2) : '–'}</strong
				>
			</div>
			<div>
				<small>Saham di batas atas / bawah 20 bar</small><strong
					>{selected.ranges ? selected.highs + ' / ' + selected.lows : '–'}</strong
				>
			</div>
		</div>
		<div class="distributions">
			<div>
				<h3>Perubahan harga · {count.total} saham</h3>
				{@render distribution(count)}
				<div class="legend">
					<span class="up">Naik {count.up}</span><span>Tetap {count.flat}</span><span class="down"
						>Turun {count.down}</span
					>
				</div>
			</div>
			<div>
				<h3>
					Nilai transaksi · {selected.valued ? 'Rp ' + fmtCompact(selected.value.total) : '–'}
				</h3>
				{@render distribution(selected.value)}
				{#if selected.valued}
					<div class="legend">
						<span class="up">Naik {fmtCompact(selected.value.up)}</span><span
							>Tetap {fmtCompact(selected.value.flat)}</span
						><span class="down">Turun {fmtCompact(selected.value.down)}</span>
					</div>
				{:else}<small>Nilai transaksi belum tersedia.</small>{/if}
			</div>
		</div>
		<p>
			Rasio membandingkan jumlah saham naik dengan jumlah saham turun. Batas atas dan bawah memakai
			harga tertinggi dan terendah 20 bar, termasuk sesi ini. {selected.ranges} saham memiliki rentang
			yang bisa dibandingkan.{#if selected.unpriced}
				{selected.unpriced} saham tanpa harga pembanding dikecualikan.{/if}{#if selected.valued < count.total}
				Nilai transaksi tersedia untuk {selected.valued} saham.{/if}
		</p>
	{:else}<p>Belum ada harga pembanding untuk {selected.name}.</p>{/if}
	{#if board.rows.length}
		<div class="sectors">
			<h3>Sebaran seluruh sektor</h3>
			<button class="ml-btn" disabled={selected === board.market} onclick={() => (sector = '')}
				>Tampilkan semua sektor</button
			>
		</div>
		<p>
			Pilih sektor untuk melihat ringkasannya di atas. Angka tiap baris menunjukkan jumlah saham
			naik, tetap, dan turun.
		</p>
		<div class="row headings">
			<span>Sektor</span><span>Naik / tetap / turun</span><span>% naik</span>
		</div>
		{#each board.rows as row (row.name)}
			<button class="row" aria-pressed={row === selected} onclick={() => (sector = row.name)}>
				<b>{row.name}</b>
				<span class="split"
					>{@render distribution(row.count)}<span
						>{row.count.up} / {row.count.flat} / {row.count.down}</span
					></span
				>
				<b>{pct(row.count)}</b>
			</button>
		{/each}
	{/if}
</section>

<style>
	section {
		min-height: 0;
		min-width: 0;
		overflow: auto;
		padding: 16px 20px;
		font-variant-numeric: tabular-nums;
		--decline: var(--red, #ff657b);
	}
	.sectors,
	header,
	.legend {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	select {
		max-width: 100%;
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	h2 {
		font-size: 20px;
	}
	h3 {
		font-size: 14px;
	}
	small,
	p,
	.headings {
		color: var(--fg-muted);
		font-size: 12px;
		line-height: 1.5;
	}
	.metrics,
	.distributions {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 16px;
		margin: 18px 0;
		padding-top: 14px;
		border-top: 1px solid var(--border);
	}
	strong {
		display: block;
		font-size: 22px;
		margin-top: 4px;
	}
	.distributions {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 28px;
		margin-bottom: 10px;
	}
	.legend {
		font-size: 12px;
	}
	p {
		margin: 10px 0 20px;
	}
	.bar {
		height: 9px;
		display: flex;
		overflow: hidden;
		background: var(--border);
		border-radius: 2px;
		margin: 10px 0;
	}
	.positive {
		background: var(--mint);
	}
	.negative {
		background: var(--decline);
	}
	.neutral {
		background: var(--muted);
	}
	.up,
	.row[aria-pressed='true'] b {
		color: var(--mint);
	}
	.down {
		color: var(--decline);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(120px, 1fr) 2fr 80px;
		align-items: center;
		gap: 16px;
		text-align: left;
		width: 100%;
		min-height: 40px;
		border-bottom: 1px solid var(--border);
		padding: 6px 4px;
	}
	button.row {
		cursor: pointer;
		color: inherit;
	}
	button.row:hover,
	button.row:focus-visible,
	button.row[aria-pressed='true'] {
		background: color-mix(in srgb, var(--mint) 7%, transparent);
	}
	.row > :last-child {
		text-align: right;
	}
	.split {
		display: grid;
		grid-template-columns: 1fr 120px;
		align-items: center;
		gap: 14px;
	}
	.split .bar {
		height: 6px;
	}
	@media (max-width: 900px) {
		.metrics {
			grid-template-columns: 1fr 1fr;
		}
		.distributions {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.split {
			display: block;
		}
		.split .bar {
			margin: 4px 0;
		}
		.row {
			grid-template-columns: minmax(0, 1fr) minmax(95px, 1fr) 65px;
			gap: 8px;
			font-size: 12px;
			overflow-wrap: anywhere;
			min-height: 44px;
		}
		section {
			padding: 12px;
		}
		select {
			min-height: 44px;
		}
	}
</style>
