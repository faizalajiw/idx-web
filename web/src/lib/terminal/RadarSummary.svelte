<script lang="ts">
	import { useSmartMoneyPatternsBoard } from '#lib/hooks.svelte.ts';
	import type { ResearchStock } from '#lib/types.ts';
	import { research } from './research.svelte.ts';

	let { stock }: { stock: ResearchStock } = $props();
	const lab = research();
	const board = useSmartMoneyPatternsBoard();
	const aligned = $derived(!board.error && board.data?.date === lab.query.data?.price_date);
	const groups = $derived(aligned ? (board.data?.groups ?? []) : []);
	const patterns = $derived([
		...(stock.tags ?? []),
		...groups.filter((g) => g.emitters.some((e) => e.code === stock.code)).map((g) => g.label)
	]);
</script>

<span
	>Radar EOD · <b>{patterns.join(' · ') || 'Belum ada pola'}</b>{#if !aligned}
		· {board.isLoading ? 'Memuat arus asing…' : 'Pola arus asing belum tersedia'}{/if}</span
>

<style>
	b {
		color: var(--fg);
		font-weight: 550;
	}
</style>
