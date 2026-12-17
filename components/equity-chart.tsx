"use client";

import { useId, useMemo, useState } from "react";
import { dayLabel, money, pnlClass } from "@/lib/format";
import { GOAL_TARGET } from "@/lib/metrics";
import type { EquityPoint } from "@/lib/types";

const fullBox = { width: 640, height: 260, pad: { l: 10, r: 10, t: 28, b: 26 } };
const compactBox = { width: 360, height: 270, pad: { l: 16, r: 16, t: 36, b: 22 } };

function axisDay(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kuala_Lumpur",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

function roundMoney(value: number) {
  if (Number.isInteger(value)) return `$${value.toLocaleString("en-US")}`;
  return money(value);
}

export function EquityChart({
  points,
  start,
  goal = GOAL_TARGET,
  compact = false,
}: {
  points: EquityPoint[];
  start: number;
  goal?: number;
  compact?: boolean;
}) {
  const gradRaw = useId();
  const gradId = `eqg${gradRaw.replace(/:/g, "")}`;
  const [hover, setHover] = useState<number | null>(null);
  const { width, height, pad } = compact ? compactBox : fullBox;

  const model = useMemo(() => {
    const series = points.length ? points : [{ t: new Date(0).toISOString(), equity: start }];
    const values = series.map((point) => point.equity);
    const min = Math.min(start, ...values);
    const max = Math.max(start, ...values);
    const span = max - min || 1;
    const yMin = min - span * 0.22;
    const yMax = max + span * 0.28;
    const ySpan = yMax - yMin || 1;
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const yFor = (value: number) => pad.t + (1 - (value - yMin) / ySpan) * innerH;
    const coords = series.map((point, index) => {
      const x = pad.l + (index / Math.max(series.length - 1, 1)) * innerW;
      return { x, y: yFor(point.equity), point };
    });
    const line = coords
      .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
      .join(" ");
    const startY = yFor(start);
    const first = coords[0];
    const last = coords[coords.length - 1];
    const area = `${line} L${last.x.toFixed(1)},${startY.toFixed(1)} L${first.x.toFixed(1)},${startY.toFixed(1)} Z`;
    const goalInside = goal >= yMin && goal <= yMax;
    return { coords, line, area, startY, first, last, goalY: goalInside ? yFor(goal) : null };
  }, [points, start, goal, width, height, pad]);

  const delta = (model.last?.point.equity ?? start) - start;
  const stroke = delta < -0.005 ? "#ff3d5e" : delta > 0.005 ? "#99ffbc" : "#c2d6ff";
  const active = hover === null ? null : model.coords[hover];
  const tipBelow = active ? active.y < pad.t + 56 : false;
  const tipShift = !active ? "" : active.x < width * 0.22 ? " start" : active.x > width * 0.78 ? " end" : "";

  function pick(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !model.coords.length) return;
    const x = ((event.clientX - rect.left) / rect.width) * width;
    let best = 0;
    let dist = Infinity;
    for (let index = 0; index < model.coords.length; index += 1) {
      const next = Math.abs(model.coords[index].x - x);
      if (next < dist) {
        dist = next;
        best = index;
      }
    }
    setHover((prev) => (prev === best ? prev : best));
  }

  const lastEquity = model.last?.point.equity ?? start;

  return (
    <div className={compact ? "eq-chart compact" : "eq-chart"}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Equity from ${roundMoney(start)} to ${money(lastEquity)}. Goal ${roundMoney(goal)}.`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1={pad.t} x2="0" y2={model.startY}>
            <stop offset="0%" stopColor={stroke} stopOpacity="0.38" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <rect className="eq-hit" x="0" y="0" width={width} height={height} />
        {compact ? null : (
          <text className="eq-goal" x={width - pad.r} y="16" textAnchor="end">
            Goal {roundMoney(goal)}
          </text>
        )}
        {model.goalY !== null ? (
          <line className="eq-goal-line" x1={pad.l} x2={width - pad.r} y1={model.goalY} y2={model.goalY} />
        ) : null}
        <line className="eq-start" x1={pad.l} x2={width - pad.r} y1={model.startY} y2={model.startY} />
        <text
          className="eq-start-label"
          x={width - pad.r}
          y={compact ? Math.max(22, model.startY - 18) : model.startY < pad.t + 36 ? model.startY + 14 : model.startY - 6}
          textAnchor="end"
        >
          {compact ? roundMoney(start) : `Start ${roundMoney(start)}`}
        </text>
        <path className="eq-area" d={model.area} fill={`url(#${gradId})`} />
        <path className="eq-line" d={model.line} stroke={stroke} strokeWidth={compact ? 3.5 : 2.25} />
        {model.last ? <circle className="eq-dot" cx={model.last.x} cy={model.last.y} r="3.5" fill={stroke} /> : null}
        {active ? (
          <g>
            <line className="eq-cross" x1={active.x} x2={active.x} y1={pad.t} y2={height - pad.b} />
            <circle cx={active.x} cy={active.y} r="4.5" fill={stroke} />
          </g>
        ) : null}
        {!compact && model.first ? (
          <text className="eq-axis" x={pad.l} y={height - 6}>
            {axisDay(model.first.point.t)}
          </text>
        ) : null}
        {!compact && model.last ? (
          <text className="eq-axis" x={width - pad.r} y={height - 6} textAnchor="end">
            {axisDay(model.last.point.t)}
          </text>
        ) : null}
      </svg>
      {!compact && active ? (
        <div
          className={`eq-tip${tipBelow ? " below" : ""}${tipShift}`}
          style={{ left: `${(active.x / width) * 100}%`, top: `${(active.y / height) * 100}%` }}
        >
          <span>{dayLabel(active.point.t)}</span>
          <strong>{money(active.point.equity)}</strong>
          <em className={pnlClass(active.point.equity - start)}>{money(active.point.equity - start, true)}</em>
        </div>
      ) : null}
    </div>
  );
}
