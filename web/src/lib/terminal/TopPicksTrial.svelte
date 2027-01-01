<script lang="ts">
	import { onMount } from 'svelte';
	import { fetcher } from '#lib/api.ts';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import { topPickPaperHref } from '#lib/paper-plan.ts';
	import { chartUrl, percent } from './research.svelte.ts';
	import { pickStatus } from './top-picks.ts';
	import TopPicksJournal from './TopPicksJournal.svelte';

	type Row = {
		code: string;
		day: string;
		buffer: string;
		max_entry: string;
		stop: string;
		target: string;
		status: string;
		net: number | null;
		last_session: string;
		missing_sessions: string[];
		target_timing?: {
			as_of: string;
			samples: number;
			hits: number;
			start?: string;
			median?: string;
			end?: string;
		} | null;
	};
	type Trial = { complete: boolean; market_sessions: string[]; rows: Row[] };

	let trial = $state<Trial>();
	let unavailable = $state(false);
	let buffer = $state('0.375');
	let journal = $state(false);
	const rows = $derived(
		(trial?.rows ?? [])
			.filter((row) => row.buffer === buffer)
			.sort((a, b) => b.day.localeCompare(a.day))
	);

	onMount(() => {
		const request = new AbortController();
		fetcher<Trial>('/api/screener/top-picks-trial', request.signal)
			.then((data) => (trial = data))
			.catch(() => {
				if (!request.signal.aborted) unavailable = true;
			});
		return () => request.abort();
	});
</script>

<div class="trial">
	<h2>Top Picks <span>Uji Coba</span></h2>
	<div class="switcher" aria-label="Tampilan Top Picks" role="group">
		<button class="ml-btn" aria-pressed={!journal} onclick={() => (journal = false)}
			>Pemantauan</button
		>
		<button class="ml-btn" aria-pressed={journal} onclick={() => (journal = true)}
			>Jurnal kinerja</button
		>
	</div>
	{#if journal}
		<TopPicksJournal />
	{:else}
		<p class="text-muted">
			Simulasi 10 sesi dengan target tetap dan dua jarak stop. Kandidat ditetapkan di awal uji.
		</p>
		{#if unavailable}
			<p role="status">Snapshot Top Picks belum bisa dimuat. Buka ulang tab untuk mencoba lagi.</p>
		{:else if !trial}
			<p role="status">Memuat snapshot Top Picks…</p>
		{:else}
			<div class="toolbar">
				<label
					>Jarak stop
					<select class="ml-select" bind:value={buffer}>
						<option value="0.375">0,375 ATR</option>
						<option value="0.250">0,25 ATR</option>
					</select>
				</label>
				<p class="text-muted">
					{trial.complete ? 'Uji selesai' : 'Pemantauan berjalan'} · Data sampai {fmtDateStr(
						trial.market_sessions.at(-1)
					) ?? '—'}
				</p>
			</div>
			{#if rows.some((row) => row.target_timing)}
				<details>
					<summary>Cara baca estimasi target</summary>
					<p>
						Dari penutupan terakhir, kami menguji jarak persentase ke target dan stop pada riwayat
						saham yang sama sebelum sinyal, sepanjang sisa sesi uji. Jika keduanya tersentuh dalam
						satu sesi, stop dihitung lebih dulu.
					</p>
					<p>
						Tanggal tengah dan rentang kuartil hanya memakai periode yang mencapai target lebih
						dulu. Minimal 100 periode dan 20 kejadian diperlukan. Periode bisa tumpang tindih, jadi
						frekuensi historis belum tentu mencerminkan peluang saat ini.
					</p>
				</details>
			{/if}
			{#each rows as row (`${row.day}/${row.code}`)}
				{@const paperHref = topPickPaperHref(row)}
				<article>
					<div class="ticker">
						<a class="mint" href={chartUrl(row.code)}>
							<TickerLogo code={row.code} size={27} loading="lazy" />
							{row.code}
						</a>
						<small class="text-muted">Sinyal {fmtDateStr(row.day)}</small>
					</div>
					<dl>
						<div>
							<dt>Batas masuk</dt>
							<dd>{fmtNum(Number(row.max_entry))}</dd>
						</div>
						<div>
							<dt>Stop</dt>
							<dd>{fmtNum(Number(row.stop))}</dd>
						</div>
						<div>
							<dt>Target</dt>
							<dd>{fmtNum(Number(row.target))}</dd>
						</div>
					</dl>
					<div class="outcome">
						<span>{pickStatus(row.status)}</span>
						{#if row.net !== null}<strong>{percent(row.net * 100)} bersih</strong>{/if}
						{#if paperHref}
							<a class="ml-btn simulate" href={paperHref} aria-label={`Simulasikan ${row.code}`}>
								Simulasikan
							</a>
						{/if}
					</div>
					{#if row.status === 'filled_waiting_for_sessions'}
						{@const timing = row.target_timing}
						<div class="timing">
							{#if timing?.median}
								<span
									>Jika target tercapai, estimasi <b>{fmtDateStr(timing.median)}</b> (median)</span
								>
								{#if timing.start !== timing.end}
									<span>Rentang tengah {fmtDateStr(timing.start)} – {fmtDateStr(timing.end)}</span>
								{/if}
							{:else}
								<span
									>{timing
										? 'Sampel belum cukup untuk estimasi tanggal'
										: 'Estimasi tanggal belum tersedia'}</span
								>
							{/if}
							{#if timing && timing.samples > 0}
								<span
									>Target lebih dulu pada {timing.hits} dari {timing.samples} periode ({fmtNum(
										(100 * timing.hits) / timing.samples,
										2
									)}%)</span
								>
							{/if}
						</div>
					{/if}
				</article>
			{:else}
				<p role="status">Belum ada kandidat untuk varian ini.</p>
			{/each}
		{/if}
	{/if}
</div>

<style>
	.trial {
		min-height: 0;
		overflow: auto;
		padding: 15px;
	}
	.switcher {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 10px 0;
	}
	.switcher button {
		min-height: 44px;
	}
	summary {
		cursor: pointer;
		color: var(--mint);
		margin-bottom: 10px;
	}
	.timing {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		color: var(--muted);
		font-size: 0.8125rem;
	}
	.timing b {
		color: var(--fg);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 9px;
		margin: 0 0 6px;
		font-size: 1.1rem;
	}
	h2 span {
		border: 1px solid var(--border);
		border-radius: 4px;
		padding: 2px 6px;
		color: var(--muted);
		font-size: 0.75rem;
	}
	p {
		margin: 0 0 10px;
	}
	.toolbar,
	label {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
	}
	.toolbar {
		margin: 12px 0;
		justify-content: space-between;
	}
	.toolbar p {
		margin: 0;
	}
	article {
		display: grid;
		grid-template-columns: minmax(105px, 1fr) minmax(210px, 2fr) minmax(150px, 1fr);
		gap: 12px;
		align-items: center;
		padding: 10px 0;
		border-top: 1px solid var(--border);
	}
	.ticker,
	.outcome {
		display: grid;
		gap: 4px;
	}
	.ticker a {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 700;
		width: fit-content;
	}
	.simulate {
		justify-self: start;
		min-height: 44px;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin: 0;
	}
	dt {
		color: var(--muted);
		font-size: 0.75rem;
	}
	dd {
		margin: 3px 0 0;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 680px) {
		article {
			grid-template-columns: minmax(0, 1fr);
			gap: 8px;
		}
	}
</style>
