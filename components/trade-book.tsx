"use client";

import { useMemo, useState } from "react";
import { money, pnlClass, price, when } from "@/lib/format";
import type { ClosedTrade, OpenPosition, Side, TradeOutcome } from "@/lib/types";

type OpenSort = "opened" | "pnl" | "size" | "market";
type ClosedSort = "closed" | "pnl" | "size" | "market";

export function TradeBook({ open, closed }: { open: OpenPosition[]; closed: ClosedTrade[] }) {
  return (
    <>
      <OpenTable rows={open} />
      <ClosedTable rows={closed} />
    </>
  );
}

function OpenTable({ rows }: { rows: OpenPosition[] }) {
  const [side, setSide] = useState<"all" | Side>("all");
  const [sort, setSort] = useState<OpenSort>("opened");
  const visible = useMemo(() => {
    const next = rows.filter((row) => side === "all" || row.side === side);
    next.sort((a, b) => compareOpen(a, b, sort));
    return next;
  }, [rows, side, sort]);

  return (
    <section className="book-section" aria-labelledby="open-title">
      <div className="section-title">
        <h2 id="open-title">Open positions</h2>
        <span>{visible.length}</span>
      </div>
      <div className="toolbar">
        <label>
          Side
          <select value={side} onChange={(event) => setSide(event.target.value)}>
            <option value="all">All</option>
            {[...new Set(rows.map((row) => row.side).filter(Boolean))].sort().map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as OpenSort)}>
            <option value="opened">Opened</option>
            <option value="pnl">Unrealized P&L</option>
            <option value="size">Size</option>
            <option value="market">Market</option>
          </select>
        </label>
      </div>
      {visible.length === 0 ? <p className="empty">No open positions.</p> : null}
      <div className="cards">
        {visible.map((row) => (
          <article key={row.id} className="card trade-card">
            <div className="trade-top">
              <Market market={row.market} href={row.outcomeUrl} />
              <span className={`side ${row.side.toLowerCase()}`}>{row.side}</span>
            </div>
            <dl className="meta">
              <div><dt>Entry</dt><dd>{price(row.entryPrice)}</dd></div>
              <div><dt>Now</dt><dd>{price(row.currentPrice)}</dd></div>
              <div><dt>Size</dt><dd>{money(row.size)}</dd></div>
              <div><dt>Unrealized</dt><dd className={pnlClass(row.unrealizedPnl)}>{money(row.unrealizedPnl, true)}</dd></div>
            </dl>
            <p className="when">Opened {when(row.openedAt)}</p>
            <Reason text={row.reasoning} />
          </article>
        ))}
      </div>
      <div className="table-wrap card">
        <table>
          <thead>
            <tr>
              <th>Market</th>
              <th>Side</th>
              <th className="numc">Entry</th>
              <th className="numc">Now</th>
              <th className="numc">Size</th>
              <th className="numc">Unrealized</th>
              <th>Opened</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                <td>
                  <Market market={row.market} href={row.outcomeUrl} />
                  <Reason text={row.reasoning} />
                </td>
                <td className={`side ${row.side.toLowerCase()}`}>{row.side}</td>
                <td className="numc">{price(row.entryPrice)}</td>
                <td className="numc">{price(row.currentPrice)}</td>
                <td className="numc">{money(row.size)}</td>
                <td className={`numc ${pnlClass(row.unrealizedPnl)}`}>{money(row.unrealizedPnl, true)}</td>
                <td className="when">{when(row.openedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ClosedTable({ rows }: { rows: ClosedTrade[] }) {
  const [side, setSide] = useState<"all" | Side>("all");
  const [outcome, setOutcome] = useState<"all" | TradeOutcome>("all");
  const [sort, setSort] = useState<ClosedSort>("closed");
  const visible = useMemo(() => {
    const next = rows.filter((row) => (side === "all" || row.side === side) && (outcome === "all" || row.outcome === outcome));
    next.sort((a, b) => compareClosed(a, b, sort));
    return next;
  }, [rows, side, outcome, sort]);

  return (
    <section className="book-section" aria-labelledby="closed-title">
      <div className="section-title">
        <h2 id="closed-title">Past trades</h2>
        <span>{visible.length}</span>
      </div>
      <div className="toolbar">
        <label>
          Side
          <select value={side} onChange={(event) => setSide(event.target.value)}>
            <option value="all">All</option>
            {[...new Set(rows.map((row) => row.side).filter(Boolean))].sort().map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Result
          <select value={outcome} onChange={(event) => setOutcome(event.target.value as "all" | TradeOutcome)}>
            <option value="all">All</option>
            <option value="win">Win</option>
            <option value="loss">Loss</option>
            <option value="push">Push</option>
          </select>
        </label>
        <label>
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as ClosedSort)}>
            <option value="closed">Closed</option>
            <option value="pnl">Realized P&L</option>
            <option value="size">Size</option>
            <option value="market">Market</option>
          </select>
        </label>
      </div>
      {visible.length === 0 ? <p className="empty">No trades for this filter.</p> : null}
      <div className="cards">
        {visible.map((row) => (
          <article key={row.id} className="card trade-card">
            <div className="trade-top">
              <Market market={row.market} href={row.outcomeUrl} />
              <span className={`tag ${row.outcome}`}>{row.outcome}</span>
            </div>
            <div className="trade-top">
              <span className={`side ${row.side.toLowerCase()}`}>{row.side}</span>
              <b className={pnlClass(row.realizedPnl)}>{money(row.realizedPnl, true)}</b>
            </div>
            <dl className="meta">
              <div><dt>Entry</dt><dd>{price(row.entryPrice)}</dd></div>
              <div><dt>Exit</dt><dd>{price(row.exitPrice)}</dd></div>
              <div><dt>Size</dt><dd>{money(row.size)}</dd></div>
            </dl>
            <p className="when">Opened {when(row.openedAt)}</p>
            <p className="when">Closed {when(row.closedAt)}</p>
            <Reason text={row.reasoning} />
          </article>
        ))}
      </div>
      <div className="table-wrap card">
        <table>
          <thead>
            <tr>
              <th>Market</th>
              <th>Side</th>
              <th className="numc">Entry</th>
              <th className="numc">Exit</th>
              <th className="numc">Size</th>
              <th className="numc">Realized</th>
              <th>Result</th>
              <th>Opened</th>
              <th>Closed</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                <td>
                  <Market market={row.market} href={row.outcomeUrl} />
                  <Reason text={row.reasoning} />
                </td>
                <td className={`side ${row.side.toLowerCase()}`}>{row.side}</td>
                <td className="numc">{price(row.entryPrice)}</td>
                <td className="numc">{price(row.exitPrice)}</td>
                <td className="numc">{money(row.size)}</td>
                <td className={`numc ${pnlClass(row.realizedPnl)}`}>{money(row.realizedPnl, true)}</td>
                <td><span className={`tag ${row.outcome}`}>{row.outcome}</span></td>
                <td className="when">{when(row.openedAt)}</td>
                <td className="when">{when(row.closedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Reason({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <button type="button" className={open ? "reason open" : "reason"} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      {text}
    </button>
  );
}

function Market({ market, href }: { market: string; href: string | null }) {
  if (!href || /outcome\.xyz/i.test(href)) return <span className="market-name">{market}</span>;
  return (
    <a className="market-name" href={href} target="_blank" rel="noreferrer">
      {market}
    </a>
  );
}

function compareOpen(a: OpenPosition, b: OpenPosition, sort: OpenSort) {
  if (sort === "pnl") return b.unrealizedPnl - a.unrealizedPnl;
  if (sort === "size") return b.size - a.size;
  if (sort === "market") return a.market.localeCompare(b.market);
  return b.openedAt.localeCompare(a.openedAt);
}

function compareClosed(a: ClosedTrade, b: ClosedTrade, sort: ClosedSort) {
  if (sort === "pnl") return b.realizedPnl - a.realizedPnl;
  if (sort === "size") return b.size - a.size;
  if (sort === "market") return a.market.localeCompare(b.market);
  return b.closedAt.localeCompare(a.closedAt);
}
