<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { ChevronLeft, ChevronRight, History, Pause, Play, RotateCcw, X } from '@lucide/svelte';
	import type { IndicatorBar } from '#lib/types.ts';
	import { fmtCompact, fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import { amount, percent } from './research.svelte.ts';
	import { plot, type Options } from './chart.ts';

	let {
		code,
		history,
		options,
		close
	}: {
		code: string;
		history: IndicatorBar[];
		options: Options;
		close: () => void;
	} = $props();

	let dialog: HTMLDialogElement;
	let node: HTMLDivElement;
	const last = $derived(history.length - 1);
	let start = $state(untrack(() => Math.max(0, last - 20)));
	let cursor = $state(untrack(() => start));
	let playing = $state(false);
	let speed = $state(1);
	let hovered = $state<IndicatorBar>();
	const shown = $derived(history.slice(0, cursor + 1));
	const session = $derived(history[cursor]);
	const active = $derived(hovered ?? session);
	const change = $derived((session.close! / history[start].close! - 1) * 100);
	const overlays = ['ma', 'volume', 'rsi'] as const;
	const names = { ma: 'MA 20/50', volume: 'Volume', rsi: 'RSI 14' };
	let settings = $state(untrack(() => ({ ...options, sr: false, fib: false })));

	function goTo(index: number) {
		playing = false;
		hovered = undefined;
		cursor = Math.max(0, Math.min(last, index));
		if (cursor < start) start = cursor;
	}

	function stepByKey(event: KeyboardEvent) {
		if (
			event.target instanceof HTMLSelectElement ||
			event.target instanceof HTMLInputElement ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return;
		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			event.preventDefault();
			goTo(cursor + (event.key === 'ArrowRight' ? 1 : -1));
		}
	}

	onMount(() => dialog.showModal());

	$effect(() => {
		if (!playing) return;
		const timer = window.setInterval(() => {
			hovered = undefined;
			if (cursor < last) cursor++;
			if (cursor === last) playing = false;
		}, 1500 / speed);
		return () => window.clearInterval(timer);
	});

	$effect(() => {
		if (!node || !dialog.open) return;
		const graph = plot(
			node,
			shown,
			undefined,
			settings,
			[],
			{ events: [], activity: [], flow: false, transactions: false },
			(bar) => (hovered = bar),
			() => {}
		);
		return () => graph.remove();
	});
</script>

<svelte:document
	onvisibilitychange={() => {
		if (document.hidden) playing = false;
	}}
/>
<svelte:window onkeydown={stepByKey} />
<dialog bind:this={dialog} aria-label="Replay Chart" onclose={close}>
	<header>
		<h2><History size={17} />Replay Chart</h2>
		<b>{code}</b>
		<span class="ml-num">{fmtDateStr(session.date)}</span>
		<button
			class="ml-icon"
			aria-label="Keluar dari replay"
			title="Keluar (Esc)"
			onclick={() => dialog.close()}><X size={18} /></button
		>
	</header>

	<div class="controls">
		<label
			>Mulai
			<select
				class="ml-select"
				aria-label="Sesi awal replay"
				value={history[start].date}
				onchange={(event) => {
					start = history.findIndex((bar) => bar.date === event.currentTarget.value);
					goTo(start);
				}}
			>
				{#each history as bar, i (bar.date)}
					{#if i < last}<option value={bar.date}>{fmtDateStr(bar.date)}</option>{/if}
				{/each}
			</select>
		</label>
		<div class="transport">
			<button
				class="ml-icon"
				aria-label="Ulangi dari awal"
				title="Ulangi dari awal"
				onclick={() => goTo(start)}><RotateCcw size={16} /></button
			>
			<button
				class="ml-icon"
				aria-label="Sesi sebelumnya"
				title="Sesi sebelumnya (←)"
				disabled={cursor === 0}
				onclick={() => goTo(cursor - 1)}><ChevronLeft size={19} /></button
			>
			<button
				class="ml-btn play"
				aria-label={playing ? 'Jeda replay' : 'Putar replay'}
				title={playing ? 'Jeda' : 'Putar'}
				onclick={() => {
					if (cursor === last) goTo(start);
					playing = !playing;
				}}
			>
				{#if playing}<Pause size={16} />{:else}<Play size={16} />{/if}
			</button>
			<button
				class="ml-icon"
				aria-label="Sesi berikutnya"
				title="Sesi berikutnya (→)"
				disabled={cursor === last}
				onclick={() => goTo(cursor + 1)}><ChevronRight size={19} /></button
			>
			<select class="ml-select" aria-label="Kecepatan replay" bind:value={speed}>
				{#each [0.5, 1, 2] as rate (rate)}
					<option value={rate}>{String(rate).replace('.', ',')}×</option>
				{/each}
			</select>
		</div>
		<div class="switches">
			{#each overlays as overlay (overlay)}
				<button
					class="ml-btn"
					aria-pressed={settings[overlay]}
					onclick={() => (settings[overlay] = !settings[overlay])}>{names[overlay]}</button
				>
			{/each}
		</div>
	</div>

	<div class="timeline">
		<input
			type="range"
			aria-label="Posisi replay"
			aria-valuetext={fmtDateStr(session.date) ?? session.date}
			min="0"
			max={last}
			value={cursor}
			oninput={(event) => goTo(event.currentTarget.valueAsNumber)}
		/>
		<span>{cursor === last ? 'Sesi terakhir' : '+' + (cursor - start) + ' sesi'}</span>
		<strong class="ml-num">{fmtNum(session.close)}</strong>
		<span class={trendClass(change)} title="Perubahan sejak sesi awal">{percent(change)}</span>
	</div>
	<div class="quotes ml-num">
		<span>{fmtDateStr(active.date)}</span>
		{#if active.open == null}<span>Open tidak tersedia</span>{:else}<span
				>O {fmtNum(active.open)}</span
			>{/if}
		<span>H {fmtNum(active.high)}</span>
		<span>L {fmtNum(active.low)}</span>
		<span>C {fmtNum(active.close)}</span>
		{#if settings.volume}<span>Vol {fmtCompact(active.volume).replace('.', ',')}</span>{/if}
		{#if settings.ma}<span class="short">MA20 {amount(active.ma_short)}</span><span class="long"
				>MA50 {amount(active.ma_long)}</span
			>{/if}
		{#if settings.rsi}<span class="rsi">RSI {amount(active.rsi)}</span>{/if}
	</div>
	<div class="replay-canvas" bind:this={node}></div>
	<footer>
		<span
			>Perubahan dari penutupan {fmtDateStr(history[start].date)} · {fmtNum(
				history[start].close
			)}</span
		>
		<a href="https://www.tradingview.com/" target="_blank" rel="noreferrer"
			>TradingView Lightweight Charts™ © 2026 TradingView, Inc.</a
		>
	</footer>
</dialog>

<style>
	dialog {
		inset: 0;
		width: 100%;
		height: 100dvh;
		max-width: none;
		max-height: none;
		background: var(--bg-card);
		color: var(--fg);
		padding: 0;
		overflow: auto;
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: var(--bg);
	}
	header,
	.controls,
	.timeline,
	.quotes,
	footer,
	h2,
	label,
	.transport,
	.switches {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	header,
	.controls,
	.timeline,
	.quotes,
	footer {
		padding: 8px 14px;
		flex-wrap: wrap;
	}
	header,
	.controls,
	.timeline {
		border-bottom: 1px solid var(--border);
	}
	header,
	.controls {
		gap: 16px;
	}
	header button,
	.switches {
		margin-left: auto;
	}
	h2,
	strong {
		font-weight: 650;
		font-size: 16px;
	}
	h2 :global(svg),
	header b {
		color: var(--mint);
	}
	.play {
		justify-content: center;
		background: var(--mint);
		color: var(--bg);
	}
	.play:hover {
		background: var(--mint);
		color: var(--bg);
		opacity: 0.85;
	}
	input {
		flex: 1;
		min-width: 80px;
		accent-color: var(--mint);
		cursor: pointer;
	}
	.quotes,
	footer {
		color: var(--muted);
		font-size: 11px;
		gap: 4px 12px;
	}
	.short {
		color: #dfa64c;
	}
	.long {
		color: #669afb;
	}
	.rsi {
		color: var(--chart-rsi);
	}
	.replay-canvas {
		flex: 1;
		min-height: 180px;
		position: relative;
	}
	footer {
		justify-content: space-between;
	}
	@media (max-width: 780px) {
		header,
		.controls,
		.timeline,
		.quotes,
		footer {
			padding: 5px 9px;
			gap: 5px 8px;
		}
		h2,
		strong {
			font-size: 14px;
		}
		.switches {
			margin-left: 0;
		}
		.transport {
			gap: 4px;
		}
		.transport button,
		header button {
			width: 40px;
			min-height: 40px;
		}
		header .ml-num {
			font-size: 11px;
		}
	}
</style>
