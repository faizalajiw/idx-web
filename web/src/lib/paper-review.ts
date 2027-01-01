import type { PaperPosition } from '#lib/api.ts';
import { paperStopLossCents } from '#lib/paper-risk.ts';

export function paperResultR(position: PaperPosition) {
	const net = position.net_pnl_cents;
	const risk = paperStopLossCents(position.entry_price, position.stop, position.lots);
	if (position.exit_price === null || net === null || !Number.isFinite(net) || !risk || risk <= 0) {
		return null;
	}
	return net / risk;
}

export function summarizePaperReview(positions: PaperPosition[]) {
	let withResult = 0;
	let wins = 0;
	let withRisk = 0;
	let totalR = 0;
	for (const position of positions) {
		const net = position.net_pnl_cents;
		if (position.exit_price === null || net === null || !Number.isFinite(net)) continue;
		withResult++;
		if (net > 0) wins++;
		const result = paperResultR(position);
		if (result === null) continue;
		withRisk++;
		totalR += result;
	}
	return {
		withResult,
		withRisk,
		winRate: withResult ? (100 * wins) / withResult : null,
		averageR: withRisk ? totalR / withRisk : null
	};
}
