<script lang="ts">
	import { onMount } from 'svelte';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import { fetcher } from '#lib/api.ts';
	import { fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import { chartUrl, percent } from './research.svelte.ts';
	import { pickStatus } from './top-picks.ts';

	type Row = {
		code: string;
		buffer: string;
		status: string;
		net: number | null;
		stop: string;
		target: string;
		max_entry: string;
		last_session: string;
	};
	type Cohort = { day: string; through: string | null; rows: Row[] };
	let cohorts = $state<Cohort[]>();
	let error = $state(false);
	let selected = $state('');
	let buffer = $state('0.375');
	let request: AbortController | undefined;
	const cohort = $derived(cohorts?.find(({ day }) => day === selected));
	const rows = $derived(cohort?.rows.filter((row) => row.buffer === buffer) ?? []);
	const closed = $derived(
		rows.filter((row) => typeof row.net === 'number' && Number.isFinite(row.net))
	);
	const mean = $derived(
		closed.length ? closed.reduce((sum, row) => sum + (row.net ?? 0), 0) / closed.length : null
	);
	const count = (status: string) => rows.filter((row) => row.status === status).length;

	async function load() {
		request?.abort();
		const current = new AbortController();
		request = current;
		error = false;
		try {
			const data = await fetcher<{ cohorts: Cohort[] }>(
				'/api/screener/top-picks-journal',
				current.signal
			);
			cohorts = data.cohorts;
			if (!data.cohorts.some(({ day }) => day === selected)) {
				selected = data.cohorts[0]?.day ?? '';
			}
		} catch {
			if (!current.signal.aborted) error = true;
		}
	}
	onMount(() => {
		void load();
		return () => request?.abort();
	});
</script>

{#if error}
	<p role="alert">Jurnal Top Picks gagal dimuat.</p>
	<button class="ml-btn" onclick={load}>Coba lagi</button>
{:else if !cohorts}
	<p role="status">Memuat jurnal Top Picks…</p>
{:else if !cohorts.length}
	<p role="status">Belum ada snapshot Top Picks yang tersimpan.</p>
{:else}
	<div class="filters">
		<label
			>Tanggal sinyal
			<select class="ml-select" bind:value={selected}>
				{#each cohorts as item (item.day)}
					<option value={item.day}>{fmtDateStr(item.day)}</option>
				{/each}
			</select>
		</label>
		<label
			>Varian stop jurnal
			<select class="ml-select" bind:value={buffer}>
				<option value="0.375">0,375 ATR</option>
				<option value="0.250">0,25 ATR</option>
			</select>
		</label>
		{#if cohort?.through}<p class="text-muted">Data sampai {fmtDateStr(cohort.through)}</p>{/if}
	</div>
	{#if rows.length}
		<dl class="summary">
			<div>
				<dt>Sinyal</dt>
				<dd>{rows.length}</dd>
			</div>
			<div>
				<dt>Di luar batas masuk</dt>
				<dd>{count('outside_entry')}</dd>
			</div>
			<div>
				<dt>Masih dipantau</dt>
				<dd>{count('filled_waiting_for_sessions')}</dd>
			</div>
			<div>
				<dt>Transaksi selesai</dt>
				<dd>{closed.length}</dd>
			</div>
			<div>
				<dt>Return bersih rata-rata</dt>
				<dd>{mean === null ? 'Belum tersedia' : percent(mean * 100)}</dd>
			</div>
		</dl>
		<p class="text-muted">
			{count('target')} target · {count('stop')} stop · {count('horizon')} keluar di akhir horizon. Return
			rata-rata dihitung dari transaksi yang sudah selesai.
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the wide table.) -->
		<div class="table-wrap" role="region" aria-label="Hasil per saham" tabindex="0">
			<table aria-label="Jurnal Top Picks">
				<thead>
					<tr
						><th>Saham</th><th>Batas masuk</th><th>Stop</th><th>Target</th><th>Hasil</th><th
							>Return bersih</th
						><th>Sesi terakhir uji</th></tr
					>
				</thead>
				<tbody>
					{#each rows as row (row.code)}
						<tr>
							<th scope="row"
								><a class="mint" href={chartUrl(row.code)}
									><TickerLogo code={row.code} size={24} loading="lazy" />{row.code}</a
								></th
							>
							<td>{fmtNum(Number(row.max_entry))}</td>
							<td>{fmtNum(Number(row.stop))}</td>
							<td>{fmtNum(Number(row.target))}</td>
							<td>{pickStatus(row.status)}</td>
							<td class={trendClass(row.net)}>{row.net == null ? '—' : percent(row.net * 100)}</td>
							<td>{fmtDateStr(row.last_session) ?? '—'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p role="status">Tidak ada kandidat untuk varian dan tanggal ini.</p>
	{/if}
{/if}

<style>
	.filters,
	.summary {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 16px;
		align-items: center;
	}
	.filters label {
		display: grid;
		gap: 4px;
		font-size: 0.85rem;
	}
	.filters select,
	button {
		min-height: 44px;
	}
	.filters p {
		margin: 0;
	}
	.summary {
		margin: 14px 0 8px;
		padding: 12px 0;
		border-block: 1px solid var(--border);
		align-items: start;
	}
	dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	dd {
		margin: 2px 0 0;
		font-weight: 650;
	}
	.table-wrap {
		max-width: 100%;
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		text-align: left;
		font-size: 0.85rem;
	}
	th,
	td {
		padding: 8px;
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
	}
	thead {
		color: var(--muted);
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 32px;
	}
</style>
