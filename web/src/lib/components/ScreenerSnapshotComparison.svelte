<script lang="ts">
	import { fmtDateStr } from '#lib/format.ts';
	import { chartUrl } from '#lib/terminal/research.svelte.ts';
	import type { ScreenerSnapshot } from '#lib/screener-snapshots.ts';
	let { snapshots }: { snapshots: ScreenerSnapshot[] } = $props();
	const latest = $derived(snapshots[0]);
	const previous = $derived(snapshots[1]);
	const groups = $derived.by(() => {
		if (!latest || !previous) return [];
		const before = new Set(previous.codes);
		const after = new Set(latest.codes);
		return [
			{ name: 'Masuk', codes: latest.codes.filter((code) => !before.has(code)) },
			{ name: 'Bertahan', codes: latest.codes.filter((code) => before.has(code)) },
			{ name: 'Keluar', codes: previous.codes.filter((code) => !after.has(code)) }
		];
	});
</script>

{#if latest && previous}
	<p>
		Closing {fmtDateStr(previous.day)} ({previous.codes.length}) → {fmtDateStr(latest.day)} ({latest
			.codes.length})
	</p>
	<div class="groups">
		{#each groups as group (group.name)}
			<details>
				<summary>{group.name} ({group.codes.length})</summary>
				{#if group.codes.length}
					<ul>
						{#each group.codes as code (code)}<li><a href={chartUrl(code)}>{code}</a></li>{/each}
					</ul>
				{:else}<p class="text-muted">Tidak ada saham.</p>{/if}
			</details>
		{/each}
	</div>
{:else if latest}
	<p class="text-muted">
		Snapshot {fmtDateStr(latest.day)} berisi {latest.codes.length} saham. Simpan snapshot dari closing
		berikutnya untuk membandingkan.
	</p>
{:else}
	<p class="text-muted">Belum ada snapshot untuk pengaturan preset ini.</p>
{/if}

<style>
	.groups {
		display: grid;
		gap: 5px;
		margin: 8px 0;
	}
	summary {
		cursor: pointer;
		min-height: 44px;
		padding: 10px 4px;
		font-weight: 650;
		border-bottom: 1px solid var(--border);
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 8px;
		padding: 0;
		list-style: none;
		max-height: 220px;
		overflow: auto;
	}
	a {
		min-height: 44px;
		padding: 8px 4px;
		display: inline-flex;
		align-items: center;
		color: var(--mint);
	}
	p {
		margin: 6px 0;
	}
</style>
