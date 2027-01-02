<script lang="ts">
	import type { ResearchStock } from '#lib/types.ts';
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { chartUrl } from './research.svelte.ts';
	type Period = {
		span: number;
		start: string;
		ihsg: number | null;
		returns: Record<string, number>;
	};
	let { stocks, day }: { stocks: ResearchStock[]; day: string } = $props();
	const query = createQuery<{ date: string; periods: Period[] }>(
		() => '/api/screener/relative-strength?date=' + day
	);
	const periods = $derived(query.data?.periods ?? []);
	let span = $state(20),
		sector = $state(''),
		search = $state(''),
		sort = $state('market'),
		both = $state(false),
		offset = $state(0);
	const period = $derived(periods.find((p) => p.span === span) ?? periods[0]);
	const size = 20;
	const signed = (v: number | null, unit: string) =>
		v === null ? '–' : (v > 0 ? '+' : '') + fmtNum(v, 2) + unit;
	const board = $derived.by(() => {
		const groups = new Map<string, { total: number; n: number }>();
		const eligible = [];
		if (period) {
			for (const stock of stocks) {
				const value = period.returns[stock.code];
				if (!Number.isFinite(value)) continue;
				const name = stock.sector?.trim() || '';
				if (name) {
					const group = groups.get(name) ?? { total: 0, n: 0 };
					group.total += value;
					group.n++;
					groups.set(name, group);
				}
				eligible.push({ code: stock.code, name: stock.name, sector: name, value });
			}
		}
		const benchmark = period?.ihsg;
		const rows = eligible.map((row) => {
			const group = groups.get(row.sector);
			const market = benchmark == null ? null : row.value - benchmark;
			const peers = group && group.n > 1 ? row.value - group.total / group.n : null;
			return { ...row, market, peers };
		});
		rows.sort(
			(a, b) =>
				(sort === 'sector' ? (b.peers ?? -Infinity) - (a.peers ?? -Infinity) : 0) ||
				b.value - a.value ||
				a.code.localeCompare(b.code)
		);
		return {
			sectors: [...groups.keys()].sort(),
			rows: rows.map((row, i) => ({ ...row, rank: i + 1 }))
		};
	});
	const matching = $derived(
		board.rows.filter(
			(row) =>
				(!sector || sector === row.sector) &&
				(!both || ((row.market ?? 0) > 0 && (row.peers ?? 0) > 0)) &&
				(row.code + ' ' + row.name).toUpperCase().includes(search.trim().toUpperCase())
		)
	);
	const start = $derived(offset < matching.length ? offset : 0);
	const end = $derived(Math.min(start + size, matching.length));
</script>

