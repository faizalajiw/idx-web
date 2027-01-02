type Level = {
	price: number;
	title: string;
	priority: number;
	y: number | null;
};

export function layoutLevels(
	levels: Level[],
	height: number,
	width: number,
	lastPriceY: number | null
) {
	const visible: number[] = [];
	const labels = lastPriceY == null ? [] : [lastPriceY];
	const prices = new Set<string>();
	const gap = width < 520 ? 23 : 19;
	const sorted = levels
		.map((level, index) => ({ level, index }))
		.sort((a, b) => b.level.priority - a.level.priority);
	const decisions = levels.map(() => ({ lineVisible: false, axisLabelVisible: false, title: '' }));
	for (const { level, index } of sorted) {
		const key = level.price.toFixed(2);
		if (prices.has(key)) continue;
		prices.add(key);
		const { y } = level;
		if (y != null && visible.some((at) => Math.abs(at - y) < 2)) continue;
		if (y != null) visible.push(y);
		const showLabel =
			y != null &&
			y >= gap / 2 &&
			y <= height - gap / 2 &&
			labels.every((at) => Math.abs(at - y) >= gap);
		if (showLabel) labels.push(y);
		decisions[index] = {
			lineVisible: true,
			axisLabelVisible: showLabel,
			title: showLabel && (width >= 520 || level.priority >= 70) ? level.title : ''
		};
	}
	return decisions;
}
