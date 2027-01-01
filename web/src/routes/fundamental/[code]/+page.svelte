<script lang="ts">
	import { page } from '$app/state';
	import { fmtDateStr, fmtNum, moneyUnit, trendClass } from '#lib/format.ts';
	import { fundamentalChange } from '#lib/fundamental-change.ts';
	import { createQuery } from '#lib/query.svelte.ts';
	import type { FinancialHistory, FinancialFiling } from '#lib/types.ts';

	const code = $derived(page.params.code?.toUpperCase() ?? '');
	const valid = $derived(/^[A-Z0-9]{4}$/.test(code));
	const query = createQuery<FinancialHistory>(() =>
		valid ? '/api/stocks/' + encodeURIComponent(code) + '/fundamentals' : null
	);
	const scopes = { consolidated: 'Konsolidasian', standalone: 'Entitas induk' } as const;
	const kind = { annual: 'Q4', q1: 'Q1', h1: 'Q2', '9m': 'Q3' } as const;
	const audit = {
		audited: 'Diaudit',
		reviewed: 'Ditelaah',
		unaudited: 'Tidak diaudit',
		unknown: 'Status audit belum diketahui'
	} as const;
	const publicationDay = new Intl.DateTimeFormat('id-ID', {
		timeZone: 'Asia/Jakarta',
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
	const publicationTime = new Intl.DateTimeFormat('id-ID', {
		timeZone: 'Asia/Jakarta',
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
	const flowPeriod = { annual: '12 bulan', q1: '3 bulan', h1: '6 bulan', '9m': '9 bulan' } as const;
	const summaryMetrics = [
		['total_assets', 'Total aset'],
		['total_equity', 'Total ekuitas'],
		['net_income_attributable_to_parent', 'Laba bersih pemilik induk'],
		['operating_cash_flow', 'Arus kas operasi']
	] as const;
	const groups = [
		{
			label: 'Posisi keuangan',
			metrics: [
				['total_assets', 'Total aset'],
				['total_liabilities', 'Total liabilitas'],
				['temporary_syirkah_deposits', 'Dana syirkah temporer'],
				['total_equity', 'Total ekuitas'],
				['cash_and_cash_equivalents', 'Kas dan setara kas']
			]
		},
		{
			label: 'Laba rugi',
			metrics: [
				['revenue', 'Pendapatan'],
				['interest_and_sharia_income', 'Pendapatan bunga dan syariah'],
				['net_interest_and_sharia_income', 'Pendapatan bunga dan syariah bersih'],
				['gross_profit', 'Laba kotor'],
				['operating_income', 'Laba operasi'],
				['net_income', 'Laba bersih konsolidasian'],
				['net_income_attributable_to_parent', 'Laba bersih pemilik induk']
			]
		},
		{
			label: 'Arus kas',
			metrics: [
				['operating_cash_flow', 'Arus kas operasi'],
				['investing_cash_flow', 'Arus kas investasi'],
				['financing_cash_flow', 'Arus kas pendanaan'],
				['capital_expenditure', 'Perolehan aset tetap']
			]
		}
	];

	let view = $state<'annual' | 'quarter'>('annual');
	let preferredScope = $state<keyof typeof scopes>('consolidated');
	const filings = $derived(query.data?.code === code ? query.data.filings : []);
	const availableScopes = $derived(Array.from(new Set(filings.map((row) => row.scope))));
	const scope = $derived(
		availableScopes.includes(preferredScope) ? preferredScope : availableScopes[0]
	);
	const scoped = $derived(filings.filter((row) => row.scope === scope));
	const latest = $derived(scoped[0]);
	const comparison = $derived(latest ? fundamentalChange(latest, scoped) : null);
	const columns = $derived(
		(view === 'annual' ? scoped.filter((row) => row.period_kind === 'annual') : scoped)
			.slice(0, view === 'annual' ? 5 : 8)
			.reverse()
	);

	function label(report: FinancialFiling) {
		const year = report.period_end.slice(0, 4);
		return view === 'annual' ? year : kind[report.period_kind] + ' ' + year;
	}

	function amount(value: string | undefined, currency: string) {
		if (value == null) return '–';
		return fmtNum(Number(value) / moneyUnit(currency).divisor, 2);
	}

	function publication(report: FinancialFiling) {
		const value = new Date(report.published_at);
		return report.publication_precision === 'date'
			? publicationDay.format(value)
			: publicationTime.format(value) + ' WIB';
	}

	function comparisonAmount(value: number | null) {
		if (value === null) return 'Data belum tersedia';
		const unit = moneyUnit(latest.currency);
		return `${fmtNum(value / unit.divisor, 2)} ${unit.name} ${latest.currency}`;
	}
</script>

<svelte:head><title>{code} · Fundamental · Market Labs</title></svelte:head>

<main class="fundamentals">
	<header class="intro">
		<div>
			<h1>Fundamental {code}</h1>
			<p>Laporan keuangan dan dokumen sumber</p>
		</div>
		{#if valid}<a class="ml-btn" href={'/chart/' + code}>Buka chart</a>{/if}
	</header>

	{#if !valid}
		<p role="alert" class="ml-empty">Kode emiten tidak valid.</p>
	{:else if query.error && !filings.length}
		<div role="alert" class="ml-empty">
			<p>Histori laporan gagal dimuat.</p>
			<button class="ml-btn" onclick={() => void query.mutate()}>Coba lagi</button>
		</div>
	{:else if !query.data || query.data.code !== code}
		<p role="status" class="ml-empty">Memuat laporan keuangan…</p>
	{:else if !latest}
		<p class="ml-empty">Belum ada laporan keuangan tersimpan untuk {code}.</p>
	{:else}
		<section aria-labelledby="latest-title" class="latest">
			<div class="section-heading">
				<div>
					<h2 id="latest-title">Laporan terbaru</h2>
					<p>
						{fmtDateStr(latest.period_end)} · {scopes[latest.scope]} · {audit[latest.audit_status]}
					</p>
				</div>
				<a href={latest.source_url} target="_blank" rel="noreferrer">Buka dokumen sumber</a>
			</div>
			<dl>
				{#each summaryMetrics as [metric, name] (metric)}
					{#if latest.facts[metric] != null}
						<div>
							<dt>{name}</dt>
							<dd>
								{amount(latest.facts[metric], latest.currency)}
								<small>{moneyUnit(latest.currency).name} {latest.currency}</small>
							</dd>
						</div>
					{/if}
				{/each}
			</dl>
			<p class="note">
				Laba dan arus kas mencakup {flowPeriod[latest.period_kind]} hingga akhir periode.
			</p>
		</section>

		{#if comparison}
			<section aria-labelledby="fundamental-change-title" class="latest change">
				<h2 id="fundamental-change-title">Perubahan Fundamental</h2>
				<p class="note">
					Perbandingan {flowPeriod[latest.period_kind]} untuk cakupan {scopes[latest.scope]}.
				</p>
				<div class="change-grid change-sources">
					<div>
						<strong>Periode terbaru · {fmtDateStr(latest.period_end)}</strong>
						<p>Terbit {publication(latest)}</p>
						<a href={latest.source_url} target="_blank" rel="noreferrer">Laporan terbaru</a>
					</div>
					{#if comparison.previous}
						<div>
							<strong>Setahun sebelumnya · {fmtDateStr(comparison.previous.period_end)}</strong>
							<p>Terbit {publication(comparison.previous)}</p>
							<a href={comparison.previous.source_url} target="_blank" rel="noreferrer"
								>Laporan pembanding</a
							>
						</div>
					{:else}
						<p>Belum ada laporan pembanding dengan periode, cakupan, dan mata uang yang sepadan.</p>
					{/if}
				</div>
				<div class="change-grid">
					{#each comparison.changes as metric (metric.metric)}
						<div class="change-metric">
							<h3>{metric.label}</h3>
							<dl>
								<div>
									<dt>Terbaru</dt>
									<dd>{comparisonAmount(metric.current)}</dd>
								</div>
								{#if comparison.previous}<div>
										<dt>Setahun sebelumnya</dt>
										<dd>{comparisonAmount(metric.prior)}</dd>
									</div>{/if}
							</dl>
							{#if metric.difference !== null}
								<p class={trendClass(metric.difference)}>
									Perubahan {metric.difference > 0 ? '+' : ''}{comparisonAmount(
										metric.difference
									)}{metric.percent !== null
										? ` (${metric.percent > 0 ? '+' : ''}${fmtNum(metric.percent, 2)}%)`
										: ''}
								</p>
								{#if metric.percent === null}<p class="note">
										Persentase tidak dihitung karena nilai pembanding nol atau negatif.
									</p>{/if}
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<section aria-labelledby="history-title" class="history">
			<div class="section-heading">
				<div>
					<h2 id="history-title">Histori laporan</h2>
					<p>
						Angka dibulatkan ke dua desimal, triliun untuk IDR dan juta untuk mata uang lain. Tanda “–”
						berarti data tidak tersedia.
					</p>
				</div>
				{#if availableScopes.length > 1}
					<label
						>Cakupan
						<select
							class="ml-select"
							value={scope}
							onchange={(event) => {
								const selected = event.currentTarget.value;
								if (selected === 'consolidated' || selected === 'standalone')
									preferredScope = selected;
							}}
						>
							{#each availableScopes as option (option)}<option value={option}
									>{scopes[option]}</option
								>{/each}
						</select>
					</label>
				{/if}
			</div>
			<div class="ml-tabs" role="group" aria-label="Rentang histori">
				<button aria-pressed={view === 'annual'} onclick={() => (view = 'annual')}>Tahunan</button>
				<button aria-pressed={view === 'quarter'} onclick={() => (view = 'quarter')}
					>Kuartalan</button
				>
			</div>
			{#if view === 'quarter'}
				<p class="note">
					Laba dan arus kas dihitung sejak awal tahun buku. Q4 memakai laporan setahun penuh.
				</p>
			{/if}
			{#if columns.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (Tabel yang meluber perlu bisa digulir dengan keyboard) -->
				<div class="scroll" role="region" aria-label="Tabel histori laporan keuangan" tabindex="0">
					<table>
						<thead>
							<tr>
								<th scope="col">Pos laporan</th>
								{#each columns as report (report.id)}
									<th scope="col">
										<span>{label(report)}</span>
										<small>{report.currency} · {flowPeriod[report.period_kind]}</small>
									</th>
								{/each}
							</tr>
						</thead>
						{#each groups as group (group.label)}
							<tbody>
								<tr class="group"
									><th scope="rowgroup" colspan={columns.length + 1}>{group.label}</th></tr
								>
								{#each group.metrics as [metric, name] (metric)}
									{#if columns.some((report) => report.facts[metric] != null)}
										<tr>
											<th scope="row">{name}</th>
											{#each columns as report (report.id)}
												<td>{amount(report.facts[metric], report.currency)}</td>
											{/each}
										</tr>
									{/if}
								{/each}
							</tbody>
						{/each}
						<tfoot>
							<tr>
								<th scope="row">Dokumen sumber</th>
								{#each columns as report (report.id)}
									<td>
										<a
											href={report.source_url}
											target="_blank"
											rel="noreferrer"
											aria-label={'Buka laporan ' + label(report)}>Laporan</a
										>
										<small>{publication(report)}</small>
										<small>{audit[report.audit_status]}</small>
									</td>
								{/each}
							</tr>
						</tfoot>
					</table>
				</div>
			{:else}
				<p class="ml-empty">Belum ada laporan pada rentang ini.</p>
			{/if}
		</section>
	{/if}
</main>

<style>
	.fundamentals {
		margin-inline: auto;
		padding-block: 0.75rem 1.5rem;
		max-width: 90rem;
	}
	.intro,
	.section-heading {
		display: flex;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
	}
	.intro {
		padding-block: 0.5rem 1.15rem;
		align-items: center;
	}
	.fundamentals .intro h1 {
		margin: 0;
		font-size: clamp(1.5rem, 4vw, 2.15rem);
	}
	p {
		margin: 0.25rem 0 0;
		color: var(--fg-muted);
	}
	h2 {
		margin: 0;
		font-size: 1.12rem;
	}
	a:not(.ml-btn) {
		color: var(--mint);
		text-decoration: underline;
		text-underline-offset: 0.18em;
	}
	.latest,
	.history {
		border: 1px solid var(--border);
		background: var(--bg-card);
		border-radius: var(--r);
	}
	.latest {
		padding: 1rem;
		margin-bottom: 1rem;
	}
	.latest dl {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
		margin: 1rem 0 0.55rem;
	}
	.change-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
		gap: 12px;
		margin-top: 12px;
	}
	.change-metric {
		border-top: 1px solid var(--border);
		padding-top: 10px;
	}
	.change-metric h3 {
		font-size: 0.95rem;
		font-weight: 650;
	}
	.change-metric dl {
		grid-template-columns: minmax(0, 1fr);
		gap: 6px;
		margin: 8px 0;
	}
	.change-metric dd {
		font-size: 1rem;
		overflow-wrap: anywhere;
	}
	dt {
		color: var(--fg-muted);
		font-size: 0.83rem;
	}
	dd {
		margin: 0.2rem 0 0;
		font-size: 1.18rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	dd small {
		font-size: 0.72rem;
		font-weight: 500;
	}
	.history .section-heading {
		padding: 1rem;
	}
	.history .ml-tabs,
	.history > .note {
		margin: 0 1rem 0.75rem;
	}
	.ml-tabs button[aria-pressed='true'] {
		color: var(--mint);
		background: var(--wash);
	}
	.note {
		font-size: 0.8rem;
	}
	.scroll {
		overflow-x: auto;
		max-width: 100%;
	}
	table {
		border-spacing: 0;
		width: 100%;
		font-size: 0.83rem;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0.55rem 0.75rem;
		text-align: right;
		white-space: nowrap;
		border-top: 1px solid var(--border);
	}
	tr > :first-child {
		text-align: left;
	}
	th[scope='row'],
	thead th:first-child {
		position: sticky;
		left: 0;
		background: var(--bg-card);
		min-width: 9rem;
		white-space: normal;
	}
	tbody th[scope='row'] {
		font-weight: 500;
	}
	td {
		min-width: 6.3rem;
	}
	thead th,
	.group th {
		background: var(--bg-elev);
	}
	tfoot small,
	thead small {
		display: block;
		font-size: 0.72rem;
		color: var(--fg-muted);
		font-weight: 400;
	}
	:focus-visible {
		outline: 2px solid var(--mint);
		outline-offset: -2px;
	}
	@media (max-width: 650px) {
		.latest dl {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.section-heading {
			flex-wrap: wrap;
			gap: 0.55rem;
		}
		.ml-btn,
		.ml-tabs button {
			min-height: 44px;
		}
		th,
		td {
			padding-inline: 0.5rem;
		}
	}
</style>
