import { getContext, setContext } from 'svelte';
import {
	useAddToWatchlist,
	useRemoveFromWatchlist,
	useWatchlist,
	useValueScreener,
	useFreshness
} from '#lib/hooks.svelte.ts';
import type { ResearchStock } from '#lib/types.ts';
import { fmtNum } from '#lib/format.ts';

export function read<T>(key: string, fallback: T): T {
	try {
		return JSON.parse(localStorage.getItem('ml:' + key) ?? 'null') ?? fallback;
	} catch {
		return fallback;
	}
}
export function save(key: string, value: unknown) {
	try {
		localStorage.setItem('ml:' + key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}
export const bands = ['61.8-78.6', '50-61.8', '38.2-50'];
export const coneHorizons = [5, 10];
export const valuation = {
	cheap: 'Di bawah median',
	fair: 'Setara median',
	expensive: 'Di atas median'
};
export const position = { above: 'Di atas zona', inside: 'Dalam zona', below: 'Di bawah zona' };
export const amount = (n: number | null | undefined, suffix = '') =>
	n == null ? '—' : fmtNum(n, 2) + suffix;
export const percent = (n: number | null | undefined) =>
	n == null ? '—' : (n > 0 ? '+' : '') + amount(n, '%');
export const chartUrl = (code: string) => '/chart/' + encodeURIComponent(code);

class Research {
	band = $state(read('band', bands[0]));
	lookback = $state(read('lookback', 90));
	recent = $state(read<string[]>('recent', []));
	query = useValueScreener(() =>
		this.band === bands[0] && this.lookback === 90
			? ''
			: '?band=' + this.band + '&lookback=' + this.lookback
	);
	fresh = useFreshness();
	watch = useWatchlist();
	add = useAddToWatchlist();
	remove = useRemoveFromWatchlist();
	busy = $state('');
	message = $state('');
	ready = $derived(
		!!this.query.data?.price_date &&
			!this.query.error &&
			this.fresh.data?.withhold === false &&
			this.fresh.data.panel_latest === this.query.data.price_date &&
			!this.fresh.error
	);
	watched = $derived(new Set(this.watch.data?.map((s) => s.code)));
	stocks = $derived<ResearchStock[]>(
		this.query.data?.universe ??
			(this.query.data?.rows ?? []).map((s) => ({
				...s,
				valuation: 'cheap',
				position: 'inside',
				levels: {},
				change: null,
				percent: null,
				discount: null,
				distance: null,
				retracement: null,
				per: s.ratio_type === 'PER' ? s.ratio : null,
				pbv: s.ratio_type === 'PBV' ? s.ratio : null,
				support: null,
				resistance: null,
				value: null
			}))
	);
	byCode = $derived(new Map(this.stocks.map((s) => [s.code, s])));
	constructor() {
		$effect(() => {
			save('band', this.band);
			save('lookback', this.lookback);
			save('recent', this.recent);
		});
	}
	async toggle(code: string) {
		if (this.busy || !this.watch.data) return;
		this.busy = code;
		this.message = '';
		try {
			if (this.watched.has(code)) await this.remove(code);
			else await this.add([code]);
		} catch {
			this.message = 'Gagal mengubah watchlist untuk ' + code + '. Coba lagi.';
		} finally {
			this.busy = '';
		}
	}
}
const key = Symbol('research');
export const initResearch = () => setContext(key, new Research());
export const research = () => getContext<Research>(key);
