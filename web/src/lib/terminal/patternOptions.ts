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
export type PatternPriority = {
	pattern: ChartPattern;
	reason: string;
	age: number;
	confluence: number | undefined;
	volume: number | undefined;
};

function patternGroups(stock: ResearchStock) {
	return [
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
}

export function sessionPatternAlerts(stock: ResearchStock, day: string) {
	const matches = new Map<ChartPattern['kind'], 'detected' | 'confirmed' | 'failed'>();
	for (const group of patternGroups(stock)) {
		for (const pattern of group ?? []) {
			const fb = stock.false_breakout?.[pattern.kind];
			if (
				(fb && (fb.status === 'failed' || fb.status === 'late_failed') && fb.date === day) ||
				(pattern.state === 'failed' && pattern.changed === day)
			) {
				matches.set(pattern.kind, 'failed');
				continue;
			}
			if (
				pattern.state !== 'detected' &&
				pattern.state !== 'confirmed' &&
				pattern.state !== 'retest'
			)
				continue;
			if (pattern.state !== 'detected' && pattern.confirmed === day)
				matches.set(pattern.kind, 'confirmed');
			else if (pattern.detected === day && !matches.has(pattern.kind))
				matches.set(pattern.kind, 'detected');
		}
	}
	return [...matches].map(([kind, status]) => ({
		code: stock.code,
		kind,
		status,
		score: stock.confluence_scores?.[kind]
	}));
}

export function prioritizePatterns(
	stock: ResearchStock | undefined,
	bars: { date: string }[],
	sessions: number
): PatternPriority[] {
	if (!stock || !bars.length) return [];

	const positions = new Map(bars.map((bar, index) => [bar.date, index]));
	const first = Math.max(0, bars.length - sessions);
	const ranked: (PatternPriority & { priority: number })[] = [];
	for (const group of patternGroups(stock)) {
		for (const pattern of group ?? []) {
			if (
				!(pattern.state in activeLabels) ||
				stock.false_breakout?.[pattern.kind]?.status === 'late_failed' ||
				!pattern.points.length ||
				!pattern.points.every(([date, price]) => positions.has(date) && Number.isFinite(price)) ||
				('start' in pattern && !positions.has(pattern.start))
			)
				continue;
			const recent = positions.get(pattern.changed);
			if (recent == null || recent < first) continue;
			const age = bars.length - 1 - recent;
			const confirmed = pattern.state === 'confirmed' || pattern.state === 'retest';
			const fresh = confirmed && age <= 5;
			const priority = fresh ? 3 : pattern.state === 'detected' ? 2 : confirmed ? 1 : 0;
			const reason = fresh
				? pattern.state === 'retest'
					? 'Uji ulang terbaru'
					: 'Breakout terbaru'
				: pattern.state === 'detected'
					? 'Menunggu konfirmasi'
					: confirmed
						? 'Konfirmasi sebelumnya'
						: 'Sedang terbentuk';
			const confluence = stock.confluence_scores?.[pattern.kind];
			const volume = 'breakout_volume' in pattern ? pattern.breakout_volume : undefined;
			ranked.push({ pattern, priority, reason, age, confluence, volume });
		}
	}
	return ranked
		.sort(
			(a, b) =>
				b.priority - a.priority ||
				(b.confluence ?? -1) - (a.confluence ?? -1) ||
				(b.volume ?? -1) - (a.volume ?? -1) ||
				a.age - b.age ||
				a.pattern.kind.localeCompare(b.pattern.kind)
		)
		.slice(0, 3);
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
