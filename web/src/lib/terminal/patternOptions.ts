import type { ChartPattern, ChartResearch, ResearchStock } from '#lib/types.ts';

export const triangleKinds = [
	'Ascending triangle',
	'Descending triangle',
	'Symmetrical triangle'
] as const;

export function patternSlug(kind: string) {
	return kind.toLowerCase().replace(' ', '-');
}

export function patternsFor(
	data: ResearchStock | ChartResearch | null | undefined,
	kind: ChartPattern['kind'] | ''
): ChartPattern[] {
	const source =
		kind === 'Rectangle'
			? data?.rectangles
			: kind.endsWith('triangle')
				? data?.triangles
				: data?.doubles;
	return (source ?? []).filter((p) => p.kind === kind);
}
