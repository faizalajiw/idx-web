<script lang="ts">
	import { Bookmark } from '@lucide/svelte';
	import { research } from './research.svelte.ts';
	let { code }: { code: string } = $props();
	const lab = research();
	const active = $derived(lab.watched.has(code));
	const label = $derived(
		lab.watch.error
			? 'Watchlist tidak tersedia'
			: (active ? 'Hapus dari watchlist ' : 'Tambah ke watchlist ') + code
	);
</script>

<button
	class="ml-icon"
	class:mint={active}
	title={label}
	aria-label={label}
	aria-pressed={active}
	disabled={!!lab.busy || !lab.watch.data}
	onclick={() => lab.toggle(code)}
>
	<Bookmark size={16} fill={active ? 'currentColor' : 'none'} />
</button>
