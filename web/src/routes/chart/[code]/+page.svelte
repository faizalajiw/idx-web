<script lang="ts">
	import { page } from '$app/state';
	import Workspace from '#lib/terminal/Workspace.svelte';
	const code = $derived(page.params.code!.toUpperCase());
	let insightOpen = $state(false);
</script>

<svelte:head><title>{code} · Chart · Market Labs</title></svelte:head>
{#key code}<Workspace {code} bind:insightOpen />{/key}
