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

export function bookPnl(open: OpenPosition[], closed: ClosedTrade[]) {
  const realized = closed.reduce((sum, trade) => sum + trade.realizedPnl, 0);
  const unrealized = open.reduce((sum, position) => sum + position.unrealizedPnl, 0);
  return { realized, unrealized, total: realized + unrealized };
}
