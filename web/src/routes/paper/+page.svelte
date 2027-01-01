<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { NotebookPen } from '@lucide/svelte';
	import {
		ApiError,
		paperPositions,
		savePaperPosition,
		savePaperSetup,
		type PaperPosition
	} from '#lib/api.ts';
	import TickerLogo from '#lib/components/TickerLogo.svelte';
	import PaperPortfolioRisk from '#lib/components/PaperPortfolioRisk.svelte';
	import PaperPerformance from '#lib/components/PaperPerformance.svelte';
	import PaperPositionMonitor from '#lib/components/PaperPositionMonitor.svelte';
	import PaperExitReview from '#lib/components/PaperExitReview.svelte';
	import { fmtNum, trendClass } from '#lib/format.ts';
	import { paperPrice, TOP_PICKS_PAPER_NOTE } from '#lib/paper-plan.ts';
	import { paperResultR, summarizePaperReview } from '#lib/paper-review.ts';
	import { calculatePaperRisk, MAX_PAPER_CAPITAL, MAX_PAPER_LOTS } from '#lib/paper-risk.ts';

	let positions = $state<PaperPosition[]>([]);
	let code = $state(''),
		lots = $state<number | undefined>(1);
	let price = $state<number>(),
		stop = $state<number>(),
		target = $state<number>();
	let capital = $state<number>(),
		riskPercent = $state<number>();
	const sizing = $derived(calculatePaperRisk(capital, riskPercent, price, stop));
	let note = $state(''),
		setupTag = $state(''),
		exitNote = $state(''),
		exitPrice = $state<number>();
	let closing = $state<PaperPosition>();
	let editingSetup = $state<PaperPosition>();
	let setupDraft = $state('');
	let setupError = $state('');
	let setupDialog: HTMLDialogElement;
	let monitored = $state<string>();
	let fromTopPicks = $state(false);
	let dialog: HTMLDialogElement;
	let pendingId = '';
	let loading = $state(true),
		busy = $state(false);
	let loadError = $state(''),
		openError = $state(''),
		closeError = $state(''),
		notice = $state('');
	const open = $derived(positions.filter((row) => row.exit_price === null));
	const closed = $derived(positions.filter((row) => row.exit_price !== null));
	const setupOptions = $derived(
		[...new Set(positions.flatMap((row) => (row.setup_tag ? [row.setup_tag] : [])))].sort()
	);
	const reviewGroups = $derived.by(() => {
		const groups = new Map<string | null, { name: string; rows: PaperPosition[] }>();
		for (const row of closed) {
			const key = row.setup_tag?.toLocaleLowerCase('id-ID') ?? null;
			const group = groups.get(key) ?? { name: row.setup_tag || 'Tanpa tag', rows: [] };
			group.rows.push(row);
			groups.set(key, group);
		}
		return [
			{ key: undefined, name: 'Semua posisi', ...summarizePaperReview(closed) },
			...[...groups].map(([key, { name, rows }]) => ({ key, name, ...summarizePaperReview(rows) }))
		];
	});
	const pnl = $derived(closed.reduce((sum, row) => sum + (row.net_pnl_cents ?? 0), 0) / 100);
	const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
	const money = (value: number) => 'Rp ' + fmtNum(value, 2);
	const message = (error: unknown, fallback: string) =>
		error instanceof ApiError && error.status === 401
			? 'Sesi habis. Masuk lagi untuk melanjutkan.'
			: fallback;

	onMount(() => {
		const params = page.url.searchParams;
		const symbol = params.get('code') ?? '';
		const reference = paperPrice(Number(params.get('price')));
		if (/^[A-Z]{4}$/.test(symbol)) code = symbol;
		if (code && reference !== undefined) {
			price = reference;
			const planStop = paperPrice(Number(params.get('stop')));
			const planTarget = paperPrice(Number(params.get('target')));
			if (
				params.get('source') === 'top-picks' &&
				planStop &&
				planTarget &&
				planStop < reference &&
				planTarget > reference
			) {
				fromTopPicks = true;
				setupTag = 'Top Picks';
				stop = planStop;
				target = planTarget;
				const day = params.get('day') ?? '';
				const buffer = params.get('buffer');
				note = TOP_PICKS_PAPER_NOTE;
				if (/^\d{4}-\d{2}-\d{2}$/.test(day)) note += ` · Sinyal ${day}`;
				if (buffer === '0.375' || buffer === '0.250')
					note += ` · ${buffer === '0.375' ? '0,375' : '0,25'} ATR`;
			}
		}
		void load();
	});

	async function load() {
		loadError = '';
		loading = true;
		try {
			positions = await paperPositions();
		} catch (error) {
			loadError = message(error, 'Jurnal gagal dimuat.');
		} finally {
			loading = false;
		}
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !lots || !price) return;
		notice = openError = '';
		const symbol = code.trim().toUpperCase();
		if (!/^[A-Z]{4}$/.test(symbol)) {
			openError = 'Isi kode saham dengan empat huruf.';
			return;
		}
		if ((stop !== undefined && stop >= price) || (target !== undefined && target <= price)) {
			openError = 'Masukkan stop di bawah harga masuk dan target di atasnya.';
			return;
		}
		busy = true;
		try {
			pendingId ||= crypto.randomUUID();
			const row = await savePaperPosition({
				id: pendingId,
				code: symbol,
				lots,
				entry_price: price,
				stop: stop ?? null,
				target: target ?? null,
				note: note.trim(),
				setup_tag: setupTag.trim() || null
			});
			positions = [row, ...positions.filter((position) => position.id !== row.id)];
			pendingId = '';
			note = '';
			setupTag = '';
			fromTopPicks = false;
			stop = target = undefined;
			notice = `Posisi ${symbol} dibuka.`;
		} catch (error) {
			openError = message(error, 'Posisi gagal disimpan. Coba lagi.');
		} finally {
			busy = false;
		}
	}

	function showClose(row: PaperPosition) {
		closing = row;
		exitPrice = undefined;
		exitNote = closeError = '';
		dialog.showModal();
	}

	function showSetup(row: PaperPosition) {
		editingSetup = row;
		setupDraft = row.setup_tag ?? '';
		setupError = '';
		setupDialog.showModal();
	}

	async function updateSetup(event: SubmitEvent) {
		event.preventDefault();
		if (!editingSetup || busy) return;
		busy = true;
		setupError = '';
		try {
			const row = await savePaperSetup(editingSetup.id, setupDraft.trim() || null);
			positions = positions.map((position) => (position.id === row.id ? row : position));
			setupDialog.close();
		} catch (error) {
			setupError = message(error, 'Tag setup gagal disimpan. Coba lagi.');
		} finally {
			busy = false;
		}
	}

	async function close(event: SubmitEvent) {
		event.preventDefault();
		if (!closing || !exitPrice || busy) return;
		busy = true;
		closeError = '';
		try {
			const row = await savePaperPosition({
				id: closing.id,
				exit_price: exitPrice,
				exit_note: exitNote.trim()
			});
			positions = positions.map((position) => (position.id === row.id ? row : position));
			dialog.close();
			if (monitored === row.id) monitored = undefined;
			notice = `Posisi ${row.code} ditutup.`;
		} catch (error) {
			closeError = message(
				error,
				'Posisi gagal ditutup. Muat ulang jurnal jika posisi sudah ditutup di tab lain.'
			);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Paper Trading · Market Labs</title></svelte:head>

<main class="paper">
	<header>
		<NotebookPen size={20} class="mint" />
		<h1>Paper Trading</h1>
	</header>
	<p class="text-muted">
		Simulasi per akun dengan biaya beli 0,20% dan jual 0,30%. Entry dan exit dicatat manual.
	</p>
	<div class="summary">
		<span>Terbuka <strong>{open.length}</strong></span>
		<span>Ditutup <strong>{closed.length}</strong></span>
		<span>P/L bersih <strong class={trendClass(pnl)}>{money(pnl)}</strong></span>
	</div>
	<section class="ml-panel card">
		<h2>Posisi baru</h2>
		{#if fromTopPicks}
			<p class="text-muted">
				Top Picks mengisi harga masuk dari batas masuk sinyal. Periksa harga, stop, target, dan
				jumlah lot sebelum membuka posisi.
			</p>
		{/if}
		<form onsubmit={add}>
			<div class="fields">
				<label>Kode saham<input required maxlength="4" bind:value={code} /></label>
				<label
					>Jumlah lot<input
						type="number"
						required
						min="1"
						max={MAX_PAPER_LOTS}
						step="1"
						bind:value={lots}
					/></label
				>
				<label
					>Harga masuk (Rp)<input
						type="number"
						required
						min="1"
						max="10000000"
						step="1"
						bind:value={price}
					/></label
				>
				<label
					>Stop (opsional)<input
						type="number"
						min="1"
						max="10000000"
						step="1"
						bind:value={stop}
					/></label
				>
				<label
					>Target (opsional)<input
						type="number"
						min="1"
						max="10000000"
						step="1"
						bind:value={target}
					/></label
				>
			</div>
			<label
				>Tag setup (opsional)<input
					maxlength="40"
					list="paper-setup-tags"
					bind:value={setupTag}
				/></label
			>
			<label>Alasan masuk<textarea rows="2" maxlength="1000" bind:value={note}></textarea></label>
			<button class="ml-btn" type="submit" disabled={busy || loading || !!loadError}
				>Buka posisi simulasi</button
			>
		</form>
		{#if openError}<p role="alert" class="text-warn">{openError}</p>{/if}
		{#if notice}<p role="status">{notice}</p>{/if}
		<details class="risk-calculator">
			<summary>Kalkulator Risiko &amp; Ukuran Posisi</summary>
			<p class="text-muted">Perhitungan memakai harga masuk dan stop dari formulir di atas.</p>
			<div class="fields">
				<label>
					Modal tersedia (Rp)
					<input type="number" min="1" max={MAX_PAPER_CAPITAL} step="1" bind:value={capital} />
				</label>
				<label>
					Batas risiko per posisi (%)
					<input type="number" min="0.01" max="100" step="0.01" bind:value={riskPercent} />
				</label>
			</div>
			<div aria-live="polite">
				{#if sizing.message !== undefined}
					<p class="text-muted">{sizing.message}</p>
				{:else if sizing.lots === 0}
					<p class="text-warn">Modal atau batas risiko belum cukup untuk 1 lot.</p>
					<p class="text-muted">Perkiraan rugi per lot {money(sizing.lossPerLot)}</p>
				{:else}
					<dl class="fields risk-results">
						<div>
							<dt>Ukuran posisi</dt>
							<dd>{fmtNum(sizing.lots)} lot</dd>
						</div>
						<div>
							<dt>Modal terpakai</dt>
							<dd>{money(sizing.entryCost)}</dd>
						</div>
						<div>
							<dt>Estimasi rugi di stop</dt>
							<dd>{money(sizing.stopLoss)}</dd>
						</div>
						<div>
							<dt>Batas risiko</dt>
							<dd>{money(sizing.riskBudget)}</dd>
						</div>
					</dl>
					<p class="text-muted">
						Sudah termasuk biaya beli dan jual. Rugi bisa lebih besar jika harga keluar di bawah
						stop.
					</p>
					<button class="ml-btn" type="button" disabled={busy} onclick={() => (lots = sizing.lots)}>
						Isi jumlah lot
					</button>
				{/if}
			</div>
		</details>
	</section>

	{#if !loading && !loadError}
		<PaperPortfolioRisk positions={open} entry={price} {stop} {lots} />
		<PaperPerformance positions={closed} />
	{/if}
	<section class="ml-panel card">
		<h2>Jurnal posisi</h2>
		{#if loading}
			<p role="status">Memuat jurnal…</p>
		{:else if loadError}
			<p role="alert">{loadError}</p>
			<button class="ml-btn" onclick={load}>Coba lagi</button>
		{:else if !positions.length}
			<p class="text-muted">Belum ada posisi simulasi.</p>
		{:else}
			<details class="journal-review">
				<summary>Review Jurnal</summary>
				{#if !closed.length}
					<p class="text-muted">Tutup posisi di jurnal untuk melihat hasil review.</p>
				{:else}
					<p class="text-muted">
						Hasil R membagi P/L bersih dengan estimasi rugi di stop awal. Posisi tanpa stop valid
						tetap masuk hitungan persentase untung jika P/L tersedia.
					</p>
					<div class="fields review-groups">
						{#each reviewGroups as group (group.key)}
							<section aria-label={group.name}>
								<h3>{group.name}</h3>
								<dl>
									<div>
										<dt>Posisi dengan hasil</dt>
										<dd>{group.withResult}</dd>
									</div>
									<div>
										<dt>Posisi untung</dt>
										<dd>{group.winRate === null ? '—' : `${fmtNum(group.winRate, 2)}%`}</dd>
									</div>
									<div>
										<dt>Rata-rata hasil</dt>
										<dd>{group.averageR === null ? '—' : `${fmtNum(group.averageR, 2)} R`}</dd>
									</div>
								</dl>
								<p class="text-muted">
									{group.withRisk} dari {group.withResult} posisi punya hasil R
								</p>
							</section>
						{/each}
					</div>
				{/if}
			</details>
			{#each [...open, ...closed] as row (row.id)}
				{@const resultR = paperResultR(row)}
				<article class="position">
					<div class="position-head">
						<a href={'/chart/' + row.code}><TickerLogo code={row.code} size={25} />{row.code}</a>
						<span class="text-muted">{row.lots} lot · {date.format(new Date(row.opened_at))}</span>
					</div>
					<div class="levels">
						<span>Masuk <strong>{money(row.entry_price)}</strong></span>
						{#if row.stop}<span>Stop <strong>{money(row.stop)}</strong></span>{/if}
						{#if row.target}<span>Target <strong>{money(row.target)}</strong></span>{/if}
						{#if row.exit_price !== null}
							<span>Keluar <strong>{money(row.exit_price)}</strong></span>
							<span
								>P/L bersih <strong class={trendClass(row.net_pnl_cents ?? 0)}
									>{money((row.net_pnl_cents ?? 0) / 100)}</strong
								></span
							>
							<span
								>Hasil R <strong class={trendClass(resultR ?? 0)}
									>{resultR === null ? '—' : `${fmtNum(resultR, 2)} R`}</strong
								></span
							>
							{#if row.closed_at}<span
									>Ditutup <strong>{date.format(new Date(row.closed_at))}</strong></span
								>{/if}
						{/if}
					</div>
					{#if row.note}<p class="position-note">Alasan masuk · {row.note}</p>{/if}
					{#if row.exit_note}<p class="position-note">Catatan keluar · {row.exit_note}</p>{/if}
					{#if row.setup_tag}<p class="position-note">Setup · {row.setup_tag}</p>{/if}
					<button
						class="ml-btn"
						onclick={() => showSetup(row)}
						disabled={busy}
						aria-label={`Ubah tag ${row.code}`}>Ubah tag</button
					>
					{#if row.exit_price === null}
						<div class="levels">
							<button
								class="ml-btn"
								aria-expanded={monitored === row.id}
								onclick={() => (monitored = monitored === row.id ? undefined : row.id)}
								>Pantau posisi {row.code}</button
							>
							<button class="ml-btn" onclick={() => showClose(row)} disabled={busy}
								>Tutup posisi {row.code}</button
							>
						</div>
						{#if monitored === row.id}<PaperPositionMonitor position={row} />{/if}
					{:else}
						<button
							class="ml-btn"
							aria-label={`Review exit ${row.code}`}
							aria-expanded={monitored === row.id}
							onclick={() => (monitored = monitored === row.id ? undefined : row.id)}
							>Review exit vs rencana</button
						>
						{#if monitored === row.id}<PaperExitReview position={row} />{/if}
					{/if}
				</article>
			{/each}
		{/if}
	</section>
</main>

<datalist id="paper-setup-tags">
	{#each setupOptions as tag (tag)}<option value={tag}></option>{/each}
</datalist>

<dialog
	class="ml-dialog"
	bind:this={setupDialog}
	aria-labelledby="paper-setup-title"
	oncancel={(event) => {
		if (busy) event.preventDefault();
	}}
>
	<h2 id="paper-setup-title">Tag setup {editingSetup?.code}</h2>
	<form onsubmit={updateSetup}>
		<label>Tag setup<input maxlength="40" list="paper-setup-tags" bind:value={setupDraft} /></label>
		<p class="text-muted">Kosongkan untuk menghapus tag.</p>
		{#if setupError}<p role="alert" class="text-warn">{setupError}</p>{/if}
		<div class="levels">
			<button class="ml-btn" type="submit" disabled={busy}>Simpan tag</button>
			<button class="ml-btn" type="button" disabled={busy} onclick={() => setupDialog.close()}
				>Batal</button
			>
		</div>
	</form>
</dialog>

<dialog
	class="ml-dialog"
	bind:this={dialog}
	aria-labelledby="paper-close-title"
	oncancel={(event) => {
		if (busy) event.preventDefault();
	}}
>
	<h2 id="paper-close-title">Tutup posisi {closing?.code}</h2>
	<form onsubmit={close}>
		<label
			>Harga keluar (Rp)<input
				type="number"
				required
				min="1"
				max="10000000"
				step="1"
				bind:value={exitPrice}
			/></label
		>
		<label
			>Catatan keluar<textarea rows="2" maxlength="1000" bind:value={exitNote}></textarea></label
		>
		{#if closeError}<p role="alert" class="text-warn">{closeError}</p>{/if}
		<div class="levels">
			<button class="ml-btn" type="submit" disabled={busy}>Simpan penutupan</button>
			<button class="ml-btn" type="button" disabled={busy} onclick={() => dialog.close()}
				>Batal</button
			>
		</div>
	</form>
</dialog>

<style>
	.paper {
		max-width: 970px;
		margin: 0 auto;
		padding: 14px 10px 24px;
	}
	header,
	.summary,
	.levels,
	.position-head,
	.position-head a {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px 14px;
	}
	h1 {
		font-size: 1.3rem;
		font-weight: 700;
	}
	h2 {
		font-size: 1rem;
		font-weight: 650;
		margin-bottom: 10px;
	}
	p {
		margin: 6px 0;
	}
	.summary {
		margin: 12px 0;
		color: var(--muted);
	}
	.summary strong,
	.levels strong {
		margin-left: 4px;
		color: var(--fg);
	}
	.card {
		padding: 14px;
		margin-bottom: 12px;
	}
	form,
	label {
		display: grid;
		gap: 8px;
		min-width: 0;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr));
		gap: 10px;
	}
	.risk-calculator {
		margin-top: 14px;
		border-top: 1px solid var(--border);
	}
	.risk-calculator summary {
		padding: 12px 0;
		cursor: pointer;
		font-weight: 650;
	}
	.journal-review {
		margin-bottom: 12px;
	}
	.journal-review summary {
		padding: 12px 0;
		min-height: 44px;
		cursor: pointer;
		font-weight: 650;
	}
	.review-groups {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr));
		margin: 10px 0;
	}
	.review-groups section {
		padding: 10px;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	.review-groups h3 {
		font-size: 0.9rem;
		font-weight: 650;
	}
	.review-groups dl {
		margin: 6px 0;
	}
	.review-groups dl div {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 2px 8px;
	}
	.review-groups dt,
	.review-groups p {
		font-size: 0.84rem;
		color: var(--muted);
	}
	.review-groups dd {
		margin: 0;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.risk-results {
		margin: 12px 0;
	}
	.risk-results dt {
		color: var(--muted);
		font-size: 0.84rem;
	}
	.risk-results dd {
		margin: 4px 0 0;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	label {
		font-size: 0.84rem;
		color: var(--muted);
	}
	input,
	textarea {
		width: 100%;
		min-height: 44px;
		padding: 6px 9px;
		font-size: 1rem;
		background: var(--bg-elev);
		color: var(--fg);
		border: 1px solid var(--border-strong);
		border-radius: 6px;
	}
	button {
		justify-self: start;
		min-height: 44px;
	}
	.position {
		padding: 10px 0;
		border-top: 1px solid var(--border);
	}
	.position-head a {
		font-weight: 700;
		gap: 6px;
	}
	.levels {
		margin: 7px 0;
		font-size: 0.83rem;
	}
	.position-note {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.review-groups h3 {
		overflow-wrap: anywhere;
	}
</style>