<section aria-label="Relative Strength Ranking">
	<header>
		<h2>Relative Strength Ranking</h2>
		<label
			>Periode<select
				class="ml-select"
				value={period?.span}
				onchange={(e) => {
					span = Number(e.currentTarget.value);
					offset = 0;
					sector = '';
					both = false;
				}}
			>
				{#each periods as p}<option value={p.span}>{p.span} sesi</option>{/each}
			</select></label
		>
		<label
			>Urutkan<select class="ml-select" bind:value={sort} onchange={() => (offset = 0)}>
				<option value="market">Return saham</option><option value="sector"
					>Selisih dari sektor</option
				>
			</select></label
		>
	</header>
	{#if query.error || (query.data && query.data.date !== day)}
		<p>
			Data peringkat belum tersedia. <button class="ml-btn" onclick={() => query.mutate()}
				>Coba lagi</button
			>
		</p>
	{:else if !query.data}<p role="status">Memuat data harga…</p>
	{:else if !period}<p>Belum ada riwayat yang cukup.</p>
	{:else}
		<p>
			{fmtDateStr(period.start)} – {fmtDateStr(day)} · {board.rows.length} saham dengan data lengkap ·
			IHSG <b>{signed(period.ihsg, '%')}</b>
		</p>
		{#if period.ihsg === null}<p>Harga IHSG pada awal atau akhir periode belum tersedia.</p>{/if}
		<div class="filters">
			<label
				>Sektor<select class="ml-select" bind:value={sector} onchange={() => (offset = 0)}
					><option value="">Semua sektor</option>{#each board.sectors as name}<option>{name}</option
						>{/each}</select
				></label
			>
			<label
				>Cari saham<input
					type="search"
					class="ml-input"
					placeholder="Kode atau emiten"
					bind:value={search}
					oninput={() => (offset = 0)}
				/></label
			>
			<label
				><input
					type="checkbox"
					disabled={period.ihsg === null}
					bind:checked={both}
					onchange={() => (offset = 0)}
				/>Unggul atas IHSG dan sektor</label
			>
		</div>
		<p>
			Selisih dalam poin persentase (pp) dihitung dari return saham dikurangi return IHSG atau
			rerata berbobot sama di sektornya. Perbandingan sektor perlu minimal dua saham. Peringkat
			tetap mengacu pada seluruh sampel saat difilter.
		</p>
		<div class="paging">
			<span>{matching.length ? start + 1 : 0}–{end} dari {matching.length} saham</span>
			<button class="ml-btn" disabled={!start} onclick={() => (offset = start - size)}
				>Sebelumnya</button
			>
			<button class="ml-btn" disabled={end >= matching.length} onclick={() => (offset = end)}
				>Berikutnya</button
			>
		</div>
		<div class="row headings">
			<span>#</span><span>Saham</span><span>Return</span><span>vs IHSG</span><span>vs sektor</span>
		</div>
		{#each matching.slice(start, end) as row (row.code)}
			<a class="row" href={chartUrl(row.code)}>
				<span>{row.rank}</span>
				<span class="issuer"
					><TickerLogo code={row.code} size={26} loading="lazy" /><span
						><b>{row.code}</b><small>{row.sector || 'Tanpa sektor'}</small></span
					></span
				>
				<span><small class="mobile">Return</small>{signed(row.value, '%')}</span>
				<span class:up={(row.market ?? 0) > 0} class:down={(row.market ?? 0) < 0}
					><small class="mobile">vs IHSG</small>{signed(row.market, ' pp')}</span
				>
				<span class:up={(row.peers ?? 0) > 0} class:down={(row.peers ?? 0) < 0}
					><small class="mobile">vs sektor</small>{signed(row.peers, ' pp')}</span
				>
			</a>
		{:else}<p>Tidak ada saham yang sesuai dengan filter.</p>{/each}
	{/if}
</section>

<style>
	section {
		min-height: 0;
		min-width: 0;
		overflow: auto;
		padding: 14px 18px;
		font-variant-numeric: tabular-nums;
	}
	header,
	.filters,
	.paging,
	.issuer,
	label {
		display: flex;
		align-items: center;
		gap: 9px;
		flex-wrap: wrap;
	}
	.paging {
		margin: 10px 0;
	}
	.paging span,
	h2 {
		margin-right: auto;
	}
	h2 {
		font-size: 18px;
	}
	p,
	small,
	.headings {
		color: var(--fg-muted);
		line-height: 1.5;
		font-size: 12px;
	}
	small {
		display: block;
	}
	p {
		margin: 10px 0;
	}
	.row {
		display: grid;
		grid-template-columns: 44px 2fr 1fr 1fr 1fr;
		align-items: center;
		gap: 10px;
		padding: 8px 4px;
		border-bottom: 1px solid var(--border);
	}
	.row > :nth-child(n + 3) {
		text-align: right;
	}
	.issuer {
		flex-wrap: nowrap;
	}
	.up,
	.issuer b {
		color: var(--mint);
	}
	.down {
		color: var(--red, #ff657b);
	}
	a:hover,
	a:focus-visible {
		background: var(--border);
	}
	.mobile {
		display: none;
	}
	@media (max-width: 760px) {
		section {
			padding: 10px;
		}
		h2 {
			width: 100%;
		}
		label {
			min-width: 0;
		}
		select,
		button,
		input[type='search'] {
			max-width: 100%;
			min-height: 44px;
		}
		.row {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 6px;
			font-size: 12px;
		}
		.row > :first-child {
			grid-row: 1;
			grid-column: 3;
			text-align: right;
		}
		.issuer {
			grid-row: 1;
			grid-column: 1/3;
		}
		.row > :nth-child(n + 3) {
			text-align: left;
		}
		.headings {
			display: none;
		}
		.mobile {
			display: block;
		}
	}
</style>
