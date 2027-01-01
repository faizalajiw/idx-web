export const MAX_PAPER_LOTS = 10_000;
export const MAX_PAPER_CAPITAL = 100_000_000_000;

export function paperEntryCostCents(entry: number, lots: number) {
	return entry * lots * 10_020;
}

export function paperExitProceedsCents(exit: number, lots: number) {
	return Math.floor(exit * lots * 9_970);
}

export function paperStopLossCents(entry: number, stop: number | null | undefined, lots: number) {
	if (stop == null || !Number.isInteger(stop) || stop < 1 || stop >= entry) return null;
	return paperEntryCostCents(entry, lots) - paperExitProceedsCents(stop, lots);
}

export function paperRiskBudgetCents(capital: number, riskPercent: number) {
	const riskBps = Math.round(riskPercent * 100);
	if (
		!Number.isInteger(capital) ||
		capital < 1 ||
		capital > MAX_PAPER_CAPITAL ||
		riskBps < 1 ||
		riskBps > 10_000 ||
		riskBps / 100 !== riskPercent
	)
		return null;
	return Math.floor((capital * riskBps) / 100);
}

export function calculatePaperRisk(
	capital: number | undefined,
	riskPercent: number | undefined,
	entry: number | undefined,
	stop: number | undefined
) {
	if (
		capital === undefined ||
		riskPercent === undefined ||
		entry === undefined ||
		stop === undefined
	) {
		return { message: 'Isi modal, batas risiko, harga masuk, dan harga stop.' };
	}
	const riskBudgetCents = paperRiskBudgetCents(capital, riskPercent);
	if (riskBudgetCents === null) {
		return { message: 'Isi modal dalam rupiah bulat dan batas risiko 0,01–100%.' };
	}
	const lossPerLotCents = paperStopLossCents(entry, stop, 1);
	if (!Number.isInteger(entry) || entry > 10_000_000 || lossPerLotCents === null) {
		return { message: 'Gunakan harga rupiah bulat dan tempatkan stop di bawah harga masuk.' };
	}

	const entryCostCents = paperEntryCostCents(entry, 1);
	const lots = Math.min(
		Math.floor((capital * 100) / entryCostCents),
		Math.floor(riskBudgetCents / lossPerLotCents),
		MAX_PAPER_LOTS
	);

	return {
		lots,
		riskBudget: riskBudgetCents / 100,
		entryCost: (lots * entryCostCents) / 100,
		stopLoss: (lots * lossPerLotCents) / 100,
		lossPerLot: lossPerLotCents / 100
	};
}
