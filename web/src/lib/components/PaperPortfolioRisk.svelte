<script lang="ts">
	import type { PaperPosition } from '#lib/api.ts';
	import { fmtNum } from '#lib/format.ts';
	import {
		MAX_PAPER_CAPITAL,
		MAX_PAPER_LOTS,
		paperEntryCostCents,
		paperRiskBudgetCents,
		paperStopLossCents
	} from '#lib/paper-risk.ts';

	let {
		positions,
		entry,
		stop,
		lots
	}: {
		positions: PaperPosition[];
		entry: number | undefined;
		stop: number | undefined;
		lots: number | undefined;
	} = $props();
	let capital = $state<number>();
	let limit = $state<number>();
	const validCapital = $derived(
		capital !== undefined &&
			Number.isInteger(capital) &&
			capital > 0 &&
			capital <= MAX_PAPER_CAPITAL
			? capital
			: null
	);
	const budget = $derived(
		validCapital !== null && limit !== undefined ? paperRiskBudgetCents(validCapital, limit) : null
	);
	const used = $derived(positions.reduce((sum, row) => sum + row.entry_cost_cents, 0));
	const risks = $derived(
		positions.map((row) => ({
			code: row.code,
			loss: paperStopLossCents(row.entry_price, row.stop, row.lots)
		}))
	);
	const missing = $derived(risks.filter((row) => row.loss === null));
	const current = $derived(risks.reduce((sum, row) => sum + (row.loss ?? 0), 0));
	const planned = $derived(
		entry !== undefined &&
			Number.isInteger(entry) &&
			entry >= 1 &&
			entry <= 10_000_000 &&
			lots !== undefined &&
			Number.isInteger(lots) &&
			lots >= 1 &&
			lots <= MAX_PAPER_LOTS
			? {
					cost: paperEntryCostCents(entry, lots),
					loss: paperStopLossCents(entry, stop, lots)
				}
			: null
	);
	const projected = $derived(current + (planned?.loss ?? 0));
	const money = (cents: number) => `Rp ${fmtNum(cents / 100, 2)}`;
	const risk = (cents: number, totalCapital: number | null) =>
		totalCapital === null ? money(cents) : `${money(cents)} (${fmtNum(cents / totalCapital, 2)}%)`;
</script>

<section class="ml-panel portfolio" aria-labelledby="portfolio-risk-heading">
	<h2 id="portfolio-risk-heading">Ringkasan Risiko Portofolio</h2>
	<div class="fields">
		<label
			>Modal portofolio (Rp)
			<input type="number" min="1" max={MAX_PAPER_CAPITAL} step="1" bind:value={capital} />
		</label>
		<label
			>Batas risiko portofolio (%)
			<input type="number" min="0.01" max="100" step="0.01" bind:value={limit} />
		</label>
	</div>
	{#if (capital !== undefined && validCapital === null) || (limit !== undefined && paperRiskBudgetCents(1, limit) === null)}
		<p class="text-warn">Isi modal Rp1–Rp100 miliar dan batas risiko 0,01–100%.</p>
	{/if}
	<dl class="fields">
		<div>
			<dt>Modal terpakai</dt>
			<dd>{money(used)}</dd>
		</div>
		<div>
			<dt>Sisa modal</dt>
			<dd>{validCapital === null ? '—' : money(validCapital * 100 - used)}</dd>
		</div>
		<div>
			<dt>Estimasi rugi posisi dengan stop</dt>
			<dd>{risk(current, validCapital)}</dd>
		</div>
		<div>
			<dt>Batas risiko</dt>
			<dd>{budget === null ? '—' : money(budget)}</dd>
		</div>
	</dl>
	{#if missing.length}
		<p class="text-warn">
			{missing.length} posisi tanpa stop valid belum dihitung ({[
				...new Set(missing.map((row) => row.code))
			].join(', ')}).
		</p>
	{/if}
	{#if budget !== null && current > budget}<p class="text-warn">
			Risiko terhitung sudah melewati batas.
		</p>{/if}
	{#if planned}
		<h3>Jika rencana posisi baru dibuka</h3>
		<dl class="fields">
			<div>
				<dt>Modal terpakai setelah masuk</dt>
				<dd>{money(used + planned.cost)}</dd>
			</div>
			<div>
				<dt>Estimasi rugi posisi dengan stop</dt>
				<dd>{risk(projected, validCapital)}</dd>
			</div>
		</dl>
		{#if validCapital !== null && used + planned.cost > validCapital}<p class="text-warn">
				Modal portofolio tidak cukup untuk rencana ini.
			</p>{/if}
		{#if planned.loss === null}<p class="text-warn">
				Tambahkan stop yang valid untuk menghitung risiko rencana ini.
			</p>{/if}
		{#if budget !== null && projected > budget}<p class="text-warn">
				Risiko terhitung setelah masuk melewati batas.
			</p>{/if}
	{/if}
	<p class="text-muted">
		Estimasi dari harga masuk hingga stop, termasuk biaya beli dan jual. Rugi bisa lebih besar jika
		harga keluar di bawah stop.
	</p>
</section>

<style>
	.portfolio {
		padding: 14px;
		margin-bottom: 12px;
	}
	h2,
	h3 {
		font-size: 1rem;
		font-weight: 650;
		margin-bottom: 10px;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr));
		gap: 10px;
	}
	label {
		display: grid;
		gap: 8px;
	}
	label,
	dt {
		font-size: 0.84rem;
		color: var(--muted);
	}
	input {
		min-width: 0;
		width: 100%;
		min-height: 44px;
		padding: 6px 9px;
		font-size: 1rem;
		background: var(--bg-elev);
		color: var(--fg);
		border: 1px solid var(--border-strong);
		border-radius: 6px;
	}
	dl {
		margin: 12px 0;
	}
	dd {
		margin: 4px 0 0;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	p {
		margin: 8px 0 0;
		overflow-wrap: anywhere;
	}
	h3 {
		margin-top: 14px;
	}
</style>
