import type { ClosedTrade, EquityPoint, OpenPosition } from "./types";

export function summarize(points: EquityPoint[], closed: ClosedTrade[], fallbackStart: number) {
  const series = [...points].sort((a, b) => a.t.localeCompare(b.t));
  const start = series[0]?.equity ?? fallbackStart;
  const current = series[series.length - 1]?.equity ?? start;
  const pnl = current - fallbackStart;
  const pnlPct = fallbackStart ? pnl / fallbackStart : 0;
  const wins = closed.filter((trade) => trade.outcome === "win").length;
  const losses = closed.filter((trade) => trade.outcome === "loss").length;
  const pushes = closed.filter((trade) => trade.outcome === "push").length;
  const decided = wins + losses;
  return { series, start: fallbackStart, firstEquity: start, current, pnl, pnlPct, wins, losses, pushes, decided };
}

export const GOAL_TARGET = 10_000;

export function goalProgress(current: number, start: number, target = GOAL_TARGET) {
  const span = target - start;
  const ratio = span > 0 ? Math.min(1, Math.max(0, (current - start) / span)) : 0;
  return {
    ratio,
    remaining: Math.max(0, target - current),
    reached: current >= target,
  };
}

export function bookPnl(open: OpenPosition[], closed: ClosedTrade[]) {
  const realized = closed.reduce((sum, trade) => sum + trade.realizedPnl, 0);
  const unrealized = open.reduce((sum, position) => sum + position.unrealizedPnl, 0);
  return { realized, unrealized, total: realized + unrealized };
}
