import type {
	IPrimitivePaneView,
	ISeriesApi,
	ITimeScaleApi,
	Logical,
	Time
} from 'lightweight-charts';
import type { Projection } from '#lib/types.ts';

export function coneView(
	series: ISeriesApi<'Candlestick'> | ISeriesApi<'Line'>,
	scale: ITimeScaleApi<Time>,
	last: number,
	projection: Projection,
	ink: string,
	background: string
): IPrimitivePaneView {
	const { base, horizon, bands } = projection;
	return {
		renderer: () => ({
			draw(target) {
				const start = scale.logicalToCoordinate(last as Logical);
				const origin = series.priceToCoordinate(base);
				if (start == null || origin == null) return;
				const step = scale.options().barSpacing;
				const end = start + horizon * step;
				target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
					if (start > mediaSize.width || end < -32) return;
					const curves = bands.map((band) => band.map((price) => series.priceToCoordinate(price)!));
					const [low, mid, high] = curves;
					ctx.save();
					ctx.beginPath();
					ctx.moveTo(start, origin);
					high.forEach((y, i) => ctx.lineTo(start + (i + 1) * step, y));
					for (let i = horizon - 1; i >= 0; i--) ctx.lineTo(start + (i + 1) * step, low[i]);
					ctx.closePath();
					const fill = ctx.createLinearGradient(start, 0, end, 0);
					fill.addColorStop(0, 'rgba(36,169,221,.08)');
					fill.addColorStop(1, 'rgba(36,169,221,.24)');
					ctx.fillStyle = fill;
					ctx.fill();
					ctx.strokeStyle = 'rgba(36,169,221,.5)';
					ctx.stroke();
					ctx.beginPath();
					ctx.moveTo(start, origin);
					mid.forEach((y, i) => ctx.lineTo(start + (i + 1) * step, y));
					ctx.lineWidth = 1.7;
					ctx.setLineDash([4, 3]);
					ctx.strokeStyle = ink;
					ctx.stroke();
					ctx.setLineDash([]);
					ctx.font = '600 11px monospace';
					ctx.textBaseline = 'middle';
					const center = mid[horizon - 1];
					const labels = [
						Math.max(low[horizon - 1], center + 16),
						center,
						Math.min(high[horizon - 1], center - 16)
					];
					labels.forEach((y, i) => {
						ctx.fillStyle = background;
						ctx.fillRect(end + 2, y - 7, 26, 14);
						ctx.fillStyle = ink;
						ctx.fillText(['P10', 'P50', 'P90'][i], end + 5, y);
					});
					ctx.restore();
				});
			}
		})
	};
}
