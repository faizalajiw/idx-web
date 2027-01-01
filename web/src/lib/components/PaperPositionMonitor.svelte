<script lang="ts">
	import type { PaperPosition } from '#lib/api.ts';
	import { fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import { useFreshness } from '#lib/hooks.svelte.ts';
	import { monitorPaperPosition, PAPER_MONITOR_HISTORY_LIMIT } from '#lib/paper-monitor.ts';
	import { createQuery } from '#lib/query.svelte.ts';
	import type { PriceBar } from '#lib/types.ts';

	let { position }: { position: PaperPosition } = $props();
	const history = createQuery<PriceBar[]>(
		() =>
			`/api/stocks/${encodeURIComponent(position.code)}/history?limit=${PAPER_MONITOR_HISTORY_LIMIT}`,
		{ refreshInterval: 300_000, shouldRetryOnError: false }
	);
	const freshness = useFreshness();
	const view = $derived(history.data ? monitorPaperPosition(position, history.data) : null);
	const expected = $derived(freshness.data?.expected ?? freshness.data?.panel_latest);
	const money = (value: number) => `Rp ${fmtNum(value, 2)}`;
	const distance = (level: number | null, close: number) =>
		level === null ? '—' : `${fmtNum(((level - close) / close) * 100, 2)}%`;
</script>

{#if history.error}
	<p class="text-warn" role="status">
		Riwayat EOD gagal dimuat. <button type="button" class="ml-btn" onclick={() => history.mutate()}
			>Coba lagi</button
		>
	</p>
{:else if !view}
	<p class="text-muted" role="status">Memuat riwayat EOD…</p>
{:else}
	{#if view.close !== null}
		<dl>
			<div>
				<dt>Penutupan {fmtDateStr(view.latestDate)}</dt>
				<dd>{money(view.close)}</dd>
			</div>
			<div>
				<dt>Estimasi P/L bersih</dt>
				<dd class={trendClass(view.pnlCents)}>
					{view.pnlCents === null ? '—' : money(view.pnlCents / 100)}
				</dd>
			</div>
			<div>
				<dt>Ke stop</dt>
				<dd>{distance(position.stop, view.close)}</dd>
			</div>
			<div>
				<dt>Ke target</dt>
				<dd>{distance(position.target, view.close)}</dd>
			</div>
		</dl>
	{:else}
		<p class="text-muted">Belum ada harga penutupan yang valid.</p>
	{/if}
	{#if expected && (!view.latestDate || view.latestDate < expected)}
		<p class="text-warn">Penutupan saham belum tersedia untuk sesi {fmtDateStr(expected)}.</p>
	{/if}
	{#if view.firstTouch}
		<p>
			<strong>{fmtDateStr(view.firstTouch.date)}</strong> · {view.firstTouch.stop &&
			view.firstTouch.target
				? 'Stop dan target tersentuh, urutan belum diketahui.'
				: view.firstTouch.stop
					? 'Stop tersentuh.'
					: 'Target tersentuh.'}
		</p>
	{:else if position.stop === null && position.target === null}
		<p class="text-muted">Posisi ini belum punya stop atau target untuk dipantau.</p>
	{:else if !view.sessions}
		<p class="text-muted">Belum ada data EOD dari sesi setelah posisi dibuka.</p>
	{:else if view.sessions > view.incomplete}
		<p class="text-muted">
			Belum terlihat sentuhan stop atau target pada sesi dengan data harga lengkap.
		</p>
	{/if}
	{#if view.incomplete}
		<p class="text-warn">
			Rentang harga tidak lengkap pada {view.incomplete} sesi setelah posisi dibuka.
		</p>
	{/if}
	{#if view.truncated}
		<p class="text-warn">
			Riwayat tersedia hanya untuk {PAPER_MONITOR_HISTORY_LIMIT} sesi terakhir.
		</p>
	{/if}
	<p class="text-muted">
		Sentuhan pertama yang teramati sejak sesi berikutnya. Estimasi P/L memakai harga penutupan dan
		biaya simulasi.
	</p>
{/if}

<style>
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
		gap: 8px;
		margin: 8px 0;
	}
	dt {
		color: var(--muted);
		font-size: 0.84rem;
	}
	dd {
		margin: 4px 0 0;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	p {
		margin: 6px 0;
	}
</style>
