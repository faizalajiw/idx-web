<script lang="ts">
	import type { ChartPattern, ChartResearch } from '#lib/types.ts';
	import { fmtNum, fmtDateStr } from '#lib/format.ts';
	import { read, save } from './research.svelte.ts';
	let {
		result,
		kind,
		choose
	}: {
		result: ChartResearch | null;
		kind: ChartPattern['kind'] | '';
		choose: (name: ChartPattern['kind']) => void;
	} = $props();
	const data = $derived(result?.pattern_lab);
	const subject = $derived(data?.scores.find((s) => s.kind === kind));
	let subscriptions = $state(read<string[]>('pattern-alerts', []));
	let message = $state('');
	const alerts = { detected: 'Kandidat', confirmed: 'Breakout', failed: 'Breakout gagal' };
	const timeframes = [
		['weekly', 'Mingguan'],
		['monthly', 'Bulanan']
	] as const;
	const subscribed = $derived(!!result && subscriptions.includes(result.code));
	let regime = $state('');
	const filtered = $derived(
		(data?.by_regime ?? [])
			.filter((r) => (!kind || r.kind === kind) && (!regime || r.regime === regime))
			.sort((a, b) => b.n - a.n)
	);
	function alertKey(code: string, e: { kind: string; date: string; status: string }) {
		return [code, e.kind, e.date, e.status].join('|');
	}
	async function toggle() {
		if (!result) return;
		const code = result.code;
		if (subscribed) {
			subscriptions = subscriptions.filter((s) => s !== code);
			message = 'Notifikasi browser dimatikan.';
		} else {
			if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted') {
				message = 'Browser belum memberi izin notifikasi. Riwayat tetap tersedia.';
				return;
			}
			const baseline = (result?.code === code ? result.pattern_lab?.alerts : []) ?? [];
			save(
				'pattern-seen-' + code,
				baseline.map((e) => alertKey(code, e))
			);
			subscriptions = [...subscriptions, code];
			message = 'Notifikasi aktif saat chart saham ini terbuka.';
		}
		save('pattern-alerts', subscriptions);
	}
	$effect(() => {
		if (
			!result ||
			!subscribed ||
			!('Notification' in window) ||
			Notification.permission !== 'granted'
		)
			return;
		const key = 'pattern-seen-' + result.code;
		const seen = new Set(read<string[]>(key, []));
		for (const e of result.pattern_lab?.alerts ?? []) {
			const id = alertKey(result.code, e);
			if (seen.has(id) || e.status === 'failed') continue;
			try {
				new Notification(result.code + ' · ' + alerts[e.status], {
					body: e.kind + ' · ' + fmtDateStr(e.date),
					tag: id
				});
				seen.add(id);
			} catch {
				message = 'Notifikasi sistem tidak tersedia di browser ini. Cek riwayat di panel.';
				break;
			}
		}
		save(key, [...seen].slice(-200));
	});
</script>

