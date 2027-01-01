import type { PaperPosition } from '#lib/api.ts';

const wib = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta', dateStyle: 'short' });

export function paperPerformance(positions: PaperPosition[]) {
	const byDay = new Map<string, number>();
	let count = 0;
	let excluded = 0;
	for (const position of positions) {
		if (position.exit_price === null) continue;
		const time = position.closed_at ? Date.parse(position.closed_at) : NaN;
		const net = position.net_pnl_cents;
		if (!Number.isFinite(time) || net === null || !Number.isSafeInteger(net)) {
			excluded++;
			continue;
		}
		const day = wib.format(time);
		byDay.set(day, (byDay.get(day) ?? 0) + net);
		count++;
	}

	let total = 0;
	let peak = 0;
	let maxDrawdown = 0;
	const points = [...byDay.keys()].sort().map((day) => {
		total += byDay.get(day) ?? 0;
		peak = Math.max(peak, total);
		const drawdown = peak - total;
		maxDrawdown = Math.max(maxDrawdown, drawdown);
		return { day, pnl: total, drawdown };
	});
	return { points, total, peak, maxDrawdown, count, excluded };
}
