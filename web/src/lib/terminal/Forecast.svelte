<script lang="ts">
	import type { Projection } from '#lib/types.ts';
	import { amount, percent } from './research.svelte.ts';
	let { data }: { data: Projection } = $props();
	const min = $derived(Math.min(data.base, ...data.bands.flat()));
	const max = $derived(Math.max(data.base, ...data.bands.flat()));
	const y = (value: number) => (max === min ? 60 : 110 - (100 * (value - min)) / (max - min));
	const paths = $derived(
		data.bands.map((band) =>
			[data.base, ...band].map((price, index) => [(index * 240) / data.horizon, y(price)].join(','))
		)
	);
	let scenario = $state(1);
	const names = ['Bearish · P10', 'Median · P50', 'Bullish · P90'];
</script>

<svg
	viewBox="0 0 240 125"
	role="img"
	aria-label="Simulasi harga dari sesi 0 sampai sesi {data.horizon}"
>
	<polygon
		points={[...paths[0], ...[...paths[2]].reverse()].join(' ')}
		fill="var(--mint)"
		opacity=".09"
	/>
	<line
		x1="0"
		x2="240"
		y1={y(data.base)}
		y2={y(data.base)}
		stroke="var(--muted)"
		stroke-dasharray="4 4"
	/>
	{#each paths as path, i (i)}<polyline
			points={path.join(' ')}
			fill="none"
			stroke={['var(--down)', 'var(--fg)', 'var(--mint)'][i]}
			stroke-width={scenario === i ? 2 : 1}
			opacity={scenario === i ? 1 : 0.55}
		/>{/each}
</svg>
<div class="axis"><span>Awal {amount(data.base)}</span><span>+{data.horizon} sesi</span></div>
{#each names as label, i (label)}
	<button aria-pressed={scenario === i} onclick={() => (scenario = i)}
		>{label}<b>{amount(data.bands[i].at(-1))}</b></button
	>
{/each}
<p>
	1.000 simulasi dari sampel ulang return harian hingga 252 sesi terakhir. Garis menunjukkan
	persentil harga tiap sesi.
</p>
<strong>Pola historis serupa</strong>
<p>
	Median perubahan pada {data.horizon} sesi berikutnya dari 20 pola lima sesi terdekat
	<b>{percent(data.similar_pct)}</b>.
</p>
<p>
	Uji arah pola serupa · {data.hits} benar dari {data.tested} periode historis terpisah. {data.tested <
	10
		? 'Sampel terbatas.'
		: ''}
</p>

<style>
	svg {
		display: block;
		width: 100%;
		margin-top: 8px;
	}
	.axis,
	button {
		display: flex;
		justify-content: space-between;
	}
	.axis,
	p {
		color: var(--muted);
		margin-bottom: 10px;
	}
	button {
		width: 100%;
		padding: 7px 4px;
	}
	b {
		font-family: var(--font-geist-mono);
	}
	[aria-pressed='true'] {
		background: var(--wash);
		color: var(--mint);
	}
	p {
		margin-top: 8px;
	}
</style>
