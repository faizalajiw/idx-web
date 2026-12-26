<script lang="ts">
	import { onMount } from 'svelte';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import type { ResearchStock } from '#lib/types.ts';
	import { chartUrl, read, research, save } from './research.svelte.ts';

	type Direction = 'above' | 'below';
	type PriceRule = { level: number; direction: Direction };
	const key = 'watchlist-price-alerts';
	let { codes }: { codes: string[] } = $props();
	const lab = research();

	let rules = $state<Record<string, PriceRule>>({});
	let selected = $state('');
	let level = $state<number | undefined>();
	let direction = $state<Direction>('above');
	let message = $state('');
	onMount(() => {
		rules = read(key, {});
	});

	const symbols = $derived([...new Set(codes)].sort());
	const available = $derived(
		lab.ready
			? symbols.flatMap((code) => {
					const stock = lab.byCode.get(code);
					return stock ? [stock] : [];
				})
			: []
	);
	const alerts = $derived(
		available.flatMap((stock) => {
			const labels = signals(stock, rules[stock.code]);
			return labels.length ? [{ stock, labels }] : [];
		})
	);
	const valid = $derived(
		symbols.includes(selected) && level != null && Number.isFinite(level) && level > 0
	);
	const price = (value: number) => fmtNum(value, Number.isInteger(value) ? 0 : 2);

	function signals(stock: ResearchStock, rule?: PriceRule): string[] {
		const labels: string[] = [];
		const { close, change, fib_low: low, fib_high: high, tags = [] } = stock;
		const previous = change == null ? null : close - change;
		if (previous != null && previous > 0) {
			if (
				stock.position === 'inside' &&
				low != null &&
				high != null &&
				(previous < low || previous > high)
			)
				labels.push('Masuk zona Fibonacci ' + price(low) + '–' + price(high));
			if (rule?.direction === 'above' && previous < rule.level && close >= rule.level)
				labels.push('Mencapai batas atas ' + price(rule.level));
			if (rule?.direction === 'below' && previous > rule.level && close <= rule.level)
				labels.push('Mencapai batas bawah ' + price(rule.level));
		}
		if (tags.includes('BOS naik') || tags.includes('CHoCH naik'))
			labels.push('Tembus resistance 20 sesi');
		if (tags.includes('BOS turun') || tags.includes('CHoCH turun'))
			labels.push('Tembus support 20 sesi');
		return labels;
	}

	function select(code: string) {
		selected = code;
		level = rules[code]?.level;
		direction = rules[code]?.direction ?? 'above';
		message = '';
	}

	function update(remove = false) {
		if (!symbols.includes(selected) || (!remove && !valid)) return;
		const next = { ...rules };
		if (remove) delete next[selected];
		else if (level != null) next[selected] = { level, direction };
		if (!save(key, next)) {
			message = 'Batas harga gagal disimpan di browser ini.';
			return;
		}
		rules = next;
		select(selected);
		message = remove ? 'Batas harga dihapus.' : 'Batas harga disimpan.';
	}
</script>

<section class="ml-panel p-3 text-xs" aria-label="Alert Watchlist">
	<div class="flex flex-wrap items-baseline justify-between gap-2">
		<h2 class="font-semibold">Alert Watchlist</h2>
		{#if lab.ready}<span class="text-muted">Penutupan {fmtDateStr(lab.query.data?.price_date)}</span
			>{/if}
	</div>
	{#if !lab.ready}
		<p class="text-muted mt-2" role="status">
			{lab.query.isLoading || lab.fresh.isLoading
				? 'Memuat data penutupan…'
				: 'Menunggu data penutupan yang terverifikasi.'}
		</p>
	{:else}
		{#each alerts as { stock, labels } (stock.code)}
			<div class="alert-row">
				<a class="font-semibold hover:underline" href={chartUrl(stock.code)}>{stock.code}</a>
				<span>{labels.join(' · ')}</span>
				<b class="ml-num">{price(stock.close)}</b>
			</div>
		{:else}
			<p class="text-muted mt-2">
				{available.length
					? 'Belum ada alert pada sesi ini.'
					: 'Data penutupan saham pantauan belum tersedia.'}
			</p>
		{/each}
		{#if available.length > 0 && available.length < symbols.length}
			<p class="text-muted mt-2">
				Data penutupan tersedia untuk {available.length} dari {symbols.length} saham pantauan.
			</p>
		{/if}
	{/if}

	<form
		class="mt-3 flex flex-wrap items-end gap-2"
		onsubmit={(event) => {
			event.preventDefault();
			update();
		}}
	>
		<label
			>Emiten
			<select
				class="ml-select"
				value={selected}
				onchange={(event) => select(event.currentTarget.value)}
			>
				<option value="">Pilih saham</option>
				{#each symbols as code (code)}
					<option value={code}>{code}{rules[code] ? ' · ada batas' : ''}</option>
				{/each}
			</select>
		</label>
		<label
			>Arah
			<select class="ml-select" bind:value={direction} disabled={!selected}>
				<option value="above">Naik ke batas</option>
				<option value="below">Turun ke batas</option>
			</select>
		</label>
		<label
			>Batas harga
			<input
				class="ml-input w-28"
				type="number"
				min="0.01"
				step="0.01"
				bind:value={level}
				disabled={!selected}
			/>
		</label>
		<button class="ml-btn" type="submit" disabled={!valid}>Simpan batas</button>
		{#if rules[selected]}
			<button class="ml-btn" type="button" onclick={() => update(true)}>Hapus batas</button>
		{/if}
	</form>
	<p class="text-muted mt-2">
		Satu batas per saham, tersimpan di browser ini. Alert harga dan Fibonacci membandingkan dua
		penutupan terakhir.
	</p>
	{#if message}<p class="mt-2" role="status">{message}</p>{/if}
</section>

<style>
	.alert-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 10px;
		padding: 8px 0;
		border-bottom: 1px solid var(--border);
	}
	label {
		display: grid;
		gap: 4px;
		max-width: 100%;
	}
	@media (max-width: 640px) {
		form :is(button, select, input) {
			min-height: 44px;
		}
	}
</style>
