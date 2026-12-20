<script lang="ts">
	import type { LayoutProps } from './$types';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import Terminal from '#lib/terminal/Terminal.svelte';
	import '../app.css';
	import '#lib/terminal/terminal.css';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Market Labs</title>
	<meta
		name="description"
		content="Riset saham IDX berdasarkan valuasi industri dan zona Fibonacci pada harga penutupan."
	/>
</svelte:head>

<Terminal>
	{@render children()}
</Terminal>
<CommandPalette />
