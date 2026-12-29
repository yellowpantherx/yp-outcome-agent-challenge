"use client";

import { useEffect, useMemo, useState } from "react";
import { AgentRoom } from "@/components/agent-room";
import { EquityChart } from "@/components/equity-chart";
import { FeaturedBoard, type FeaturedItem } from "@/components/featured-board";
import { Sparkline } from "@/components/sparkline";
import { clockMYT, money, percent, pnlClass, rate, whenShort } from "@/lib/format";
import type { LayoutId } from "@/lib/layout-id";
import { GOAL_TARGET, goalProgress } from "@/lib/metrics";
import type {
  AgentStatus,
  ClosedTrade,
  AudienceEntry,
  EquityPoint,
  OpenPosition,
  PrizesConfig,
  ScoringConfig,
  SeriesPostScore,
  TradeOutcome,
} from "@/lib/types";
import { useLayoutMode } from "./layout-mode";

type Summary = {
  current: number;
  pnl: number;
  pnlPct: number;
  start: number;
  wins: number;
  losses: number;
  decided: number;
  series: EquityPoint[];
  baseline?: number;
};

type Drawer = "open" | "closed" | "leaders" | "points" | null;
type PhoneTab = "open" | "closed" | "leaders";

export function OnePager(props: {
  sentence: string;
  summary: Summary;
  open: OpenPosition[];
  closed: ClosedTrade[];
  leaders: AudienceEntry[];
  posts: SeriesPostScore[];
  status: AgentStatus;
  scoring: ScoringConfig;
  prizes: PrizesConfig;
  author: string;
  featured: { weekLabel: string; dates?: string; items: FeaturedItem[] };
  chartStart?: number;
  outcomeRef: string;
  rulesTitle: string;
  rules: string[];
  profileUrl?: string;
  liveUpdatedAt?: number | null;
  walletUrl?: string;
  flowNote?: string;
}) {
  const { layout } = useLayoutMode();
  const [phone, setPhone] = useState(false);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 800px)");
    const apply = () => {
      setPhone(query.matches);
      document.documentElement.dataset.phone = query.matches ? "1" : "0";
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  const latestOpen = useMemo(() => [...props.open].sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 10), [props.open]);
  const latestClosed = useMemo(() => [...props.closed].sort((a, b) => b.closedAt.localeCompare(a.closedAt)).slice(0, 10), [props.closed]);
  const top = props.leaders.slice(0, 10);

  return (
    <div className="op" data-layout-view={layout} data-phone={phone ? "1" : "0"}>
      {phone ? (
        <PhoneBoard {...props} layout={layout} openRows={latestOpen} closedRows={latestClosed} leaders={top} note={note} setNote={setNote} onShow={setDrawer} />
      ) : layout === "e1" ? (
        <Command {...props} openRows={latestOpen} closedRows={latestClosed} leaders={top} note={note} setNote={setNote} onShow={setDrawer} />
      ) : layout === "e3" ? (
        <Stage {...props} openRows={latestOpen} closedRows={latestClosed} leaders={top} note={note} setNote={setNote} onShow={setDrawer} />
      ) : (
        <Split {...props} openRows={latestOpen} closedRows={latestClosed} leaders={top} note={note} setNote={setNote} onShow={setDrawer} />
      )}
      {drawer ? <Sheet {...props} drawer={drawer} onClose={() => setDrawer(null)} /> : null}
    </div>
  );
}

function Command(props: BoardProps) {
  return (
    <div className="op-e1">
      <section className="op-tile op-balance-tile">
        <Balance summary={props.summary} sentence={props.sentence} openCount={props.open.length} closedCount={props.closed.length} />
      </section>
      <section className="op-tile op-room-tile">
        <AgentRoom status={props.status} positions={props.open} equity={props.summary.series} featured={props.featured} outcomeRef={props.outcomeRef} variant="hero" />
      </section>
      <section className="op-tile op-spark-tile">
        <header className="op-tile-h"><h2>Equity</h2><span>MYT</span></header>
        <Sparkline points={props.summary.series} start={props.summary.start} />
      </section>
      <ListTile title="Open" count={props.open.length} onShow={() => props.onShow("open")}>
        <TradeLines rows={props.openRows} kind="open" note={props.note} setNote={props.setNote} />
      </ListTile>
      <ListTile title="History" count={props.closed.length} onShow={() => props.onShow("closed")}>
        <TradeLines rows={props.closedRows} kind="closed" note={props.note} setNote={props.setNote} />
      </ListTile>
      <ListTile title="Leaderboard" note={LEADER_NOTE} count={props.leaders.length} onShow={() => props.onShow("leaders")}>
        {props.leaders.length ? <LeaderLines rows={props.leaders.slice(0, 10)} /> : <p className="op-empty">Leaderboard updating</p>}
      </ListTile>
    </div>
  );
}

