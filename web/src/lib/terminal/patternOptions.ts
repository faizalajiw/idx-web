import type { ChartPattern, ChartResearch, ResearchStock } from '#lib/types.ts';

export const wedgeKinds = ['Rising wedge', 'Falling wedge'] as const;
export const pennantKinds = ['Bullish pennant', 'Bearish pennant'] as const;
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
	const source = kind.startsWith('Triple ')
		? data?.triples
		: kind.endsWith('handle')
			? data?.cups
			: kind.endsWith('pennant')
				? data?.pennants
				: kind.endsWith('wedge')
					? data?.wedges
					: kind.endsWith('flag')
						? data?.flags
						: kind.endsWith('shoulders')
							? data?.shoulders
							: kind === 'Rectangle'
								? data?.rectangles
								: kind.endsWith('triangle')
									? data?.triangles
									: data?.doubles;
	return (source ?? []).filter((p) => p.kind === kind);
}
