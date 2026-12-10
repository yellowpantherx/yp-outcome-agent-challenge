import { dayLabel, money } from "@/lib/format";
import type { EquityPoint } from "@/lib/types";

export function EquityChart({ points, start }: { points: EquityPoint[]; start: number }) {
  const width = 720;
  const height = 240;
  const pad = { l: 56, r: 16, t: 18, b: 32 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const values = points.map((point) => point.equity);
  const min = Math.min(start, ...values);
  const max = Math.max(start, ...values);
  const span = max - min || 1;
  const coords = points.map((point, index) => {
    const x = pad.l + (index / Math.max(points.length - 1, 1)) * innerW;
    const y = pad.t + (1 - (point.equity - min) / span) * innerH;
    return { x, y, point };
  });
  const line = coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
    .join(" ");
  const last = coords[coords.length - 1];
  const first = coords[0];
  const area = `${line} L${last.x.toFixed(1)},${(pad.t + innerH).toFixed(1)} L${first.x.toFixed(1)},${(pad.t + innerH).toFixed(1)} Z`;
  const startY = pad.t + (1 - (start - min) / span) * innerH;
  const axisBottom = pad.t + innerH;
  const showMin = Math.abs(startY - axisBottom) > 16;
  const showMax = Math.abs(startY - pad.t) > 16;

  return (
    <figure className="card chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Equity curve from ${money(start)} to ${money(last.point.equity)}`}>
        <line className="chart-grid" x1={pad.l} x2={width - pad.r} y1={startY} y2={startY} />
        <text className="chart-label" x={width - pad.r} y={Math.min(axisBottom - 4, Math.max(pad.t + 14, startY - 8))} textAnchor="end">
          Start {money(start)}
        </text>
        <path className="chart-area" d={area} />
        <path className="chart-line" d={line} />
        <circle className="chart-dot" cx={last.x} cy={last.y} r="4" />
        <text className="chart-label" x={pad.l} y={height - 8}>
          {dayLabel(first.point.t)}
        </text>
        <text className="chart-label" x={width - pad.r} y={height - 8} textAnchor="end">
          {dayLabel(last.point.t)}
        </text>
        {showMax ? (
          <text className="chart-label" x={4} y={pad.t + 4}>
            {money(max)}
          </text>
        ) : null}
        {showMin ? (
          <text className="chart-label" x={4} y={axisBottom}>
            {money(min)}
          </text>
        ) : null}
      </svg>
    </figure>
  );
}
