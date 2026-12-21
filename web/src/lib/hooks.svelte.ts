import { addToWatchlist, removeFromWatchlist } from '#lib/api.ts';
import {
	createQuery,
	mutateKey,
	mutateMatch,
	type QueryOptions,
	type QueryResult
} from '#lib/query.svelte.ts';
import type {
	ChartResearch,
	ForeignFlow,
	Freshness,
	MarketLeaders,
	MarketOverview,
	SmartMoneyPatternsBoard,
	TechnicalChart,
	ValueScreenerResponse,
	WatchlistRow
} from '#lib/types.ts';

const REFRESH = 30_000;

type MaybeGetter<T> = T | (() => T);

function read<T>(value: MaybeGetter<T>): T {
	return typeof value === 'function' ? (value as () => T)() : value;
}

/** Kode emiten -> potongan path, atau `null` bila kode belum ada. */
function stockPath(code: MaybeGetter<string | null>, suffix: string): string | null {
	const c = read(code);
	return c ? `/api/stocks/${encodeURIComponent(c)}${suffix}` : null;
}

function useQuery<T>(
	source: string | null | (() => string | null),
	options: QueryOptions = {}
): QueryResult<T> {
	return createQuery<T>(source, options);
}

const WATCHLIST_KEY = '/api/watchlist';

/** Muat ulang data emiten dan screener setelah watchlist diperbarui. */
function invalidateDerived(): void {
	mutateMatch((key) => key.startsWith('/api/stocks') || key.startsWith('/api/screener'));
}

export function useMarketOverview() {
	return useQuery<MarketOverview>('/api/market/overview', { refreshInterval: REFRESH });
}

export function useValueScreener(params: () => string = () => '') {
	return useQuery<ValueScreenerResponse>(() => '/api/screener/value' + params(), {
		refreshInterval: 60_000
	});
}

export function useWatchlist(codes?: MaybeGetter<string | undefined>) {
	return useQuery<WatchlistRow[]>(
		() => {
			const c = codes === undefined ? undefined : read(codes);
			return `/api/watchlist${c ? `?codes=${encodeURIComponent(c)}` : ''}`;
		},
		{ refreshInterval: REFRESH }
	);
}

export function useMarketLeaders(
	metric: MaybeGetter<'volume' | 'value' | 'frequency'>,
	limit: MaybeGetter<number> = 5
) {
	return useQuery<MarketLeaders>(
		() => `/api/market/leaders?metric=${read(metric)}&limit=${read(limit)}`,
		{ refreshInterval: REFRESH }
	);
}

export function useTechnical(code: MaybeGetter<string | null>) {
	return useQuery<TechnicalChart>(() => stockPath(code, '/technical'), {
		refreshInterval: REFRESH
	});
}

export function useChartResearch(code: () => string | null, horizon: () => number) {
	return useQuery<ChartResearch | null>(
		() =>
			code() ? '/api/chart-tools/' + encodeURIComponent(code()!) + '?horizon=' + horizon() : null,
		{ refreshInterval: 300000 }
	);
}

export function useForeignFlow(days: MaybeGetter<number> = 20, enabled = () => true) {
	return useQuery<ForeignFlow>(() => (enabled() ? `/api/foreign-flow?days=${read(days)}` : null), {
		refreshInterval: REFRESH
	});
}

export function useAddToWatchlist() {
	return async (codes: string[]): Promise<WatchlistRow[]> => {
		const rows = await addToWatchlist(codes);
		await mutateKey(WATCHLIST_KEY, rows, { revalidate: false });
		invalidateDerived();
		return rows;
	};
}

export function useRemoveFromWatchlist() {
	return async (code: string): Promise<WatchlistRow[]> => {
		const rows = await removeFromWatchlist(code);
		await mutateKey(WATCHLIST_KEY, rows, { revalidate: false });
		invalidateDerived();
		return rows;
	};
}

export function useSmartMoneyPatternsBoard(enabled = () => true) {
	return useQuery<SmartMoneyPatternsBoard>(() => (enabled() ? '/api/smart-money/patterns' : null), {
		refreshInterval: 1_800_000
	});
}

export function useFreshness() {
	return useQuery<Freshness>('/api/freshness', {
		refreshInterval: 60_000,
		shouldRetryOnError: false
	});
}
