<script lang="ts">
	import { onMount } from 'svelte';
	import {
		getWatchlistPriceRules,
		setWatchlistPriceRule,
		type WatchlistPriceRule
	} from '#lib/api.ts';
	import { fmtDateStr, fmtNum } from '#lib/format.ts';
	import type { ResearchStock } from '#lib/types.ts';
	import { chartUrl, research } from './research.svelte.ts';
	import { patternSlug, sessionPatternAlerts } from './patternOptions.ts';
	import WatchlistPatternHistory from './WatchlistPatternHistory.svelte';
	import AlertPerformance from './AlertPerformance.svelte';
	let historyOpen = $state(false);
	let performanceOpen = $state(false);

	type Direction = WatchlistPriceRule['direction'];
	let { codes }: { codes: string[] } = $props();
	const lab = research();

	let rules = $state<Record<string, WatchlistPriceRule>>({});
	let selected = $state('');
	let level = $state<number | undefined>();
	let direction = $state<Direction>('above');
	let message = $state('');
	let loaded = $state(false);
	let saving = $state(false);
	onMount(() => {
		const controller = new AbortController();
		void getWatchlistPriceRules(controller.signal)
			.then((data) => {
				rules = data;
				loaded = true;
			})
			.catch(() => {
				if (!controller.signal.aborted) message = 'Batas harga gagal dimuat. Buka ulang panel.';
			});
		return () => controller.abort();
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
	let patternFilter = $state<'all' | 'detected' | 'confirmed' | 'failed'>('all');
	let patternLimit = $state(10);
	const statusRank = { confirmed: 2, failed: 1, detected: 0 } as const;
	const statusLabel = {
		confirmed: 'Breakout baru',
		failed: 'Breakout gagal',
		detected: 'Kandidat baru'
	} as const;
	const patterns = $derived.by(() => {
		const day = lab.query.data?.price_date;
		if (!day || !lab.ready) return [];
		return available
			.flatMap((stock) => sessionPatternAlerts(stock, day))
			.sort(
				(a, b) =>
					statusRank[b.status] - statusRank[a.status] ||
					(b.score ?? -1) - (a.score ?? -1) ||
					a.code.localeCompare(b.code) ||
					a.kind.localeCompare(b.kind)
			);
	});
	const visiblePatterns = $derived(
		patterns.filter((p) => patternFilter === 'all' || p.status === patternFilter)
	);
	const valid = $derived(
		symbols.includes(selected) && level != null && Number.isFinite(level) && level > 0
	);
	const price = (value: number) => fmtNum(value, Number.isInteger(value) ? 0 : 2);

	function signals(stock: ResearchStock, rule?: WatchlistPriceRule): string[] {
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

	async function update(remove = false) {
		if (!loaded || saving || !symbols.includes(selected) || (!remove && !valid)) return;
		const code = selected;
		const rule = remove || level == null ? undefined : { level, direction };
		saving = true;
		message = '';
		try {
			await setWatchlistPriceRule(code, rule);
			const next = { ...rules };
			if (rule) next[code] = rule;
			else delete next[code];
			rules = next;
			select(code);
			message = remove ? 'Batas harga dihapus.' : 'Batas harga disimpan.';
		} catch {
			message = remove ? 'Batas harga gagal dihapus.' : 'Batas harga gagal disimpan.';
		} finally {
			saving = false;
		}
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

	{#if lab.ready && available.length}
		<section class="mt-3 border-t border-border pt-3" aria-label="Pola Watchlist">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h3 class="font-semibold">Pola baru di Watchlist</h3>
				<select
					class="ml-select"
					aria-label="Jenis alert pola"
					bind:value={patternFilter}
					onchange={() => (patternLimit = 10)}
				>
					<option value="all">Semua pola</option>
					<option value="detected">Kandidat baru</option>
					<option value="confirmed">Breakout baru</option>
					<option value="failed">Breakout gagal</option>
				</select>
			</div>
			{#each visiblePatterns.slice(0, patternLimit) as row (row.code + '|' + row.kind)}
				<div class="alert-row">
					<a
						class="font-semibold hover:underline"
						href={chartUrl(row.code) + '?pattern=' + patternSlug(row.kind)}
						aria-label={row.code + ' ' + row.kind}>{row.code}</a
					>
					<span>{row.kind} · {statusLabel[row.status]}</span>
					{#if row.score != null}<b class="ml-num" title="Skor confluence">{row.score}/100</b>{/if}
				</div>
			{:else}<p class="text-muted mt-2">
					{patterns.length
						? 'Tidak ada pola untuk filter ini.'
						: 'Belum ada pola baru pada sesi ini.'}
				</p>{/each}
			{#if visiblePatterns.length > patternLimit}<button
					class="ml-btn mt-2"
					onclick={() => (patternLimit += 10)}
				>
					Tampilkan lagi ({visiblePatterns.length - patternLimit})
				</button>{/if}
		</section>
	{/if}

	{#if lab.ready && lab.query.data?.price_date && symbols.length}
		<button
			class="ml-btn mt-3"
			aria-expanded={historyOpen}
			onclick={() => (historyOpen = !historyOpen)}>Riwayat hasil alert</button
		>
		{#if historyOpen}<WatchlistPatternHistory
				codes={symbols}
				day={lab.query.data.price_date}
			/>{/if}
	{/if}

	<button
		class="ml-btn mt-3"
		aria-expanded={performanceOpen}
		onclick={() => (performanceOpen = !performanceOpen)}>Kinerja alert pola</button
	>
	{#if performanceOpen}<AlertPerformance />{/if}

	<form
		class="mt-3 flex flex-wrap items-end gap-2"
		onsubmit={(event) => {
			event.preventDefault();
			void update();
		}}
	>
		<label
			>Emiten
			<select
				class="ml-select"
				value={selected}
				disabled={!loaded || saving}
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
			<select class="ml-select" bind:value={direction} disabled={!selected || saving}>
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
				disabled={!selected || saving}
			/>
		</label>
		<button class="ml-btn" type="submit" disabled={!loaded || !valid || saving}>Simpan batas</button
		>
		{#if rules[selected]}
			<button class="ml-btn" type="button" disabled={saving} onclick={() => void update(true)}>
				Hapus batas
			</button>
		{/if}
	</form>
	<p class="text-muted mt-2">
		Satu batas per saham di akun ini. Alert harga dan Fibonacci membandingkan dua penutupan
		terakhir.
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
		form :is(button, select, input),
		section :is(button, select) {
			min-height: 44px;
		}
	}
</style>
