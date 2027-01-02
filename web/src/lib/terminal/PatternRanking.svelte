<script lang="ts">
	import type { ChartPattern } from '#lib/types.ts';
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtNum, fmtDateStr } from '#lib/format.ts';
	type Row = {
		kind: ChartPattern['kind'];
		n: number;
		wins: number;
		bars: number;
		mean: number;
		stocks: number;
	};
	let { day, choose }: { day?: string | null; choose: (value: Row['kind']) => void } = $props();
	let open = $state(false),
		bars = $state(10),
		min = $state(20),
		sort = $state('mean');
	const ranking = createQuery<{ date: string; start: string; stocks: number; rows: Row[] }>(
		() => (open && day ? '/api/screener/pattern-ranking?date=' + day : null),
		{ refreshInterval: 300000 }
	);
	function score(row: Row) {
		return sort === 'mean' ? row.mean : sort === 'wins' ? row.wins / row.n : row.n;
	}
	const rows = $derived(
		(ranking.data?.rows ?? [])
			.filter((r) => r.bars === bars && r.n >= min)
			.sort((a, b) => score(b) - score(a) || b.n - a.n || a.kind.localeCompare(b.kind))
	);
</script>

<details bind:open>
	<summary>Peringkat kinerja pola</summary>
	{#if open}
		{#if !day}<p>Menunggu data screener.</p>
		{:else if ranking.error || (ranking.data && ranking.data.date !== day)}
			<p>Data peringkat belum tersedia.</p>
			<button onclick={() => ranking.mutate()}>Coba lagi</button>
		{:else if !ranking.data}<p role="status">Menghitung kinerja pola di seluruh pasar…</p>
		{:else}
			<p>
				{fmtDateStr(ranking.data.start)} – {fmtDateStr(day)} · {ranking.data.stocks} saham aktif
			</p>
			<div class="filters">
				<label
					>Periode<select class="ml-select" bind:value={bars}
						>{#each [5, 10, 20] as h}<option value={h}>{h} bar</option>{/each}</select
					></label
				>
				<label
					>Min. kejadian<select class="ml-select" bind:value={min}
						>{#each [1, 10, 20, 50, 100] as n}<option value={n}>{n}</option>{/each}</select
					></label
				>
			</div>
			<label
				>Urutkan peringkat<select class="ml-select" bind:value={sort}
					><option value="mean">Rerata return bersih</option><option value="wins">Win rate</option
					><option value="n">Jumlah kejadian</option></select
				></label
			>
			{#if rows.length}
				<div class="rank">
					{#each rows as r, i}
						<button
							onclick={() => {
								choose(r.kind);
								open = false;
							}}
						>
							<b>{i + 1}. {r.kind}</b>
							<span>Rerata {fmtNum(r.mean, 2)}% · Menang {fmtNum((100 * r.wins) / r.n, 1)}%</span>
							<small>{r.wins} dari {r.n} kejadian positif · {r.stocks} saham</small>
						</button>
					{/each}
				</div>
			{:else}<p>Tidak ada pola yang memenuhi batas. Turunkan minimum kejadian.</p>{/if}
			<p>
				Beli saat buka setelah konfirmasi, jual saat tutup bar ke-{bars}. Biaya total 0,4%. Menang
				berarti return bersih positif, termasuk untuk pola bearish.
			</p>
			<p>
				Hanya kejadian dengan data lengkap. Pola bisa tumpang tindih. Pilih pola untuk melihatnya di
				radar.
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
	small {
		color: var(--fg-muted);
		line-height: 1.5;
	}
	p {
		margin: 6px 0;
	}
	.filters {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
	}
	label {
		display: grid;
		gap: 4px;
		margin-bottom: 6px;
		min-width: 0;
	}
	select {
		width: 100%;
		min-width: 0;
		min-height: 34px;
	}
	.rank {
		max-height: 320px;
		overflow: auto;
	}
	button {
		display: grid;
		width: 100%;
		text-align: left;
		gap: 4px;
		padding: 9px 0;
		border-bottom: 1px solid var(--border);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		color: var(--mint);
	}
	small {
		font-size: inherit;
	}
	@media (max-width: 800px) {
		summary,
		select,
		button {
			min-height: 44px;
		}
	}
</style>
