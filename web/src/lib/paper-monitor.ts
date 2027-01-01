import type { PaperPosition } from '#lib/api.ts';
import { paperExitProceedsCents } from '#lib/paper-risk.ts';
import type { PriceBar } from '#lib/types.ts';

export const PAPER_MONITOR_HISTORY_LIMIT = 1000;

const wib = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta', dateStyle: 'short' });

function validPrice(price: number | null): price is number {
	return price !== null && Number.isFinite(price) && price > 0;
}

function paperTouches(position: PaperPosition, bars: PriceBar[], beforeDay?: string) {
	const openedDay = wib.format(new Date(position.opened_at));
	const sessions = bars.filter(
		(bar) => bar.date > openedDay && (!beforeDay || bar.date < beforeDay)
	);
	let incomplete = 0;
	let firstTouch: { date: string; stop: boolean; target: boolean } | null = null;
	let stopDay: string | null = null;
	let targetDay: string | null = null;
	for (const { date, high, low, close } of sessions) {
		if (
			!validPrice(high) ||
			!validPrice(low) ||
			!validPrice(close) ||
			low > close ||
			high < close
		) {
			incomplete++;
			continue;
		}
		const stop = position.stop !== null && low <= position.stop;
		const target = position.target !== null && high >= position.target;
		if (!firstTouch && (stop || target)) firstTouch = { date, stop, target };
		if (stop && !stopDay) stopDay = date;
		if (target && !targetDay) targetDay = date;
	}
	return {
		sessions: sessions.length,
		incomplete,
		truncated: bars.length === PAPER_MONITOR_HISTORY_LIMIT && bars[0].date > openedDay,
		firstTouch,
		stopDay,
		targetDay
	};
}

export function reviewPaperTouches(position: PaperPosition, history: PriceBar[]) {
	const closeTime = position.closed_at ? Date.parse(position.closed_at) : NaN;
	if (!Number.isFinite(closeTime)) return null;
	const bars = [...history].sort((a, b) => a.date.localeCompare(b.date));
	return paperTouches(position, bars, wib.format(closeTime));
}

export function monitorPaperPosition(position: PaperPosition, history: PriceBar[]) {
	const bars = [...history].sort((a, b) => a.date.localeCompare(b.date));
	const latest = bars.findLast((bar) => validPrice(bar.close));
	const close = latest?.close ?? null;
	return {
		latestDate: latest?.date,
		close,
		pnlCents:
			close === null
				? null
				: paperExitProceedsCents(close, position.lots) - position.entry_cost_cents,
		...paperTouches(position, bars)
	};
}
