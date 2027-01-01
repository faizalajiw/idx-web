import { PAPER_MONITOR_HISTORY_LIMIT } from '#lib/paper-monitor.ts';
import { createQuery } from '#lib/query.svelte.ts';
import type { PriceBar } from '#lib/types.ts';

export function usePaperHistory(code: () => string | null) {
	return createQuery<PriceBar[]>(
		() => {
			const symbol = code();
			return symbol
				? `/api/stocks/${encodeURIComponent(symbol)}/history?limit=${PAPER_MONITOR_HISTORY_LIMIT}`
				: null;
		},
		{ refreshInterval: 300_000, shouldRetryOnError: false }
	);
}
