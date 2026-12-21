<script lang="ts">
	import { research, bands } from './research.svelte.ts';
	const lab = research();
</script>

<label
	>Zona Fibonacci<select bind:value={lab.band}
		>{#each bands as band (band)}<option value={band}
				>{band.replaceAll('.', ',').replace('-', '–')}%</option
			>{/each}</select
	></label
>
<label
	>Periode swing<select bind:value={lab.lookback}
		>{#each [30, 60, 90] as n (n)}<option value={n}>{n} sesi</option>{/each}</select
	></label
>
