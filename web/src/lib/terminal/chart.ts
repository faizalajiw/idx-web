import {
	CandlestickSeries,
	createChart,
	createSeriesMarkers,
	CrosshairMode,
	HistogramSeries,
	LineSeries,
	LineStyle,
	type IPrimitivePaneView,
	type IPriceLine,
	type SeriesMarker,
	type Time
} from 'lightweight-charts';
import type {
	ChartPattern,
	FalseBreakout,
	IndicatorBar,
	ResearchStock,
	Detection,
	ChartActivity,
	ChartScenario,
	Projection
} from '#lib/types.ts';
import { fmtNum, fmtCompact } from '#lib/format.ts';
import { coneView } from './cone.ts';
import { layoutLevels } from './overlayLayout.ts';

export type Overlay = 'volume' | 'rsi' | 'ma' | 'fib' | 'sr';
export type Options = Record<Overlay, boolean> & { line: boolean; sessions: number };
export type Layers = Record<
	'detector' | 'flow' | 'transactions' | 'radar' | 'confluence' | 'cone' | 'setup',
	boolean
>;
interface Studies {
	chartPattern?: ChartPattern;
	falseBreakout?: FalseBreakout;
	events: Detection[];
	activity: ChartActivity[];
	flow: boolean;
	transactions: boolean;
	projection?: Projection;
	scenario?: ChartScenario;
}

export function hasCandle(bar: IndicatorBar) {
	return bar.open != null && bar.high != null && bar.low != null && bar.low > 0;
}

