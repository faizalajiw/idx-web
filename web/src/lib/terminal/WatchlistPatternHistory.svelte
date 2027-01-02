<script lang="ts">
	import { createQuery } from '#lib/query.svelte.ts';
	import { fmtDateStr } from '#lib/format.ts';
	import type { ChartPattern } from '#lib/types.ts';
	import { chartUrl } from './research.svelte.ts';
	import { patternSlug } from './patternOptions.ts';

	type Outcome = ChartPattern['state'];
	type Row = {
		kind: ChartPattern['kind'];
		status: Outcome;
		detected: string | null;
		confirmed: string | null;
		changed: string;
	};
	type History = { code: string; date: string; start?: string; available: boolean; rows: Row[] };
	let { codes, day }: { codes: string[]; day: string } = $props();
	let choice = $state('');
	const code = $derived(codes.includes(choice) ? choice : (codes[0] ?? ''));
	let filter = $state('all');
	let limit = $state(10);
	const query = createQuery<History>(
		() => (code ? '/api/watchlist/pattern-history/' + encodeURIComponent(code) : null),
		{ revalidateOnFocus: false, shouldRetryOnError: false }
	);
	const history = $derived(
		query.data?.code === code && query.data.date === day ? query.data : undefined
	);
	const labels: Record<Outcome, string> = {
		forming: 'Terbentuk',
		detected: 'Menunggu konfirmasi',
		confirmed: 'Breakout',
		retest: 'Uji ulang',
		failed: 'Breakout gagal',
		invalid: 'Batal',
		expired: 'Kedaluwarsa'
	};
	const rows = $derived(
		(history?.rows ?? []).filter(
			(row) =>
				filter === 'all' ||
				(filter === 'breakout'
					? row.status === 'confirmed' || row.status === 'retest'
					: filter === 'failed'
						? row.status === 'failed' || row.status === 'invalid'
						: row.status === filter)
		)
	);
</script>

<section class="mt-3 border-t border-border pt-3" aria-label="Riwayat hasil alert">
	<h3 class="font-semibold">Riwayat hasil alert</h3>
	<div class="mt-2 flex flex-wrap items-center gap-2">
		<select
			class="ml-select"
			aria-label="Saham riwayat pola"
			value={code}
			onchange={(event) => {
				choice = event.currentTarget.value;
				limit = 10;
			}}
		>
			{#each codes as symbol (symbol)}<option value={symbol}>{symbol}</option>{/each}
		</select>
		<select
			class="ml-select"
			aria-label="Hasil pola"
			bind:value={filter}
			onchange={() => (limit = 10)}
		>
			<option value="all">Semua hasil</option>
			<option value="detected">Menunggu konfirmasi</option>
			<option value="breakout">Breakout dan uji ulang</option>
			<option value="failed">Gagal atau batal</option>
			<option value="expired">Kedaluwarsa</option>
		</select>
	</div>
	<p class="text-muted mt-2">
		{#if history?.start}{fmtDateStr(history.start)} – {fmtDateStr(history.date)} ·
		{/if}
		Hasil deteksi hingga 30 sesi terakhir.
	</p>
	{#if query.error}
		<p role="status">
			Riwayat gagal dimuat. <button class="ml-btn" onclick={() => void query.mutate()}
				>Coba lagi</button
			>
		</p>
	{:else if query.data && !history}
		<p role="status">
			Sesi riwayat dan Watchlist belum cocok. <button
				class="ml-btn"
				onclick={() => void query.mutate()}>Muat ulang</button
			>
		</p>
	{:else if !history}
		<p class="mt-2 text-muted" role="status">Memuat riwayat…</p>
	{:else if !history.available}
		<p class="mt-2 text-muted">Data harga untuk saham ini belum lengkap.</p>
	{:else}
		<ul class="mt-2 divide-y divide-border">
			{#each rows.slice(0, limit) as row}
				<li class="py-2">
					<div class="flex flex-wrap items-baseline gap-x-2">
						<a
							class="font-semibold hover:underline"
							href={chartUrl(code) + '?pattern=' + patternSlug(row.kind)}>{row.kind}</a
						>
						<span>{labels[row.status]}</span>
					</div>
					<small class="text-muted"
						>{#if row.detected}Deteksi {fmtDateStr(row.detected)} ·
						{/if}{#if row.confirmed}Breakout {fmtDateStr(row.confirmed)} ·
						{/if}Status {fmtDateStr(row.changed)}</small
					>
				</li>
			{:else}<li class="py-2 text-muted">
					{history.rows.length
						? 'Tidak ada pola untuk filter ini.'
						: 'Belum ada hasil pola pada periode ini.'}
				</li>{/each}
		</ul>
		{#if rows.length > limit}<button class="ml-btn mt-2" onclick={() => (limit += 10)}
				>Tampilkan lagi ({rows.length - limit})</button
			>{/if}
	{/if}
</section>

<style>
	@media (max-width: 640px) {
		select,
		button {
			min-height: 44px;
			max-width: 100%;
		}
	}
</style>
