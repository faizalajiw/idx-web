import type { ChartActivity, ChartResearch, IndicatorBar, ResearchStock } from '#lib/types.ts';

function trend(close: number, short: number | null, long: number | null) {
	if (!short || !long) return 'Data MA belum lengkap';
	if (close > short && short > long) return 'Tren naik';
	if (close < short && short < long) return 'Tren turun';
	if (close > short && short < long) return 'Harga di atas MA20, MA20 masih di bawah MA50';
	if (close < short && short > long) return 'Harga di bawah MA20, MA20 masih di atas MA50';
	return 'Arah tren belum jelas';
}

function netFlow(activity: ChartActivity[], date: string, count: number) {
	if (activity.length < count || activity.at(-1)?.date !== date) return null;
	let total = 0;
	for (let i = activity.length - count; i < activity.length; i++) {
		const { net, date } = activity[i];
		if (net == null || !Number.isFinite(net) || (i > 0 && activity[i - 1].date >= date))
			return null;
		total += net;
	}
	return total;
}

export function readInsight(stock: ResearchStock, bar: IndicatorBar, result: ChartResearch | null) {
	const { close, support, resistance, volume_ratio: volume, valuation, position } = stock;
	const { ma_short: short, ma_long: long, rsi } = bar;
	const aboveShort = short ? close > short : null;
	const shortAboveLong = short && long ? short > long : null;
	const net = [1, 5, 10].map((sessions) => ({
		sessions,
		value: netFlow(result?.activity ?? [], bar.date, sessions)
	}));
	const checks = [
		{ label: 'Penutupan di atas MA20', pass: aboveShort },
		{ label: 'MA20 di atas MA50', pass: shortAboveLong },
		{ label: 'Volume di atas rata-rata', pass: volume == null ? null : volume > 1 },
		{
			label: 'Net asing positif dalam 5 sesi',
			pass: net[1].value == null ? null : net[1].value > 0
		},
		{
			label: stock.ratio_type + ' di bawah median',
			pass: valuation ? valuation === 'cheap' : null
		},
		{ label: 'Harga dalam zona Fibonacci', pass: position ? position === 'inside' : null }
	];
	const known = checks.filter((check) => check.pass != null);
	const observations: string[] = [];
	if (valuation === 'cheap' && position === 'inside') {
		observations.push(
			aboveShort === false
				? 'Valuasi dan Fibonacci cocok, tetapi harga belum ditutup di atas MA20.'
				: 'Valuasi di bawah median industri dan harga berada dalam zona Fibonacci.'
		);
	} else if (valuation === 'cheap' && position === 'below') {
		observations.push(
			'Valuasi di bawah median, tetapi harga sudah turun melewati batas bawah zona Fibonacci.'
		);
	}
	if (rsi != null && rsi >= 70)
		observations.push('RSI sudah tinggi. Ini belum memastikan harga akan turun.');
	if (rsi != null && rsi <= 30)
		observations.push('RSI rendah. Belum tentu harga segera berbalik naik.');
	if (stock.change != null && stock.change > 0) {
		if (volume != null && volume <= 1)
			observations.push('Harga naik, tetapi volume belum melampaui rata-rata 20 sesi.');
		if (net[1].value != null && net[1].value < 0)
			observations.push(
				'Harga naik pada sesi terakhir, sementara asing menjual bersih dalam 5 sesi.'
			);
	}
	return {
		trend: trend(close, short, long),
		observations,
		checks,
		known: known.length,
		passed: known.filter((check) => check.pass).length,
		net,
		events: result?.events.filter((event) => event.date === bar.date) ?? [],
		range:
			support && resistance && support > 0 && resistance > support
				? { low: support, high: resistance }
				: null
	};
}
