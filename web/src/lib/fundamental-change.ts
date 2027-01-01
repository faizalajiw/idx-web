import type { FinancialFiling } from '#lib/types.ts';

function previousYearPeriod(current: string, candidate: string) {
	const [year, month, day] = current.split('-').map(Number);
	const [oldYear, oldMonth, oldDay] = candidate.split('-').map(Number);
	return (
		oldYear === year - 1 &&
		oldMonth === month &&
		(oldDay === day ||
			(month === 2 && Math.min(day, oldDay) === 28 && Math.max(day, oldDay) === 29))
	);
}

function fact(report: FinancialFiling | undefined, metric: string) {
	const value = report?.facts[metric];
	if (value == null || !value.trim()) return null;
	const amount = Number(value);
	return Number.isFinite(amount) ? amount : null;
}

export function fundamentalChange(latest: FinancialFiling, filings: FinancialFiling[]) {
	const previous = filings.find(
		(report) =>
			report.period_kind === latest.period_kind &&
			report.scope === latest.scope &&
			report.currency === latest.currency &&
			previousYearPeriod(latest.period_start, report.period_start) &&
			previousYearPeriod(latest.period_end, report.period_end)
	);
	const metrics = [
		[
			['revenue', 'Pendapatan'],
			['interest_and_sharia_income', 'Pendapatan bunga dan syariah']
		],
		[
			['net_income_attributable_to_parent', 'Laba bersih pemilik induk'],
			['net_income', 'Laba bersih']
		]
	];
	const changes = metrics.map((options) => {
		const [metric, label] = options.find(([key]) => fact(latest, key) !== null) ?? options[0];
		const current = fact(latest, metric);
		const prior = fact(previous, metric);
		const difference = current !== null && prior !== null ? current - prior : null;
		return {
			metric,
			label,
			current,
			prior,
			difference,
			percent:
				difference !== null && prior !== null && prior > 0 ? (difference / prior) * 100 : null
		};
	});
	return { previous, changes };
}
