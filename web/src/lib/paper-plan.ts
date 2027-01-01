export const TOP_PICKS_PAPER_NOTE = 'Rencana dari Top Picks (Uji Coba)';

export function paperPrice(value: number) {
	return Number.isInteger(value) && value >= 1 && value <= 10_000_000 ? value : undefined;
}

export function topPickPaperHref(row: {
	code: string;
	day: string;
	buffer: string;
	max_entry: string;
	stop: string;
	target: string;
}) {
	const price = paperPrice(Math.floor(Number(row.max_entry)));
	const stop = paperPrice(Math.ceil(Number(row.stop)));
	const target = paperPrice(Math.ceil(Number(row.target)));
	if (
		!/^[A-Z]{4}$/.test(row.code) ||
		!price ||
		!stop ||
		!target ||
		stop >= price ||
		target <= price
	) {
		return undefined;
	}
	const query = new URLSearchParams({
		code: row.code,
		price: String(price),
		stop: String(stop),
		target: String(target),
		source: 'top-picks',
		day: row.day,
		buffer: row.buffer
	});
	return `/paper?${query}`;
}