function Split(props: BoardProps) {
  const [tab, setTab] = useState<PhoneTab | "points">("open");
  return (
    <div className="op-e2">
      <div className="op-e2-left">
        <Balance summary={props.summary} sentence={props.sentence} openCount={props.open.length} closedCount={props.closed.length} />
        <div className="op-spark-block">
          <header className="op-tile-h"><h2>Equity</h2><span>MYT</span></header>
          <Sparkline points={props.summary.series} start={props.summary.start} />
        </div>
      </div>
      <div className="op-e2-right">
        <section className="op-tile op-room-tile">
          <AgentRoom status={props.status} positions={props.open} equity={props.summary.series} featured={props.featured} outcomeRef={props.outcomeRef} variant="side" />
        </section>
        <section className="op-tile op-panel">
          <TabBar tab={tab} onChange={setTab} items={SPLIT_TABS} />
          <div className="op-tile-body">
            {tab === "open" ? <TradeLines rows={props.openRows} kind="open" note={props.note} setNote={props.setNote} /> : null}
            {tab === "closed" ? <TradeLines rows={props.closedRows} kind="closed" note={props.note} setNote={props.setNote} /> : null}
            {tab === "leaders" ? (props.leaders.length ? <LeaderLines rows={props.leaders.slice(0, 10)} /> : <p className="op-empty">Leaderboard updating</p>) : null}
            {tab === "points" ? <HowPoints {...props} /> : null}
          </div>
          {tab === "points" ? null : (
            <button className="op-more" type="button" onClick={() => props.onShow(tab === "leaders" ? "leaders" : tab === "closed" ? "closed" : "open")}>
              Show all
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

function Stage(props: BoardProps) {
  return (
    <div className="op-e3">
      <section className="op-stage">
        <div className="op-stage-readout">
          <FitPanel summary={props.summary} chartStart={props.chartStart} title={props.rulesTitle} rules={props.rules} profileUrl={props.profileUrl} liveUpdatedAt={props.liveUpdatedAt} walletUrl={props.walletUrl} flowNote={props.flowNote} />
        </div>
        <AgentRoom status={props.status} positions={props.open} equity={props.summary.series} featured={props.featured} outcomeRef={props.outcomeRef} variant="wide" />
      </section>
      <div className="op-cols">
        <ListTile title="Open" count={props.open.length} onShow={() => props.onShow("open")}>
          <TradeLines rows={props.openRows} kind="open" note={props.note} setNote={props.setNote} />
        </ListTile>
        <ListTile title="History" count={props.closed.length} onShow={() => props.onShow("closed")}>
          <TradeLines rows={props.closedRows} kind="closed" note={props.note} setNote={props.setNote} />
        </ListTile>
        <ListTile title="Leaderboard" note={LEADER_NOTE} count={props.leaders.length} onShow={() => props.onShow("leaders")}>
          {props.leaders.length ? <LeaderLines rows={props.leaders.slice(0, 10)} /> : <p className="op-empty">Leaderboard updating</p>}
        </ListTile>
      </div>
    </div>
  );
}

function PhoneBoard(props: BoardProps & { layout: LayoutId; onShow: (drawer: Drawer) => void }) {
  const [tab, setTab] = useState<PhoneTab>("open");
  const rows = tab === "open" ? props.openRows : tab === "closed" ? props.closedRows : null;
  return (
    <div className={`op-phone op-phone-${props.layout}`}>
      <div className="op-phone-top">
        {props.layout === "e3" ? (
          <div className="op-stage">
            <AgentRoom status={props.status} positions={props.open} equity={props.summary.series} featured={props.featured} outcomeRef={props.outcomeRef} variant="phone" />
            <div className="op-stage-readout">
              <FitPanel summary={props.summary} chartStart={props.chartStart} title={props.rulesTitle} rules={props.rules} profileUrl={props.profileUrl} liveUpdatedAt={props.liveUpdatedAt} walletUrl={props.walletUrl} flowNote={props.flowNote} />
            </div>
          </div>
        ) : (
          <>
            <section className="op-tile op-room-tile">
              <AgentRoom status={props.status} positions={props.open} equity={props.summary.series} featured={props.featured} outcomeRef={props.outcomeRef} variant="phone" />
            </section>
            <section className="op-tile op-balance-tile">
              <Balance summary={props.summary} sentence={props.sentence} openCount={props.open.length} closedCount={props.closed.length} compact />
            </section>
          </>
        )}
      </div>
      <TabBar tab={tab} onChange={setTab} items={PHONE_TABS} />
      <section className="op-tile op-phone-list">
        <div className="op-tile-body">
          {tab === "leaders" ? <p className="op-tile-note">{LEADER_NOTE}</p> : null}
          {tab === "leaders" && !props.leaders.length ? <p className="op-empty">Leaderboard updating</p> : rows ? <TradeLines rows={rows} kind={tab === "closed" ? "closed" : "open"} note={props.note} setNote={props.setNote} /> : <LeaderLines rows={props.leaders.slice(0, 10)} />}
        </div>
        <button className="op-more" type="button" onClick={() => props.onShow(tab === "leaders" ? "leaders" : tab === "closed" ? "closed" : "open")}>
          Show all
        </button>
      </section>
    </div>
  );
}

type BoardProps = {
  sentence: string;
  summary: Summary;
  open: OpenPosition[];
  closed: ClosedTrade[];
  leaders: AudienceEntry[];
  posts: SeriesPostScore[];
  status: AgentStatus;
  scoring: ScoringConfig;
  prizes: PrizesConfig;
  author: string;
  featured: { weekLabel: string; dates?: string; items: FeaturedItem[] };
  chartStart?: number;
  outcomeRef: string;
  rulesTitle: string;
  rules: string[];
  profileUrl?: string;
  liveUpdatedAt?: number | null;
  walletUrl?: string;
  flowNote?: string;
  openRows: OpenPosition[];
  closedRows: ClosedTrade[];
  note: string | null;
  setNote: (value: string | null) => void;
  onShow: (drawer: Drawer) => void;
};

function FitPanel({
  summary,
  chartStart,
  title,
  rules,
  profileUrl,
  liveUpdatedAt,
  walletUrl,
  flowNote,
}: {
  summary: Summary;
  chartStart?: number;
  title: string;
  rules: string[];
  profileUrl?: string;
  liveUpdatedAt?: number | null;
  walletUrl?: string;
  flowNote?: string;
}) {
  const goal = goalProgress(summary.current, summary.start, GOAL_TARGET);
  const pct = goal.ratio * 100;
  const digits = pct > 0 && pct < 10 ? 1 : 0;
  const way = `${pct.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
  const items = rules.map((rule) => rule.trim()).filter(Boolean);
  const baseline = chartStart ?? summary.series[0]?.equity ?? summary.current;
  return (
    <div className="op-fit">
      <div className="op-fit-bal">
        <p className="op-fit-now">{money(summary.current)}</p>
        <p className={`op-fit-pnl ${pnlClass(summary.pnl)}`}>
          {money(summary.pnl, true)} <span>{percent(summary.pnlPct)}</span>
        </p>
      </div>
      <div className="op-fit-goal">
        <p className="op-fit-goal-kicker">GOAL</p>
        <p className="op-fit-goal-h">$1K &gt; $10K</p>
        <div
          className="op-fit-track"
          role="progressbar"
          aria-valuemin={summary.start}
          aria-valuemax={GOAL_TARGET}
          aria-valuenow={Math.round(summary.current * 100) / 100}
          aria-label="Progress from the starting balance to the goal"
        >
          <span style={{ width: `${goal.ratio * 100}%` }} />
        </div>
        <p className="op-fit-goal-meta">{goal.reached ? "Reached" : `${way} · ${money(goal.remaining)} to go`}</p>
      </div>
      <div className="op-fit-chart">
        <EquityChart compact points={summary.series} start={baseline} goal={GOAL_TARGET} />
      </div>
      <div className="op-fit-rules-block">
        <h2>{title || "Rules"}</h2>
        {items.length ? (
          <ol className="op-fit-rules">
            {items.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        ) : null}
      </div>
      {profileUrl ? (
        <p className="op-fit-profile">
          <a href={profileUrl} target="_blank" rel="noopener noreferrer">View the live Outcome profile</a>
        </p>
      ) : null}
      {walletUrl ? (
        <p className="op-fit-live">
          {liveUpdatedAt ? `Live from Hyperliquid, updated ${clockMYT(liveUpdatedAt)}` : "Live from Hyperliquid"}
          <a href={walletUrl} target="_blank" rel="noopener noreferrer">Wallet</a>
          {flowNote ? <span>{flowNote}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

function Balance({
  summary,
  sentence,
  openCount,
  closedCount,
  compact,
}: {
  summary: Summary;
  sentence: string;
  openCount: number;
  closedCount: number;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "op-balance op-balance-compact" : "op-balance"}>
      <p className="op-kicker">{sentence}</p>
      <p className="op-balance-num">{money(summary.current)}</p>
      <p className={`op-balance-pnl ${pnlClass(summary.pnl)}`}>
        {money(summary.pnl, true)} <span>{percent(summary.pnlPct)}</span>
      </p>
      <dl className="op-mini">
        <div><dt>Win rate</dt><dd>{rate(summary.wins, summary.decided)}</dd></div>
        <div><dt>Open</dt><dd>{openCount}</dd></div>
        <div><dt>Closed</dt><dd>{closedCount}</dd></div>
      </dl>
    </div>
  );
}

function ListTile({ title, count, note, onShow, children }: { title: string; count: number; note?: string; onShow: () => void; children: React.ReactNode }) {
  return (
    <section className="op-tile">
      <header className="op-tile-h">
        <div>
          <h2>{title}</h2>
          {note ? <p className="op-tile-note">{note}</p> : null}
        </div>
        <span>{count}</span>
      </header>
      <div className="op-tile-body">{children}</div>
      <button className="op-more" type="button" onClick={onShow}>Show all</button>
    </section>
  );
}

function TradeLines({
  rows,
  kind,
  note,
  setNote,
}: {
  rows: Array<OpenPosition | ClosedTrade>;
  kind: "open" | "closed";
  note: string | null;
  setNote: (value: string | null) => void;
}) {
  return (
    <div className="op-lines">
      {rows.map((row) => {
        const pnl = "unrealizedPnl" in row ? row.unrealizedPnl : row.realizedPnl;
        const time = "closedAt" in row ? row.closedAt : row.openedAt;
        const reasoning = row.reasoning.trim();
        const active = reasoning !== "" && note === reasoning;
        const body = (
          <>
            <span className="op-line-market">{row.market}</span>
            <span className="op-line-side">{row.side}</span>
            <span className={`op-line-pnl ${pnlClass(pnl)}`}>{money(pnl, true)}</span>
            <span className="op-line-time">{time ? whenShort(time) : ""}</span>
            {active ? <span className="op-line-note">{reasoning}</span> : null}
          </>
        );
        if (!reasoning) return <div key={row.id} className="op-line">{body}</div>;
        return (
          <button key={row.id} type="button" className={active ? "op-line on" : "op-line"} onClick={() => setNote(active ? null : reasoning)}>
            {body}
          </button>
        );
      })}
      {rows.length === 0 ? <p className="op-empty">{kind === "open" ? "No open positions yet" : "No trades yet"}</p> : null}
    </div>
  );
}

function LeaderLines({ rows }: { rows: AudienceEntry[] }) {
  if (!rows.length) return <p className="op-empty">Leaderboard updating</p>;
  return (
    <div className="op-lines">
      {rows.map((row, index) => (
        <a key={row.handle || index} className="op-line op-leader" href={`https://x.com/${row.handle}`} target="_blank" rel="noopener noreferrer">
          <span className="op-rank">{index + 1}</span>
          {row.avatar ? <img src={row.avatar} alt="" width={28} height={28} /> : <span className="op-avatar" />}
          <span className="op-line-market">@{row.handle}</span>
          <span className="op-line-pnl">{row.score}</span>
        </a>
      ))}
    </div>
  );
}