export function plot(
	node: HTMLElement,
	bars: IndicatorBar[],
	stock: ResearchStock | undefined,
	opt: Options,
	marks: number[],
	{
		chartPattern,
		falseBreakout,
		events,
		activity,
		flow,
		transactions,
		projection,
		scenario
	}: Studies,
	hover: (bar?: IndicatorBar) => void,
	draw: (price: number) => void
) {
	const style = getComputedStyle(node);
	const color = (key: string) => style.getPropertyValue(key).trim();
	const grid = { color: color('--chart-grid') };
	const mint = color('--mint'),
		red = color('--down');
	const chart = createChart(node, {
		autoSize: true,
		layout: {
			textColor: color('--muted'),
			background: { color: color('--bg-card') },
			fontFamily: 'Geist Mono Variable, monospace',
			fontSize: 11,
			panes: { separatorColor: color('--border') }
		},
		grid: { horzLines: grid, vertLines: grid },
		rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
		timeScale: {
			borderColor: color('--border'),
			rightOffset: 5,
			minBarSpacing: 0.1,
			lockVisibleTimeRangeOnResize: true
		},
		crosshair: { mode: CrosshairMode.Normal },
		localization: { locale: 'id-ID', dateFormat: 'dd MMM yyyy' }
	});
	const priceFormat = {
		type: 'custom' as const,
		minMove: 0.01,
		formatter: (v: number) => fmtNum(v, Number.isInteger(v) ? 0 : 2)
	};
	const partial = new Map(bars.filter((b) => !hasCandle(b)).map((b) => [b.date, b]));
	const useClose = opt.line || partial.size > 0;
	const candles = chart.addSeries(CandlestickSeries, {
		upColor: mint,
		downColor: red,
		wickUpColor: mint,
		wickDownColor: red,
		borderVisible: false,
		visible: !opt.line,
		priceLineVisible: !useClose,
		lastValueVisible: !useClose,
		priceFormat
	});
	const closeLine = chart.addSeries(LineSeries, {
		color: mint,
		lineWidth: 2,
		visible: useClose,
		lineVisible: opt.line,
		crosshairMarkerVisible: opt.line,
		priceFormat
	});
	if (useClose) closeLine.setData(bars.map((b) => ({ time: b.date, value: b.close! })));
	if (!opt.line)
		candles.setData(
			bars.map((b) =>
				hasCandle(b)
					? { time: b.date, open: b.open!, high: b.high!, low: b.low!, close: b.close! }
					: { time: b.date }
			)
		);
	const main = useClose ? closeLine : candles;
	const scale = chart.timeScale();
	const last = bars.length - 1;
	const future = projection?.horizon ?? 0;
	const blue = document.documentElement.classList.contains('light') ? '#0076ab' : '#47c8fa';
	if (projection || scenario) {
		const view = projection
			? coneView(main, scale, last, projection, blue, color('--bg-card'))
			: null;
		const levels = [
			...(projection?.bands.flat() ?? []),
			...(scenario ? [scenario.stop, scenario.target] : [])
		];
		main.attachPrimitive({
			paneViews: () => (view ? [view] : []),
			autoscaleInfo: (from, to) =>
				to < last || from > last + future
					? null
					: {
							priceRange: { minValue: Math.min(...levels), maxValue: Math.max(...levels) }
						}
		});
	}
	const dated = new Map(bars.map((b) => [b.date, b]));
	const signals = new Map<string, Detection>();
	for (const event of events) {
		if (dated.has(event.date) && !signals.has(event.date)) signals.set(event.date, event);
	}
	const markers = new Map<string, SeriesMarker<Time>>(
		[...signals.values()].map((event) => [
			event.date,
			{
				time: event.date,
				position: event.side > 0 ? ('belowBar' as const) : ('aboveBar' as const),
				color: event.side > 0 ? mint : red,
				shape: event.side > 0 ? ('arrowUp' as const) : ('arrowDown' as const),
				text:
					node.clientWidth >= 520 && event.date === bars.at(-1)?.date && !chartPattern?.confirmed
						? event.label
						: undefined
			}
		])
	);
	const up =
		chartPattern &&
		('direction' in chartPattern && chartPattern.direction
			? chartPattern.direction === 'up'
			: ('expected' in chartPattern && chartPattern.expected === 'up') ||
				chartPattern.kind.endsWith('bottom') ||
				chartPattern.kind === 'Inverse head and shoulders' ||
				chartPattern.kind === 'Cup and handle');
	if (chartPattern?.confirmed && dated.has(chartPattern.confirmed)) {
		markers.set(chartPattern.confirmed, {
			time: chartPattern.confirmed,
			position: up ? 'belowBar' : 'aboveBar',
			shape: up ? 'arrowUp' : 'arrowDown',
			color: up ? mint : red,
			text: node.clientWidth < 520 ? undefined : up ? 'Tembus atas' : 'Tembus bawah'
		});
	}
	if (
		falseBreakout &&
		(falseBreakout.status === 'failed' || falseBreakout.status === 'late_failed') &&
		dated.has(falseBreakout.date) &&
		falseBreakout.date !== chartPattern?.confirmed
	) {
		markers.set(falseBreakout.date, {
			time: falseBreakout.date,
			position: falseBreakout.side === 'up' ? 'aboveBar' : 'belowBar',
			shape: 'circle',
			color: red,
			text: node.clientWidth < 520 ? undefined : 'Gagal'
		});
	}
	const history = activity.filter((a) => dated.has(a.date));
	if (transactions) {
		for (const a of history) {
			if (a.spike && !markers.has(a.date))
				markers.set(a.date, {
					time: a.date,
					position: 'aboveBar',
					color: '#dfa64c',
					shape: 'circle',
					size: 0.7
				});
		}
	}
	const byTime = (a: SeriesMarker<Time>, b: SeriesMarker<Time>) =>
		String(a.time).localeCompare(String(b.time));
	const candidates = [...markers.values()].sort(byTime);
	if (opt.line) {
		createSeriesMarkers(closeLine, candidates);
	} else {
		createSeriesMarkers(
			candles,
			candidates.filter((m) => !partial.has(String(m.time)))
		);
		if (partial.size) {
			const closeMarkers = candidates.filter((m) => partial.has(String(m.time)));
			for (const bar of partial.values()) {
				closeMarkers.push({
					time: bar.date,
					position: 'atPriceMiddle',
					price: bar.close!,
					color: color('--muted'),
					shape: 'circle',
					size: 0.8
				});
			}
			createSeriesMarkers(closeLine, closeMarkers.sort(byTime));
		}
	}
	const levels: { price: number; title: string; priority: number; handle: IPriceLine }[] = [];
	function horizontal(
		price: number | null,
		title: string,
		color: string,
		solid = false,
		priority = 70
	) {
		if (price == null || !Number.isFinite(price)) return;
		const handle = main.createPriceLine({
			price,
			color,
			lineWidth: 1,
			lineStyle: solid ? LineStyle.Solid : LineStyle.Dotted,
			axisLabelVisible: false
		});
		levels.push({ price, title, priority, handle });
	}
	if (scenario) {
		main.applyOptions({ priceLineVisible: false, lastValueVisible: false });
		horizontal(scenario.target, 'TP1', mint, false, 90);
		horizontal(scenario.entry_ref, 'Entry', blue, false, 90);
		horizontal(scenario.stop, 'SL', red, false, 90);
	}
	if (chartPattern && ('low' in chartPattern || chartPattern.kind === 'Darvas Box')) {
		const box =
			'low' in chartPattern
				? chartPattern
				: {
						...chartPattern,
						start: chartPattern.points[0][0],
						high: chartPattern.trigger,
						low: chartPattern.boundary
					};
		const end =
			'end' in box
				? box.end
				: (box.confirmed ?? (box.state === 'expired' ? box.changed : bars[last].date));
		const view: IPrimitivePaneView = {
			renderer: () => ({
				draw(target) {
					const left = scale.timeToCoordinate(box.start),
						right = scale.timeToCoordinate(end);
					const top = main.priceToCoordinate(box.high),
						bottom = main.priceToCoordinate(box.low);
					const startTop = main.priceToCoordinate('start_high' in box ? box.start_high : box.high);
					const startBottom = main.priceToCoordinate('start_low' in box ? box.start_low : box.low);
					if (
						left === null ||
						right === null ||
						top === null ||
						bottom === null ||
						startTop === null ||
						startBottom === null
					)
						return;
					target.useMediaCoordinateSpace(({ context: ctx }) => {
						ctx.save();
						ctx.fillStyle = blue;
						ctx.globalAlpha = 0.09;
						ctx.beginPath();
						ctx.moveTo(left, startTop);
						ctx.lineTo(right, top);
						ctx.lineTo(right, bottom);
						ctx.lineTo(left, startBottom);
						ctx.closePath();
						ctx.fill();
						ctx.globalAlpha = 0.85;
						ctx.strokeStyle = blue;
						ctx.lineWidth = 1.5;
						if (box.state === 'forming') ctx.setLineDash([5, 4]);
						ctx.stroke();
						if ('pole_pct' in box) {
							const [base, tip] = box.points;
							const x1 = scale.timeToCoordinate(base[0]),
								x2 = scale.timeToCoordinate(tip[0]);
							const y1 = main.priceToCoordinate(base[1]),
								y2 = main.priceToCoordinate(tip[1]);
							if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
								ctx.strokeStyle = ctx.fillStyle = box.pole_pct > 0 ? mint : red;
								ctx.lineWidth = 2;
								ctx.beginPath();
								ctx.moveTo(x1, y1);
								ctx.lineTo(x2, y2);
								ctx.stroke();
							}
						}
						for (const [date, level] of box.points) {
							const x = scale.timeToCoordinate(date);
							const y = main.priceToCoordinate(level);
							if (x === null || y === null) continue;
							ctx.beginPath();
							ctx.arc(x, y, 3, 0, Math.PI * 2);
							ctx.fill();
						}
						ctx.restore();
					});
				}
			})
		};
		main.attachPrimitive({ paneViews: () => [view] });
	} else if (
		chartPattern &&
		chartPattern.points.every(([day]) => bars.some((b) => b.date === day))
	) {
		const { points, kind, state, confirmed } = chartPattern;
		const stroke = up ? mint : red;
		const line = chart.addSeries(LineSeries, {
			color: stroke,
			lineWidth: 2,
			lineStyle: state === 'forming' ? LineStyle.Dashed : LineStyle.Solid,
			pointMarkersVisible: true,
			pointMarkersRadius: 'span' in chartPattern ? 2 : 3,
			priceLineVisible: false,
			lastValueVisible: false,
			crosshairMarkerVisible: false
		});
		const path = points.map(([time, value]) => ({ time, value }));
		if (kind.startsWith('Diamond')) {
			for (const offset of [0, 1]) {
				const edge = chart.addSeries(LineSeries, {
					color: blue,
					lineWidth: 1,
					priceLineVisible: false,
					lastValueVisible: false,
					crosshairMarkerVisible: false
				});
				edge.setData(path.filter((_, i) => i % 2 === offset));
			}
		}
		if ('end' in chartPattern) {
			const end = bars.find((b) => b.date === chartPattern.end);
			if (end?.close != null && confirmed && end.date > points[points.length - 1][0])
				path.push({ time: end.date, value: end.close });
			line.setData(path);
			if (end) {
				const neck = chart.addSeries(LineSeries, {
					color: blue,
					lineWidth: 2,
					priceLineVisible: false,
					lastValueVisible: false,
					crosshairMarkerVisible: false
				});
				if ('neckline' in chartPattern) {
					neck.setData([path[1], path[3], { time: end.date, value: chartPattern.neckline }]);
				} else {
					const level = 'trigger' in chartPattern ? chartPattern.trigger : chartPattern.rim;
					if ('trigger' in chartPattern) horizontal(chartPattern.boundary, 'Batas', stroke);
					neck.setData([
						{ time: path[0].time, value: level },
						{ time: end.date, value: level }
					]);
				}
			}
		} else {
			const first = bars.findIndex((b) => b.date === path[0].time);
			const prior = bars.slice(Math.max(0, first - 5), first).filter(hasCandle);
			const start = prior.sort((a, b) =>
				kind === 'Double bottom' ? b.high! - a.high! : a.low! - b.low!
			)[0];
			if (start)
				path.unshift({
					time: start.date,
					value: kind === 'Double bottom' ? start.high! : start.low!
				});
			const after = bars.find(
				(b) => b.date === (confirmed ?? chartPattern.detected ?? chartPattern.changed)
			);
			if (after && after.date > points[2][0]) path.push({ time: after.date, value: after.close! });
			line.setData(path);
			horizontal(points[1][1], 'Konfirmasi', blue, true);
			horizontal(chartPattern.boundary, state === 'invalid' ? 'Batal' : 'Batas', stroke);
		}
	}
	if (opt.ma)
		for (const key of ['ma_short', 'ma_long'] as const) {
			const series = chart.addSeries(LineSeries, {
				color: key === 'ma_short' ? '#dfa64c' : '#669afb',
				lineWidth: 1,
				priceLineVisible: false,
				lastValueVisible: false,
				crosshairMarkerVisible: false
			});
			series.setData(
				bars.filter((b) => b[key] != null).map((b) => ({ time: b.date, value: b[key]! }))
			);
		}
	if (opt.sr && stock) {
		horizontal(stock.support, 'S20', mint, false, 60);
		horizontal(stock.resistance, 'R20', red, false, 60);
	}
	if (opt.fib && stock && stock.fib_high != null && stock.fib_low != null) {
		const high = stock.fib_high,
			low = stock.fib_low;
		const view: IPrimitivePaneView = {
			zOrder: () => 'bottom',
			renderer: () => ({
				draw(target) {
					const y = main.priceToCoordinate(high),
						bottom = main.priceToCoordinate(low);
					if (y == null || bottom == null) return;
					target.useMediaCoordinateSpace(({ context, mediaSize }) => {
						context.fillStyle = 'rgba(38,166,123,.14)';
						context.fillRect(0, y, mediaSize.width, bottom - y);
					});
				}
			})
		};
		main.attachPrimitive({ paneViews: () => [view] });
		for (const [key, value] of Object.entries(stock.levels)) {
			const boundary = value === high || value === low;
			horizontal(
				value,
				key.replace('.', ',') + '%',
				boundary ? mint : color('--muted'),
				boundary,
				boundary ? 40 : 20
			);
		}
	}
	for (const price of marks) horizontal(price, 'Garis', '#dca54b', true, 100);
	let pane = 1;
	if (opt.volume) {
		const volume = chart.addSeries(
			HistogramSeries,
			{ priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false },
			pane++
		);
		volume.setData(
			bars
				.filter((b) => b.volume != null)
				.map((b) => ({
					time: b.date,
					value: b.volume!,
					color: b.open == null ? color('--muted') : b.close! >= b.open ? '#23946f99' : '#d64d6099'
				}))
		);
	}
	if (flow && history.some((a) => a.net != null)) {
		const net = chart.addSeries(
			HistogramSeries,
			{
				title: 'Net asing',
				priceFormat: {
					type: 'custom',
					minMove: 1,
					formatter: (v: number) => fmtCompact(v).replace('.', ',')
				},
				priceLineVisible: false,
				lastValueVisible: true
			},
			pane++
		);
		net.setData(
			history
				.filter((a) => a.net != null)
				.map((a) => ({
					time: a.date,
					value: a.net!,
					color: a.net! >= 0 ? mint : red
				}))
		);
	}
	if (opt.rsi) {
		const rsi = chart.addSeries(
			LineSeries,
			{
				color: color('--chart-rsi'),
				priceLineVisible: false,
				lineWidth: 2,
				autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } })
			},
			pane
		);
		rsi.setData(bars.filter((b) => b.rsi != null).map((b) => ({ time: b.date, value: b.rsi! })));
		for (const price of [30, 70])
			rsi.createPriceLine({
				price,
				color: price === 70 ? red : mint,
				lineStyle: LineStyle.Dashed,
				lineWidth: 1,
				axisLabelVisible: true
			});
	}
	const mainPane = chart.panes()[0];
	mainPane.setStretchFactor(5);
	let layoutFrame: number | undefined;
	let previousLayout = '';
	if (levels.length)
		main.attachPrimitive({
			updateAllViews() {
				if (layoutFrame != null) return;
				layoutFrame = requestAnimationFrame(() => {
					layoutFrame = undefined;
					const height = mainPane.getHeight();
					const close = bars[last].close;
					const anchor = scenario || close == null ? null : main.priceToCoordinate(close);
					const positioned = levels.map((level) => ({
						...level,
						y: main.priceToCoordinate(level.price)
					}));
					const width = node.clientWidth;
					const signature = [
						width < 520,
						height,
						anchor,
						...positioned.map((level) => level.y)
					].join('|');
					if (signature === previousLayout) return;
					previousLayout = signature;
					const decisions = layoutLevels(positioned, height, width, anchor);
					decisions.forEach((decision, index) => {
						const handle = levels[index].handle;
						const previous = handle.options();
						if (
							previous.lineVisible !== decision.lineVisible ||
							previous.axisLabelVisible !== decision.axisLabelVisible ||
							previous.title !== decision.title
						)
							handle.applyOptions(decision);
					});
				});
			}
		});
	const points = new Map<Time, IndicatorBar>(bars.map((b) => [b.date, b]));
	chart.subscribeCrosshairMove((e) => hover(e.time ? points.get(e.time) : undefined));
	chart.subscribeClick((e) => {
		if (!e.point || e.paneIndex !== 0) return;
		const price = main.coordinateToPrice(e.point.y);
		if (price != null && price > 0) draw(price);
	});
	function reset() {
		main.priceScale().applyOptions({ autoScale: true });
		const sessions = Math.min(bars.length, opt.sessions);
		const padding = projection && scenario ? 88 : 48;
		const gap = Math.ceil(
			(padding * (sessions + future)) / Math.max(100, node.clientWidth - 80 - padding)
		);
		scale.setVisibleLogicalRange({
			from: Math.max(0, bars.length - opt.sessions),
			to: last + future + gap
		});
	}
	reset();
	return {
		reset,
		scale,
		remove: () => {
			if (layoutFrame != null) cancelAnimationFrame(layoutFrame);
			chart.remove();
		},
		zoom: (multiplier: number) => {
			const { barSpacing } = scale.options();
			scale.applyOptions({ barSpacing: barSpacing * multiplier });
		}
	};
}
