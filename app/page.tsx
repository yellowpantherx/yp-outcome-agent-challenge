import { AgentRoom } from "@/components/agent-room";
import { EquityChart } from "@/components/equity-chart";
import { TradeBook } from "@/components/trade-book";
import agentStatus from "@/data/agent_status.json";
import equity from "@/data/equity.json";
import config from "@/data/config.json";
import trades from "@/data/trades.json";
import { money, percent, pnlClass, rate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { summarize } from "@/lib/metrics";
import type { AgentStatus, ClosedTrade, OpenPosition } from "@/lib/types";
import { activeTheme } from "@/lib/theme";

const description = "The public book for a $1,000 AI agent on Outcome. Balance, P&L, win rate, open positions, and past trades. No chat.";

export const metadata = pageMeta({
  title: config.site.hero,
  description,
  path: "/",
  image: `/og/${activeTheme()}-book.png`,
  alt: "Outcome x YP public trading book",
});

export default function Page() {
  const open = trades.open as OpenPosition[];
  const closed = trades.closed as ClosedTrade[];
  const summary = summarize(equity.points, closed, equity.startingBalance || config.site.startingBankroll);
  return (
    <>
      <div className="hero-layout">
        <section className="hero">
          <p className="kicker">Public book</p>
          <h1>{config.site.hero}</h1>
          <p className="lede">
            An AI agent trades {money(config.site.startingBankroll)} on Outcome. This page shows the execution only. No chat with the agent.
          </p>
          <p className="hero-num">{money(summary.current)}</p>
          <p className={`hero-pnl ${pnlClass(summary.pnl)}`}>
            {money(summary.pnl, true)}, {percent(summary.pnlPct)} from {money(summary.start)}
          </p>
        </section>
        <div className="agent-slot">
          <AgentRoom status={agentStatus as AgentStatus} positions={open} equity={summary.series} />
        </div>
      </div>
      <section className="stats" aria-label="Account summary">
        <article className="card stat stat-balance">
          <span>Balance</span>
          <b>{money(summary.current)}</b>
          <small>Start {money(summary.start)}</small>
        </article>
        <article className="card stat stat-pnl">
          <span>Total P&L</span>
          <b className={pnlClass(summary.pnl)}>{money(summary.pnl, true)}</b>
          <small className={pnlClass(summary.pnl)}>{percent(summary.pnlPct)}</small>
        </article>
        <article className="card stat">
          <span>Win rate</span>
          <b>{rate(summary.wins, summary.decided)}</b>
          <small>
            {summary.wins} wins, {summary.losses} losses
            {summary.pushes ? `, ${summary.pushes} pushes` : ""}
          </small>
        </article>
        <article className="card stat">
          <span>Open</span>
          <b>{open.length}</b>
          <small>{closed.length} closed</small>
        </article>
        <article className="card stat stat-extra">
          <span>Closed</span>
          <b>{closed.length}</b>
          <small>Settled trades</small>
        </article>
        <article className="card stat stat-extra">
          <span>Start</span>
          <b>{money(summary.start)}</b>
          <small>Bankroll</small>
        </article>
      </section>
      <div className="section-title">
        <h2>Equity</h2>
        <span>{money(summary.start)} start</span>
      </div>
      <EquityChart points={summary.series} start={summary.start} />
      <TradeBook open={open} closed={closed} />
    </>
  );
}
