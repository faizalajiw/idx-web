<script lang="ts">
	import type { PaperPosition } from '#lib/api.ts';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import { usePaperHistory } from '#lib/paper-history.svelte.ts';
	import { PAPER_MONITOR_HISTORY_LIMIT, reviewPaperTouches } from '#lib/paper-monitor.ts';

	let { position }: { position: PaperPosition } = $props();
	const levels = $derived(
		[
			{ label: 'Stop awal', price: position.stop },
			{ label: 'Target awal', price: position.target }
		].filter((level): level is { label: string; price: number } => level.price !== null)
	);
	const closedDateValid = $derived(
		!!position.closed_at && Number.isFinite(Date.parse(position.closed_at))
	);
	const history = usePaperHistory(() => (levels.length && closedDateValid ? position.code : null));
	const touches = $derived(history.data ? reviewPaperTouches(position, history.data) : null);
	const money = (value: number) => `Rp ${fmtNum(value, 2)}`;
</script>

<div class="exit-review">
	{#if position.exit_price !== null && levels.length}
		<dl>
			<div>
				<dt>Harga keluar aktual</dt>
				<dd>{money(position.exit_price)}</dd>
			</div>
			{#each levels as level (level.label)}
				{@const delta = position.exit_price - level.price}
				<div>
					<dt>{level.label} · {money(level.price)}</dt>
					<dd>
						{delta === 0
							? 'Tepat di level'
							: `${money(Math.abs(delta))} ${delta > 0 ? 'di atas' : 'di bawah'}`}
					</dd>
				</div>
			{/each}
		</dl>
		{#if !closedDateValid}
			<p class="text-muted">Tanggal keluar belum tersedia untuk cek sentuhan EOD.</p>
		{:else if history.error}
			<p class="text-warn" role="status">
				Riwayat EOD gagal dimuat. <button
					type="button"
					class="ml-btn"
					onclick={() => history.mutate()}>Coba lagi</button
				>
			</p>
		{:else if !touches}
			<p role="status" class="text-muted">Memuat riwayat EOD…</p>
		{:else}
			{#if touches.stopDay && touches.stopDay === touches.targetDay}
				<p>
					<strong>{fmtDateStr(touches.stopDay)}</strong> · Stop dan target tersentuh, urutan belum diketahui.
				</p>
			{:else}
				{#if touches.stopDay}<p>
						Stop pertama teramati pada <strong>{fmtDateStr(touches.stopDay)}</strong>.
					</p>{/if}
				{#if touches.targetDay}<p>
						Target pertama teramati pada <strong>{fmtDateStr(touches.targetDay)}</strong>.
					</p>{/if}
			{/if}
			{#if !touches.sessions}
				<p class="text-muted">Belum ada data EOD untuk sesi penuh di antara masuk dan keluar.</p>
			{:else if touches.sessions > touches.incomplete}
				{#if position.stop !== null && !touches.stopDay}<p class="text-muted">
						Stop belum terlihat tersentuh pada sesi dengan data lengkap.
					</p>{/if}
				{#if position.target !== null && !touches.targetDay}<p class="text-muted">
						Target belum terlihat tersentuh pada sesi dengan data lengkap.
					</p>{/if}
			{/if}
			{#if touches.incomplete}<p class="text-warn">
					Rentang harga tidak lengkap pada {touches.incomplete} sesi.
				</p>{/if}
			{#if touches.truncated}<p class="text-warn">
					Riwayat tersedia hanya untuk {PAPER_MONITOR_HISTORY_LIMIT} sesi terakhir.
				</p>{/if}
		{/if}
		<p class="text-muted">
			Cek sentuhan memakai EOD pada sesi penuh di antara tanggal masuk dan keluar.
		</p>
	{:else}
		<p class="text-muted">Posisi ini belum punya stop atau target untuk dibandingkan.</p>
	{/if}
</div>

<style>
	.exit-review {
		padding: 8px 0;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
		gap: 8px;
		margin: 0 0 8px;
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
