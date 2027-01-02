<script lang="ts">
	import type { RotationPeriod } from '#lib/types.ts';
	import { fmtDateStr, fmtNum, fmtCompact } from '#lib/format.ts';
	let { periods, day }: { periods: RotationPeriod[]; day: string } = $props();
	let span = $state(5),
		order = $state('relative'),
		filter = $state('');
	const period = $derived(periods.find((p) => p.span === span));
	const phases = ['Memimpin', 'Menguat', 'Melemah', 'Tertinggal'];
	const rows = $derived.by(() => {
		if (!period) return [];
		const { previous, current } = period;
		return period.rows
			.map((row) => {
				const relative = row.current - current;
				const delta = relative - (row.previous - previous);
				const phase = relative >= 0 ? (delta >= 0 ? 0 : 2) : delta >= 0 ? 1 : 3;
				return { ...row, relative, delta, phase };
			})
			.sort((a, b) => {
				if (order === 'flow')
					return (b.flow ?? -Infinity) - (a.flow ?? -Infinity) || a.sector.localeCompare(b.sector);
				return order === 'delta' ? b.delta - a.delta : b.relative - a.relative;
			});
	});
	const max = $derived(Math.max(0.01, ...rows.map((r) => Math.abs(r.relative))));
	const signed = (v: number) => (v > 0 ? '+' : '') + fmtNum(v, 2);
	const money = (v: number | null) =>
		v === null ? '–' : (v > 0 ? '+' : '') + fmtCompact(v).replace('.', ',');
</script>

<section aria-label="Sector Rotation Radar">
	<header>
		<h2>Sector Rotation Radar</h2>
		<label
			>Periode<select class="ml-select" bind:value={span}>
				{#each [5, 10, 20] as n}<option value={n} disabled={!periods.some((p) => p.span === n)}
						>{n} sesi</option
					>{/each}
			</select></label
		>
		<label
			>Urutkan<select class="ml-select" bind:value={order}
				><option value="relative">Kinerja relatif</option><option value="delta"
					>Perubahan momentum</option
				><option value="flow">Net asing</option></select
			></label
		>
	</header>
	{#if period}
		<p>
			{fmtDateStr(period.start)} → {fmtDateStr(period.middle)} → {fmtDateStr(day)} · {period.count} saham
			di {rows.length} sektor
		</p>
		<p>
			Rerata pasar berbobot sama · Sebelumnya <b>{signed(period.previous)}%</b> · Terbaru
			<b>{signed(period.current)}%</b>
		</p>
		<div class="filters">
			<button class="ml-btn" aria-pressed={!filter} onclick={() => (filter = '')}
				>Semua {rows.length}</button
			>
			{#each phases as label, i}
				<button class="ml-btn" aria-pressed={filter === label} onclick={() => (filter = label)}
					>{label} {rows.filter((r) => r.phase === i).length}</button
				>
			{/each}
		</div>
		<div class="row headings">
			<span>Sektor</span><span>Return sektor</span><span>Selisih dari pasar</span><span
				>Momentum</span
			><span>Net asing (Rp)</span>
		</div>
		{#each rows.filter((r) => !filter || phases[r.phase] === filter) as row (row.sector)}
			<article class="row">
				<div>
					<strong>{row.sector}</strong><small>{phases[row.phase]} · {row.count} saham</small>
				</div>
				<div>
					<small class="mobile">Return sektor</small>{signed(row.current)}%<small
						>Sebelumnya {signed(row.previous)}%</small
					>
				</div>
				<div class="relative">
					<small class="mobile">Selisih dari pasar</small><b
						class:up={row.relative > 0}
						class:down={row.relative < 0}>{signed(row.relative)} pp</b
					>
					<div class="track">
						<i
							class:negative={row.relative < 0}
							style:width={(50 * Math.abs(row.relative)) / max + '%'}
						></i>
					</div>
				</div>
				<div><small class="mobile">Momentum</small>{signed(row.delta)} pp</div>
				<div>
					<small class="mobile">Net asing (Rp)</small>{money(row.flow)}<small
						>Sebelumnya {money(row.previous_flow)}</small
					><small>{row.flow_count}/{row.count} saham</small>
				</div>
			</article>
		{:else}<p>Belum ada sektor di fase ini.</p>{/each}
		<details>
			<summary>Cara membaca radar</summary>
			<p>
				Setiap saham dengan sektor dan harga lengkap di kedua periode mendapat bobot sama. Selisih
				dari pasar adalah return sektor dikurangi rerata seluruh saham tersebut. Momentum mengukur
				perubahan selisih itu dalam poin persentase (pp).
			</p>
			<p>
				Memimpin dan melemah berarti kinerja setara atau di atas pasar. Menguat dan tertinggal
				berarti di bawah pasar. Memimpin dan menguat memiliki momentum nol atau positif.
			</p>
			<p>
				Net asing menjumlahkan estimasi beli bersih pada saham dengan data asing lengkap di kedua
				periode. Tanda minus menunjukkan jual bersih. T = triliun, M = miliar, Jt = juta.
			</p>
		</details>
	{:else}<p>Data dua periode lengkap belum tersedia.</p>{/if}
</section>

<style>
	section {
		min-width: 0;
		min-height: 0;
		overflow: auto;
		padding: 14px 18px;
		font-variant-numeric: tabular-nums;
	}
	header,
	.filters,
	label {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	h2 {
		font-size: 18px;
		margin-right: auto;
	}
	small,
	p,
	.headings {
		color: var(--fg-muted);
		font-size: 12px;
		line-height: 1.5;
	}
	p {
		margin: 8px 0;
	}
	small {
		display: block;
	}
	.filters {
		margin: 14px 0;
	}
	button[aria-pressed='true'],
	.up,
	summary {
		color: var(--mint);
	}
	.down {
		color: var(--red, #ff657b);
	}
	.row {
		display: grid;
		grid-template-columns: 1.5fr 1fr 1.25fr 0.85fr 1fr;
		gap: 14px;
		align-items: center;
		border-bottom: 1px solid var(--border);
		padding: 10px 0;
	}
	.track {
		height: 6px;
		background: var(--border);
		position: relative;
		margin: 6px 0;
	}
	.track::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -2px;
		height: 10px;
		width: 1px;
		background: var(--muted);
	}
	i {
		display: block;
		position: absolute;
		left: 50%;
		height: 100%;
		background: var(--mint);
	}
	i.negative {
		left: auto;
		right: 50%;
		background: var(--red, #ff657b);
	}
	summary {
		cursor: pointer;
		padding: 12px 0;
	}
	.mobile {
		display: none;
	}
	@media (max-width: 900px) {
		section {
			padding: 12px;
		}
		.row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
		.row > div:first-child {
			grid-column: 1/-1;
		}
		.headings {
			display: none;
		}
		.mobile {
			display: block;
		}
		h2 {
			width: 100%;
		}
		select,
		button,
		summary {
			min-height: 44px;
			max-width: 100%;
		}
		label {
			min-width: 0;
		}
	}
</style>
