import {
	CandlestickSeries,
	createChart,
	createSeriesMarkers,
	CrosshairMode,
	HistogramSeries,
	LineSeries,
	LineStyle,
	type IPrimitivePaneView,
	type Time
} from 'lightweight-charts';
import type { IndicatorBar, ResearchStock, Detection } from '#lib/types.ts';
import { fmtNum } from '#lib/format.ts';

export type Overlay = 'volume' | 'rsi' | 'ma' | 'fib' | 'sr';
export type Options = Record<Overlay, boolean> & { line: boolean; sessions: number };
export function plot(
	node: HTMLElement,
	bars: IndicatorBar[],
	stock: ResearchStock | undefined,
	opt: Options,
	marks: number[],
	events: Detection[],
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
		timeScale: { borderColor: color('--border'), rightOffset: 5, minBarSpacing: 0.1 },
		crosshair: { mode: CrosshairMode.Normal },
		localization: { locale: 'id-ID', dateFormat: 'dd MMM yyyy' }
	});
	const priceFormat = {
		type: 'custom' as const,
		minMove: 0.01,
		formatter: (v: number) => fmtNum(v, Number.isInteger(v) ? 0 : 2)
	};
	const candles = chart.addSeries(CandlestickSeries, {
		upColor: mint,
		downColor: red,
		wickUpColor: mint,
		wickDownColor: red,
		borderVisible: false,
		visible: !opt.line,
		priceFormat
	});
	const closeLine = chart.addSeries(LineSeries, {
		color: mint,
		lineWidth: 2,
		visible: opt.line,
		priceFormat
	});
	if (opt.line) closeLine.setData(bars.map((b) => ({ time: b.date, value: b.close! })));
	else
		candles.setData(
			bars.map((b) => ({
				time: b.date,
				open: b.open!,
				high: b.high!,
				low: b.low!,
				close: b.close!
			}))
		);
	const main = opt.line ? closeLine : candles;
	const dated = new Map(bars.map((b) => [b.date, b]));
	const signals = new Map<string, Detection>();
	for (const event of events) {
		if (dated.has(event.date) && !signals.has(event.date)) signals.set(event.date, event);
	}
	createSeriesMarkers(
		main,
		[...signals.values()].map((event) => ({
			time: event.date,
			position: event.side > 0 ? ('belowBar' as const) : ('aboveBar' as const),
			color: event.side > 0 ? mint : red,
			shape: event.side > 0 ? ('arrowUp' as const) : ('arrowDown' as const),
			text: event.date === bars.at(-1)?.date ? event.label : undefined
		}))
	);
	function horizontal(price: number | null, title: string, color: string, solid = false) {
		if (price == null) return;
		main.createPriceLine({
			price,
			title: node.clientWidth < 520 ? '' : title,
			color,
			lineWidth: 1,
			lineStyle: solid ? LineStyle.Solid : LineStyle.Dotted,
			axisLabelVisible: true
		});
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
		horizontal(stock.support, 'S20', mint);
		horizontal(stock.resistance, 'R20', red);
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
			horizontal(value, key.replace('.', ',') + '%', boundary ? mint : color('--muted'), boundary);
		}
	}
	for (const price of marks) horizontal(price, 'Garis', '#dca54b', true);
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
					color: b.close! >= b.open! ? '#23946f99' : '#d64d6099'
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
			pane++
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
	chart.panes()[0].setStretchFactor(5);
	const points = new Map<Time, IndicatorBar>(bars.map((b) => [b.date, b]));
	chart.subscribeCrosshairMove((e) => hover(e.time ? points.get(e.time) : undefined));
	chart.subscribeClick((e) => {
		if (!e.point || e.paneIndex !== 0) return;
		const price = main.coordinateToPrice(e.point.y);
		if (price != null && price > 0) draw(price);
	});
	const scale = chart.timeScale();
	function reset() {
		main.priceScale().applyOptions({ autoScale: true });
		const gap = Math.ceil((48 * opt.sessions) / Math.max(190, node.clientWidth - 120));
		scale.setVisibleLogicalRange({
			from: Math.max(0, bars.length - opt.sessions),
			to: bars.length + gap
		});
	}
	reset();
	return {
		reset,
		scale,
		remove: () => chart.remove(),
		zoom: (multiplier: number) => {
			const { barSpacing } = scale.options();
			scale.applyOptions({ barSpacing: barSpacing * multiplier });
		}
	};
}
