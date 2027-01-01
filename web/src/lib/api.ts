import type { StockSearchResult, WatchlistRow } from '#lib/types.ts';

export const API_BASE: string =
	(import.meta.env.PUBLIC_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
	'http://localhost:8000';

export class ApiError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
		this.name = 'ApiError';
	}
}

async function parseError(res: Response): Promise<ApiError> {
	let detail = res.statusText;
	try {
		const body = await res.json();
		detail = body?.detail ?? detail;
	} catch {
		// respons tanpa badan JSON: pertahankan statusText
	}
	return new ApiError(res.status, detail);
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
	const res = await fetch(`${API_BASE}${path}`, {
		headers: { Accept: 'application/json' },
		cache: 'no-store',
		signal
	});
	if (!res.ok) throw await parseError(res);
	return res.json() as Promise<T>;
}

/** Fetcher untuk helper query: kuncinya adalah path API. */
export const fetcher = <T>(path: string, signal?: AbortSignal): Promise<T> => get<T>(path, signal);

export type PaperOrder = {
	id: string;
	code: string;
	lots: number;
	entry_price: number;
	stop: number | null;
	target: number | null;
	note: string;
	setup_tag?: string | null;
};

export type PaperPosition = PaperOrder & {
	opened_at: string;
	closed_at: string | null;
	exit_price: number | null;
	exit_note: string | null;
	entry_cost_cents: number;
	net_pnl_cents: number | null;
};

export function paperPositions() {
	return get<PaperPosition[]>('/api/paper/positions');
}

export async function savePaperSetup(id: string, setupTag: string | null): Promise<PaperPosition> {
	const res = await fetch(`${API_BASE}/api/paper/positions/${encodeURIComponent(id)}/setup`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ setup_tag: setupTag })
	});
	if (!res.ok) throw await parseError(res);
	return res.json() as Promise<PaperPosition>;
}

export async function savePaperPosition(
	order: PaperOrder | { id: string; exit_price: number; exit_note: string }
): Promise<PaperPosition> {
	const closing = 'exit_price' in order;
	const path = closing
		? `/api/paper/positions/${encodeURIComponent(order.id)}/close`
		: '/api/paper/positions';
	const res = await fetch(API_BASE + path, {
		method: closing ? 'PUT' : 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(order)
	});
	if (!res.ok) throw await parseError(res);
	return res.json() as Promise<PaperPosition>;
}

/** Cari emiten by kode atau nama (untuk command palette). Q kosong -> []. */
export async function searchStocks(q: string, limit = 8): Promise<StockSearchResult[]> {
	const p = new URLSearchParams({ q, limit: String(limit) });
	return get<StockSearchResult[]>(`/api/search?${p}`);
}

/** Add tickers to the persisted watchlist; returns the updated rows. */
export async function addToWatchlist(codes: string[]): Promise<WatchlistRow[]> {
	const res = await fetch(`${API_BASE}/api/watchlist`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ codes })
	});
	if (!res.ok) throw await parseError(res);
	return res.json() as Promise<WatchlistRow[]>;
}

/** Remove one ticker from the persisted watchlist; returns the updated rows. */
export async function removeFromWatchlist(code: string): Promise<WatchlistRow[]> {
	const res = await fetch(`${API_BASE}/api/watchlist/${encodeURIComponent(code)}`, {
		method: 'DELETE'
	});
	if (!res.ok) throw await parseError(res);
	return res.json() as Promise<WatchlistRow[]>;
}

export type WatchlistPriceRule = { level: number; direction: 'above' | 'below' };

export function getWatchlistPriceRules(signal?: AbortSignal) {
	return get<Record<string, WatchlistPriceRule>>('/api/watchlist/alerts', signal);
}

export async function setWatchlistPriceRule(
	code: string,
	rule?: WatchlistPriceRule
): Promise<void> {
	const path = `/api/watchlist/alerts/${encodeURIComponent(code)}`;
	const res = await fetch(
		`${API_BASE}${path}`,
		rule
			? {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(rule)
				}
			: { method: 'DELETE' }
	);
	if (!res.ok) throw await parseError(res);
}