<details class="lab">
	<summary>Riset pola lanjutan</summary>
	{#if data}
		<details open>
			<summary>Pattern Confluence Score</summary>
			<p>
				Skor 0–100 pada penutupan terakhir. Bobot yang datanya kosong tidak menyumbang poin. Arus
				asing adalah proksi partisipasi, dan skor belum dikalibrasi sebagai peluang menang.
			</p>
			{#if subject}
				<strong
					>{subject.kind} · {subject.score}/100 · {subject.side === 'up' ? 'Naik' : 'Turun'}</strong
				>
				<dl>
					{#each subject.parts as [label, max, value]}<div>
							<dt>{label}</dt>
							<dd>{value === null ? 'Data kosong' : value + ' / ' + max}</dd>
						</div>{/each}
				</dl>
			{:else if kind}<p>
					Skor butuh pola aktif dengan arah yang diketahui. Pola dua arah menunggu breakout.
				</p>{/if}
			<div class="list">
				{#each data.scores as row}
					<button type="button" onclick={() => choose(row.kind)}
						>{row.kind} <b>{row.score}/100</b><small>Data tersedia {row.coverage}/100</small
						></button
					>
				{:else}<p>Belum ada pola aktif yang bisa dinilai.</p>{/each}
			</div>
		</details>
		<details>
			<summary>Market Regime Filter</summary>
			<p>
				IHSG hari ini {data.regime ?? 'belum tersedia'}. Perubahan 20 bar di atas 2% bullish, di
				bawah −2% bearish, dan sisanya sideways. Simulasi beli dari harga buka berikutnya hingga
				tutup bar ke-10, biaya 0,4%.
			</p>
			<label
				>Kondisi IHSG<select class="ml-select" bind:value={regime}
					><option value="">Semua kondisi</option><option>bullish</option><option>sideways</option
					><option>bearish</option></select
				></label
			>
			<div class="list">
				{#each filtered as row}
					<p>
						<b>{row.kind} · {row.regime}</b><br />{row.n} kejadian · {fmtNum(row.mean, 2)}% rerata · {row.wins}
						positif
					</p>
				{:else}<p>Belum ada hasil untuk filter ini.</p>{/each}
			</div>
		</details>
		<details>
			<summary>Multi-Timeframe Analysis</summary>
			<p>
				Pola harian mengikuti pilihan chart. Pola mingguan dan bulanan memakai enam bar terakhir
				yang selesai. Data bulanan tersedia untuk rentang riwayat chart ini.
			</p>
			<p>Harian · {kind || 'Pilih pola'}</p>
			{#each timeframes as [key, label]}
				<h4>{label}</h4>
				{#each data.timeframe[key] as row}
					<p>
						{row.kind} · {row.direction === 'up'
							? 'Naik'
							: row.direction === 'down'
								? 'Turun'
								: 'Arah terbuka'}{#if subject && row.direction}
							· {row.direction === subject.side ? 'Searah' : 'Berlawanan'}{/if}<br /><small
							>{fmtDateStr(row.changed)}</small
						>
					</p>
				{:else}<p>Belum ada pola aktif.</p>{/each}
			{/each}
		</details>
		<details>
			<summary>Pattern Alert dan False Breakout</summary>
			<button type="button" onclick={toggle}
				>{subscribed ? 'Matikan' : 'Aktifkan'} notifikasi {result?.code}</button
			>
			<p>
				Notifikasi kandidat dan breakout baru saat chart ini terbuka. Riwayat mencakup lima bar
				terakhir. Breakout gagal ditandai ketika aturan pola mencatat harga kembali ke dalam
				batasnya.
			</p>
			{#if message}<p role="status">{message}</p>{/if}
			<div class="list">
				{#each data.weak_breakouts ?? [] as warning}
					<p>
						<b>Volume breakout di bawah rata-rata 20 bar</b> · {warning.kind}<br /><small
							>{fmtDateStr(warning.date)} · {fmtNum(warning.ratio, 2)}×</small
						>
					</p>
				{/each}
				{#each data.alerts as alert}
					<p>
						<b>{alerts[alert.status]}</b> · {alert.kind}<br /><small>{fmtDateStr(alert.date)}</small
						>
					</p>
				{:else}<p>Tidak ada kejadian dalam lima bar terakhir.</p>{/each}
			</div>
		</details>
		<details>
			<summary>Time Cycle Analysis</summary>
			<p>
				Median jarak antarpivot dari bar harian yang sudah ditutup. Angka menunjukkan perkiraan
				waktu berdasarkan sampel lokal.
			</p>
			{#each data.cycles as cycle}
				<p>
					<b>{cycle.pivot === 'high' ? 'Puncak' : 'Dasar'}</b> · {fmtNum(cycle.interval, 1)} bar · {cycle.samples}
					interval<br />Pivot terakhir {fmtDateStr(cycle.as_of)} · {cycle.remaining > 0
						? 'Perkiraan ' + fmtNum(cycle.remaining, 1) + ' bar lagi'
						: 'Median interval sudah tercapai'}
				</p>
			{:else}<p>Pivot terkonfirmasi belum cukup.</p>{/each}
		</details>
		<details>
			<summary>Walk-Forward Validation</summary>
			<p>
				Di setiap putaran, pilih pola dengan rerata tertinggi dari 180 bar latihan dan minimal tiga
				kejadian. Evaluasi pada 40 bar berikutnya. Hanya outcome 10 bar yang selesai di
				masing-masing jendela, biaya 0,4%.
			</p>
			{#each data.folds as fold}
				<p>
					<b>{fold.kind}</b> · {fmtDateStr(fold.start)} – {fmtDateStr(fold.end)}<br />Latihan {fmtNum(
						fold.train_mean,
						2
					)}% dari {fold.train_n} kejadian<br />Uji {fold.mean === null
						? 'tanpa sampel'
						: fmtNum(fold.mean, 2) + '% · ' + fold.wins + ' positif dari ' + fold.n}
				</p>
			{:else}<p>Riwayat belum memenuhi minimum sampel latihan.</p>{/each}
		</details>
	{:else}<p>Data riset lanjutan belum tersedia untuk chart ini.</p>{/if}
</details>

<style>
	details {
		min-width: 0;
		border-bottom: 1px solid var(--border);
		padding: 4px 0;
	}
	.lab > summary {
		color: var(--mint);
	}
	summary {
		cursor: pointer;
		font-weight: 600;
		padding: 9px 0;
	}
	p,
	small,
	dt {
		color: var(--fg-muted);
		line-height: 1.5;
	}
	p {
		margin: 5px 0;
	}
	label {
		display: grid;
		gap: 4px;
	}
	select,
	button {
		width: 100%;
		min-height: 34px;
	}
	button {
		display: block;
		text-align: left;
		padding: 6px 0;
		border-bottom: 1px solid var(--border);
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		color: var(--mint);
	}
	button b {
		float: right;
	}
	small {
		display: block;
	}
	dl {
		margin: 6px 0;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 3px 0;
	}
	dd {
		margin: 0;
		text-align: right;
	}
	.list {
		max-height: 225px;
		overflow: auto;
	}
	@media (max-width: 800px) {
		summary,
		select,
		button {
			min-height: 44px;
		}
	}
</style>