function TabBar<T extends string>({
  tab,
  onChange,
  items,
}: {
  tab: T;
  onChange: (tab: T) => void;
  items: { id: T; label: string }[];
}) {
  return (
    <div className="op-tabs" role="tablist">
      {items.map((item) => (
        <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => onChange(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

const LEADER_NOTE = "Most active engagers for the Outcome Agent challenge on YP's X";

const PHONE_TABS: { id: PhoneTab; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "closed", label: "History" },
  { id: "leaders", label: "Leaderboard" },
];

const SPLIT_TABS: { id: PhoneTab | "points"; label: string }[] = [
  ...PHONE_TABS,
  { id: "points", label: "Points" },
];

function HowPoints({ scoring, author, prizes }: { scoring: ScoringConfig; author: string; prizes: PrizesConfig }) {
  return (
    <div className="op-points">
      <p>Engage on any @{author} post about the agent</p>
      <ul>
        <li><span>Reply</span><b>{scoring.reply}</b></li>
        <li><span>Quote</span><b>{scoring.quote}</b></li>
        <li><span>Repost</span><b>{scoring.repost}</b></li>
        <li><span>Like</span><b>{scoring.likesAvailable ? scoring.like : "Off"}</b></li>
        <li><span>Streak</span><b>+{scoring.streakBonusPerPost} to {scoring.streakBonusCap}</b></li>
        <li><span>Quality</span><b>0 to {scoring.qualityMax}</b></li>
      </ul>
      {prizes.enabled ? null : <p className="op-only">Points and shoutouts only.</p>}
    </div>
  );
}

function sideChoices(rows: Array<{ side: string }>): string[] {
  return [...new Set(rows.map((row) => row.side).filter(Boolean))].sort();
}

function Sheet(props: Omit<BoardProps, "openRows" | "closedRows" | "note" | "setNote" | "onShow"> & { drawer: Exclude<Drawer, null>; onClose: () => void }) {
  const [side, setSide] = useState<string>("all");
  const [outcome, setOutcome] = useState<"all" | TradeOutcome>("all");
  const [sort, setSort] = useState("new");
  const [query, setQuery] = useState("");
  const title = props.drawer === "open" ? "Open positions" : props.drawer === "closed" ? "History" : props.drawer === "leaders" ? "Leaderboard" : "How points work";

  const trades = useMemo(() => {
    if (props.drawer === "open") {
      const rows = props.open.filter((row) => side === "all" || row.side === side);
      rows.sort((a, b) => (sort === "pnl" ? b.unrealizedPnl - a.unrealizedPnl : sort === "market" ? a.market.localeCompare(b.market) : b.openedAt.localeCompare(a.openedAt)));
      return rows;
    }
    if (props.drawer === "closed") {
      const rows = props.closed.filter((row) => (side === "all" || row.side === side) && (outcome === "all" || row.outcome === outcome));
      rows.sort((a, b) => (sort === "pnl" ? b.realizedPnl - a.realizedPnl : sort === "market" ? a.market.localeCompare(b.market) : b.closedAt.localeCompare(a.closedAt)));
      return rows;
    }
    return [];
  }, [props.drawer, props.open, props.closed, side, outcome, sort]);

  const sideOptions = sideChoices(props.drawer === "closed" ? props.closed : props.open);
  const leaders = props.leaders.filter((row) => {
    const needle = query.trim().toLowerCase().replace(/^@/, "");
    if (!needle) return true;
    return row.handle.toLowerCase().includes(needle) || (row.name || "").toLowerCase().includes(needle);
  });

  return (
    <div className="op-drawer" role="dialog" aria-modal="true" aria-label={title}>
      <button className="op-backdrop" type="button" aria-label="Close" onClick={props.onClose} />
      <div className="op-sheet">
        <header className="op-sheet-h">
          <h2>{title}</h2>
          <button type="button" onClick={props.onClose}>Close</button>
        </header>
        {props.drawer === "open" || props.drawer === "closed" ? (
          <div className="op-filters">
            <label>Side
              <select value={sideOptions.includes(side) ? side : "all"} onChange={(event) => setSide(event.target.value)}>
                <option value="all">All</option>
                {sideOptions.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </label>
            {props.drawer === "closed" ? (
              <label>Result
                <select value={outcome} onChange={(event) => setOutcome(event.target.value as "all" | TradeOutcome)}>
                  <option value="all">All</option>
                  <option value="win">Win</option>
                  <option value="loss">Loss</option>
                  <option value="push">Push</option>
                </select>
              </label>
            ) : null}
            <label>Sort
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="new">Newest</option>
                <option value="pnl">P&L</option>
                <option value="market">Market</option>
              </select>
            </label>
          </div>
        ) : null}
        {props.drawer === "leaders" ? (
          <div className="op-filters">
            <label>Search
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Handle or name" />
            </label>
          </div>
        ) : null}
        <div className="op-sheet-body">
          {props.drawer === "points" ? <HowPoints {...props} /> : null}
          {props.drawer === "leaders" ? (
            <>
              <FullLeaders rows={leaders} />
              <h3>Series posts</h3>
              <ul className="op-series">
                {props.posts.map((post) => (
                  <li key={post.id}>
                    <time>{whenShort(post.createdAt)}</time>
                    <p>{post.text}</p>
                  </li>
                ))}
              </ul>
              <HowPoints {...props} />
            </>
          ) : null}
          {props.drawer === "open" || props.drawer === "closed" ? (
            <FullTrades
              rows={trades}
              empty={props.drawer === "open" ? (props.open.length ? "Nothing matches." : "No open positions yet") : props.closed.length ? "Nothing matches." : "No trades yet"}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function FullTrades({ rows, empty }: { rows: Array<OpenPosition | ClosedTrade>; empty: string }) {
  const [id, setId] = useState<string | null>(null);
  if (!rows.length) return <p className="op-empty">{empty}</p>;
  return (
    <div className="op-lines op-lines-full">
      {rows.map((row) => {
        const pnl = "unrealizedPnl" in row ? row.unrealizedPnl : row.realizedPnl;
        const time = "closedAt" in row ? row.closedAt : row.openedAt;
        const reasoning = row.reasoning.trim();
        const open = reasoning !== "" && id === row.id;
        const body = (
          <>
            <span className="op-line-market">{row.market}</span>
            <span className="op-line-side">{row.side}</span>
            <span className={`op-line-pnl ${pnlClass(pnl)}`}>{money(pnl, true)}</span>
            <span className="op-line-time">{time ? whenShort(time) : ""}</span>
            {open ? <span className="op-line-note">{reasoning}</span> : null}
          </>
        );
        if (!reasoning) return <div key={row.id} className="op-line">{body}</div>;
        return (
          <button key={row.id} type="button" className={open ? "op-line on" : "op-line"} onClick={() => setId(open ? null : row.id)}>
            {body}
          </button>
        );
      })}
    </div>
  );
}

function FullLeaders({ rows }: { rows: AudienceEntry[] }) {
  if (!rows.length) return <p className="op-empty">Leaderboard updating</p>;
  return (
    <div className="op-lines op-lines-full">
      {rows.map((row, index) => (
        <a key={row.handle || index} className="op-line op-leader" href={`https://x.com/${row.handle}`} target="_blank" rel="noopener noreferrer">
          <span className="op-rank">{index + 1}</span>
          {row.avatar ? <img src={row.avatar} alt="" width={28} height={28} /> : <span className="op-avatar" />}
          <span className="op-line-market">@{row.handle}</span>
          <span className="op-line-pnl">{row.score}</span>
        </a>
      ))}
    </div>
  );
}
