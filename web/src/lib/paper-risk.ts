export const MAX_PAPER_LOTS = 10_000;
export const MAX_PAPER_CAPITAL = 100_000_000_000;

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
	const riskBps = Math.round(riskPercent * 100);
	if (
		!Number.isInteger(capital) ||
		capital < 1 ||
		capital > MAX_PAPER_CAPITAL ||
		riskBps < 1 ||
		riskBps > 10_000 ||
		riskBps / 100 !== riskPercent
	) {
		return { message: 'Isi modal dalam rupiah bulat dan batas risiko 0,01–100%.' };
	}
	if (
		!Number.isInteger(entry) ||
		!Number.isInteger(stop) ||
		entry > 10_000_000 ||
		stop < 1 ||
		stop >= entry
	) {
		return { message: 'Gunakan harga rupiah bulat dan tempatkan stop di bawah harga masuk.' };
	}

	const sharesPerLot = 100;
	const buyBps = 20;
	const sellBps = 30;
	const entryCostCents = (entry * sharesPerLot * (10_000 + buyBps)) / 100;
	const stopProceedsCents = (stop * sharesPerLot * (10_000 - sellBps)) / 100;
	const lossPerLotCents = entryCostCents - stopProceedsCents;
	const riskBudgetCents = Math.floor((capital * riskBps) / 100);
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
