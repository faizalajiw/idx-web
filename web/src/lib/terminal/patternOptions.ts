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
