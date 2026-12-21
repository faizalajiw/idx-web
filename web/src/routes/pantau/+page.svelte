<script lang="ts">
	import Workspace from '#lib/terminal/Workspace.svelte';
	import WatchlistTable from '#lib/components/WatchlistTable.svelte';

	let selected = $state<string | null>(null);
</script>

<svelte:head><title>Watchlist ? Market Labs</title></svelte:head>

<main class="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6 lg:py-8">
	<h1 class="text-2xl font-bold tracking-tight">Watchlist</h1>
	<WatchlistTable onSelect={(code) => (selected = code)} {selected} />
	{#if selected}<Workspace code={selected} compact />{/if}
</main>
