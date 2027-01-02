<script lang="ts">
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import { chartUrl } from './research.svelte.ts';
	import { patternSlug } from './patternOptions.ts';

	type Stage = 'breakout' | 'candidate';
	type Horizon = '1' | '5' | '10';
	type Stats = { n: number; win: number; mean: number; mfe: number; mae: number };
	type Sample = {
		code: string;
		kind: string;
		day: string;
		stage: Stage;
		side: 'up' | 'down';
		metrics: Partial<Record<Horizon, [number, number, number]>>;
	};
	type Cohort = {
		rows: {
			kind: string;
			stage: Stage;
			alerts: number;
			periods: Partial<Record<Horizon, Stats>>;
			false_n: number;
			false_pct: number | null;
		}[];
		recent: Sample[];
	};
	type Snapshot = { date: string; start: string; watchlist: Cohort; market: Cohort };

	let scope = $state<'watchlist' | 'market'>('watchlist');
	let stage = $state<Stage>('breakout');
	let horizon = $state<Horizon>('5');
	const query = createQuery<Snapshot | null>(() => '/api/watchlist/alert-performance', {
		revalidateOnFocus: false,
		shouldRetryOnError: false
	});
	const cohort = $derived(query.data?.[scope]);
	const rows = $derived(cohort?.rows.filter((row) => row.stage === stage) ?? []);
	const recent = $derived(cohort?.recent.filter((row) => row.stage === stage) ?? []);
	const pct = (value?: number | null) => (value == null ? '—' : fmtNum(value, 2) + '%');
</script>

<section class="mt-3 border-t border-border pt-3" aria-label="Kinerja alert pola">
	<h3 class="font-semibold">Kinerja alert pola</h3>
	{#if query.isLoading}
		<p class="text-muted mt-2" role="status">Memuat kinerja alert…</p>
	{:else if query.error}
		<p class="mt-2" role="status">
			Kinerja alert gagal dimuat.
			<button class="ml-btn" onclick={() => void query.mutate()}>Coba lagi</button>
		</p>
	{:else if !query.data}
		<p class="text-muted mt-2">Ringkasan tersedia setelah pemrosesan data penutupan.</p>
	{:else}
		<p class="text-muted mt-2">
			{fmtDateStr(query.data.start)} – {fmtDateStr(query.data.date)} · Data EOD
		</p>
		<div class="mt-2 flex flex-wrap gap-2">
			<select class="ml-select" bind:value={scope} aria-label="Cakupan kinerja alert">
				<option value="watchlist">Watchlist</option>
				<option value="market">Seluruh saham Screener</option>
			</select>
			<select class="ml-select" bind:value={stage} aria-label="Tahap alert">
				<option value="breakout">Breakout</option>
				<option value="candidate">Kandidat</option>
			</select>
			<select class="ml-select" bind:value={horizon} aria-label="Periode kinerja alert">
				<option value="1">H+1</option>
				<option value="5">H+5</option>
				<option value="10">H+10</option>
			</select>
		</div>
		<p class="text-muted mt-2 leading-relaxed">
			Return diukur searah sinyal dari penutupan saat alert, tanpa biaya. H+ dihitung dalam sesi
			bursa. Win rate menghitung return positif. Sampel hanya mencakup periode dengan data lengkap.
			Avg MFE dan MAE menunjukkan rata-rata pergerakan terbaik dan terburuk.
			{#if stage === 'breakout'}
				Breakout gagal memakai status gagal detektor dalam 10 sesi, dengan sampel H+10 lengkap.
			{:else}
				Kandidat hanya dihitung jika sudah punya arah saat deteksi.
			{/if}
		</p>
		{#if rows.length}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (Allow keyboard scrolling on narrow screens.) -->
			<div
				class="mt-2 max-w-full overflow-x-auto"
				tabindex="0"
				role="region"
				aria-label="Tabel ringkasan pola"
			>
				<table class="w-full whitespace-nowrap text-left">
					<thead class="text-muted">
						<tr>
							<th scope="col">Pola</th>
							<th scope="col">Sampel / Alert</th>
							<th scope="col">Win rate</th>
							<th scope="col">Avg return</th>
							<th scope="col">Avg MFE</th>
							<th scope="col">Avg MAE</th>
							{#if stage === 'breakout'}<th scope="col">Gagal H+10</th>{/if}
						</tr>
					</thead>
					<tbody>
						{#each rows as row (row.kind)}
							{@const stats = row.periods[horizon]}
							<tr>
								<th scope="row">{row.kind}</th>
								<td>{stats?.n ?? 0} / {row.alerts}</td>
								<td>{pct(stats?.win)}</td>
								<td>{pct(stats?.mean)}</td>
								<td>{pct(stats?.mfe)}</td>
								<td>{pct(stats?.mae)}</td>
								{#if stage === 'breakout'}
									<td>{pct(row.false_pct)}{row.false_n ? ' · n=' + row.false_n : ''}</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-muted mt-2">Belum ada alert yang sesuai dengan filter ini.</p>
		{/if}
		{#if recent.length}
			<details class="mt-3">
				<summary class="cursor-pointer">Return alert terbaru</summary>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (Allow keyboard scrolling on narrow screens.) -->
				<div
					class="mt-2 max-w-full overflow-x-auto"
					tabindex="0"
					role="region"
					aria-label="Tabel return alert terbaru"
				>
					<table class="w-full whitespace-nowrap text-left">
						<thead class="text-muted">
							<tr>
								<th scope="col">Saham</th><th scope="col">Pola</th><th scope="col">Sesi</th>
								<th scope="col">H+1</th><th scope="col">H+5</th><th scope="col">H+10</th>
							</tr>
						</thead>
						<tbody>
							{#each recent as row (row.code + row.kind + row.day)}
								<tr>
									<th scope="row"
										><a
											class="text-up hover:underline"
											href={chartUrl(row.code) + '?pattern=' + patternSlug(row.kind)}>{row.code}</a
										></th
									>
									<td>{row.kind} · {row.side === 'up' ? 'Naik' : 'Turun'}</td>
									<td>{fmtDateStr(row.day)}</td>
									<td>{pct(row.metrics['1']?.[0])}</td>
									<td>{pct(row.metrics['5']?.[0])}</td>
									<td>{pct(row.metrics['10']?.[0])}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}
	{/if}
</section>

<style>
	th,
	td {
		padding: 8px 12px 8px 0;
		border-bottom: 1px solid var(--border);
	}
	@media (max-width: 640px) {
		select {
			min-height: 44px;
		}
	}
</style>
