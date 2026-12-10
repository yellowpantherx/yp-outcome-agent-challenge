import type { EquityPoint } from "@/lib/types";

export function Sparkline({ points, start }: { points: EquityPoint[]; start: number }) {
  const width = 320;
  const height = 120;
  const pad = { l: 8, r: 8, t: 12, b: 18 };
  const values = points.map((point) => point.equity);
  const min = Math.min(start, ...values);
  const max = Math.max(start, ...values);
  const span = max - min || 1;
  const coords = points.map((point, index) => {
    const x = pad.l + (index / Math.max(points.length - 1, 1)) * (width - pad.l - pad.r);
    const y = pad.t + (1 - (point.equity - min) / span) * (height - pad.t - pad.b);
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const startY = pad.t + (1 - (start - min) / span) * (height - pad.t - pad.b);
  return (
    <svg className="op-spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Equity sparkline">
      <line x1={pad.l} x2={width - pad.r} y1={startY} y2={startY} stroke="rgba(245,248,255,0.18)" strokeDasharray="3 4" />
      <path d={coords.join(" ")} fill="none" stroke="#f5f8ff" strokeWidth="1.5" />
    </svg>
  );
}
