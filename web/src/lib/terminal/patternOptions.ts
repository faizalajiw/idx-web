import type { ChartPattern, ChartResearch, ResearchStock } from '#lib/types.ts';

export const channelKinds = ['Ascending channel', 'Descending channel'] as const;
export const wedgeKinds = ['Rising wedge', 'Falling wedge'] as const;
export const pennantKinds = ['Bullish pennant', 'Bearish pennant'] as const;
export const roundingKinds = ['Rounding bottom', 'Rounding top'] as const;
export const tripleKinds = ['Triple bottom', 'Triple top'] as const;
export const cupKinds = ['Cup and handle', 'Inverted cup and handle'] as const;
export const flagKinds = ['Bull flag', 'Bear flag'] as const;
export const shoulderKinds = ['Head and shoulders', 'Inverse head and shoulders'] as const;
export const triangleKinds = [
	'Ascending triangle',
	'Descending triangle',
	'Symmetrical triangle'
] as const;

export function patternSlug(kind: string) {
	return kind.toLowerCase().replaceAll(' ', '-');
}

export type PatternChoice = ChartPattern['kind'] | '' | 'auto';
export const activeLabels = {
	forming: 'Sedang terbentuk',
	detected: 'Menunggu konfirmasi',
	confirmed: 'Terkonfirmasi',
	retest: 'Uji ulang'
};
const priority = {
	confirmed: 4,
	retest: 3,
	detected: 2,
	forming: 1,
	failed: 0,
	invalid: 0,
	expired: 0
};

export function automaticPattern(stock: ResearchStock | undefined, bars: { date: string }[]) {
	if (!stock || !bars.length) return;
	const groups = [
		stock.doubles,
		stock.triples,
		stock.rectangles,
		stock.triangles,
		stock.shoulders,
		stock.flags,
		stock.wedges,
		stock.pennants,
		stock.cups,
		stock.roundings,
		stock.channels,
		stock.broadenings,
		stock.formations
	];
	const dates = new Set(bars.map((b) => b.date));
	let best: ChartPattern | undefined;
	const score = (p: ChartPattern) => stock.confluence_scores?.[p.kind] ?? 0;
	for (const group of groups) {
		for (const p of group ?? []) {
			if (!priority[p.state] || !p.points.length || !p.points.every(([date]) => dates.has(date)))
				continue;
			if ('start' in p && !dates.has(p.start)) continue;
			if (
				!best ||
				priority[p.state] > priority[best.state] ||
				(priority[p.state] === priority[best.state] &&
					(score(p) > score(best) || (score(p) === score(best) && p.changed > best.changed)))
			)
				best = p;
		}
	}
	return best;
}

export function patternsFor(
	data: ResearchStock | ChartResearch | null | undefined,
	kind: ChartPattern['kind'] | ''
): ChartPattern[] {
	if (!data || !kind) return [];
	const groups: Record<string, ChartPattern[] | undefined> = {
		Rounding: data.roundings,
		Triple: data.triples,
		Double: data.doubles,
		handle: data.cups,
		pennant: data.pennants,
		wedge: data.wedges,
		channel: data.channels,
		Broadening: data.broadenings,
		flag: data.flags,
		shoulders: data.shoulders,
		Rectangle: data.rectangles,
		triangle: data.triangles
	};
	const words = kind.split(' ');
	const source = groups[words[0]] ?? groups[words[words.length - 1]];
	return (source ?? data.formations ?? []).filter((p) => p.kind === kind);
}
