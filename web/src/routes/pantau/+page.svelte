<script lang="ts">
	import { tick } from 'svelte';
	import Workspace from '#lib/terminal/Workspace.svelte';
	import WatchlistTable from '#lib/components/WatchlistTable.svelte';

	let selected = $state<string | null>(null);
	let preview = $state<HTMLDivElement>();

	async function selectStock(code: string) {
		selected = code;
		await tick();
		preview?.scrollIntoView({ block: 'start' });
	}
</script>

<svelte:head><title>Watchlist ? Market Labs</title></svelte:head>

<main class="watchlist-workspace">
	<div class="watchlist-panel">
		<h1 class="text-xl font-bold tracking-tight">Watchlist</h1>
		<WatchlistTable onSelect={selectStock} {selected} showAlerts />
	</div>
	{#if selected}
		<div class="watchlist-preview" bind:this={preview}>
			<Workspace code={selected} compact />
		</div>
	{/if}
</main>

<style>
	.watchlist-workspace {
		height: 100%;
		overflow: auto;
		scrollbar-width: thin;
	}
	.watchlist-panel {
		display: flex;
		flex-direction: column;
		gap: 12px;
		height: 100%;
		min-height: 360px;
	}
	.watchlist-preview {
		margin-top: 12px;
		min-height: min(100%, 28rem);
	}
</style>
