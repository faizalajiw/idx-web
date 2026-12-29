<script lang="ts">
	import { onMount } from 'svelte';
	import { X } from '@lucide/svelte';
	import { createChart, LineSeries, LineStyle } from 'lightweight-charts';
	import { useTechnical } from '#lib/hooks.svelte.ts';
	import { fmtDateStr } from '#lib/format.ts';
	import type { IndicatorBar } from '#lib/types.ts';
	import { percent } from './research.svelte.ts';

	let { code, bars, close }: { code: string; bars: IndicatorBar[]; close: () => void } = $props();
	let dialog: HTMLDialogElement;
	let canvas = $state<HTMLDivElement>();
	let input = $state('');
	let symbol = $state<string | null>(null);
	let sessions = $state(60);
	const candidate = $derived(input.trim().toUpperCase());
	const valid = $derived(/^[A-Z0-9]{4}$/.test(candidate) && candidate !== code);
	const other = useTechnical(() => symbol);
	const matched = $derived.by(() => {
		if (!symbol || other.error || other.data?.code !== symbol) return [];
		const prices = new Map(other.data.bars.map((bar) => [bar.date, bar.close]));
		return bars
			.flatMap((bar) => {
				const price = prices.get(bar.date);
				return price != null && Number.isFinite(price) && price > 0
					? [{ date: bar.date, base: bar.close!, other: price }]
					: [];
			})
			.slice(-sessions);
	});
	const first = $derived(matched[0]);
	const last = $derived(matched.at(-1));
	const value = (price: number, start: number) => (price / start - 1) * 100;

	onMount(() => dialog.showModal());

	$effect(() => {
		if (!canvas || !first || matched.length < 2) return;
		const css = getComputedStyle(canvas);
		const token = (name: string) => css.getPropertyValue(name).trim();
		const chart = createChart(canvas, {
			autoSize: true,
			layout: { background: { color: token('--bg-card') }, textColor: token('--muted') },
			grid: {
				vertLines: { color: token('--chart-grid') },
				horzLines: { color: token('--chart-grid') }
			},
			localization: { locale: 'id-ID', priceFormatter: percent },
			timeScale: { borderColor: token('--border') },
			rightPriceScale: { borderColor: token('--border') }
		});
		for (const key of ['base', 'other'] as const) {
			const series = chart.addSeries(LineSeries, {
				color: key === 'base' ? token('--mint') : '#669afb',
				lineStyle: key === 'base' ? LineStyle.Solid : LineStyle.Dashed,
				lineWidth: 2,
				priceLineVisible: false
			});
			series.setData(
				matched.map((point) => ({ time: point.date, value: value(point[key], first[key]) }))
			);
		}
		chart.timeScale().fitContent();
		return () => chart.remove();
	});
</script>

<dialog class="ml-dialog" bind:this={dialog} aria-label="Bandingkan saham" onclose={close}>
	<header>
		<h2>Bandingkan saham</h2>
		<button
			class="ml-icon"
			type="button"
			aria-label="Tutup perbandingan"
			onclick={() => dialog.close()}><X size={17} /></button
		>
	</header>
	<form
		onsubmit={(event) => {
			event.preventDefault();
			if (valid) symbol = candidate;
		}}
	>
		<label
			>Emiten pembanding
			<input
				class="ml-input"
				bind:value={input}
				maxlength="4"
				placeholder={code === 'BBCA' ? 'BBRI' : 'BBCA'}
				autocapitalize="characters"
				autocomplete="off"
				spellcheck="false"
			/>
		</label>
		<button class="ml-btn" type="submit" disabled={!valid || candidate === symbol}
			>Bandingkan</button
		>
		<label
			>Rentang
			<select class="ml-select" bind:value={sessions}>
				{#each [20, 60, 120, 250] as count (count)}<option value={count}>{count} sesi</option
					>{/each}
			</select>
		</label>
	</form>
	{#if candidate === code}<p class="text-muted">Pilih kode yang berbeda dari {code}.</p>{/if}
	{#if !symbol}
		<p class="text-muted">Masukkan kode saham untuk membandingkannya dengan {code}.</p>
	{:else if other.error}
		<p role="status">
			Riwayat {symbol} gagal dimuat. Periksa kode saham atau
			<button class="mint" onclick={() => void other.mutate()}>coba lagi</button>.
		</p>
	{:else if other.data?.code !== symbol}
		<p role="status">Memuat riwayat {symbol}…</p>
	{:else if !first || !last || matched.length < 2}
		<p role="status">Perbandingan membutuhkan minimal dua tanggal penutupan yang sama.</p>
	{:else}
		<div class="legend" aria-label="Ringkasan perbandingan">
			<span class="base">{code} <b class="ml-num">{percent(value(last.base, first.base))}</b></span>
			<span class="other"
				>{symbol} <b class="ml-num">{percent(value(last.other, first.other))}</b></span
			>
		</div>
		<p class="text-muted">
			{fmtDateStr(first.date)} – {fmtDateStr(last.date)} · {matched.length} sesi bersama
		</p>
		<div class="comparison-canvas" bind:this={canvas}></div>
		<footer class="text-muted">
			<span>Perubahan harga penutupan dari 0% pada awal rentang.</span>
			<a href="https://www.tradingview.com/" target="_blank" rel="noreferrer"
				>TradingView Lightweight Charts™</a
			>
		</footer>
	{/if}
</dialog>

<style>
	dialog.ml-dialog {
		width: min(760px, 96vw);
	}
	form,
	.legend,
	footer {
		display: flex;
		align-items: end;
		flex-wrap: wrap;
		gap: 8px 12px;
	}
	label {
		display: grid;
		gap: 4px;
	}
	input {
		width: 128px;
		text-transform: uppercase;
	}
	.legend {
		margin-top: 14px;
		font-weight: 650;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.legend span::before {
		content: '';
		width: 16px;
		border-top: 2px solid currentColor;
	}
	.base {
		color: var(--mint);
	}
	.other {
		color: #669afb;
	}
	.legend .other::before {
		border-top-style: dashed;
	}
	p {
		margin-top: 6px;
	}
	.comparison-canvas {
		height: min(48dvh, 380px);
		margin: 8px 0;
	}
	footer {
		justify-content: space-between;
		font-size: 11px;
	}
	@media (max-width: 640px) {
		dialog.ml-dialog {
			width: 100%;
		}
		form :is(button, input, select) {
			min-height: 44px;
		}
	}
</style>
