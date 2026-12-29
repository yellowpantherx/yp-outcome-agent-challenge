import type { ClosedTrade, EquityPoint, OpenPosition, TradeOutcome } from "./types";
import { shortMarketTitle, shortSideLabel, shortTeam } from "./short-title";

const INFO = "https://api.hyperliquid.xyz/info";
const META_TTL_MS = 5 * 60 * 1000;
const EPS = 1e-6;

export type LiveConfig = {
  walletAddress: string;
  startBalance: number;
  startTime: number;
};

export type LiveMarket = {
  title: string;
  stat: string;
};

export type LiveSnapshot = {
  equity: number;
  series: EquityPoint[];
  open: OpenPosition[];
  closed: ClosedTrade[];
  flowNote: string;
  markets: LiveMarket[];
  updatedAt: number;
};

type OutcomeRow = {
  outcome: number;
  name?: string;
  description?: string;
  sideSpecs?: { name?: string }[];
};

type TemplateRow = { id?: string; name?: string };

type QuestionRow = {
  question?: number;
  name?: string;
  description?: string;
  fallbackOutcome?: number;
  namedOutcomes?: number[];
  settledNamedOutcomes?: number[];
};

type SettledOutcome = {
  spec?: OutcomeRow;
  question?: { name?: string; description?: string };
};

type MarketIndex = {
  outcomes: Map<number, OutcomeRow>;
  templates: Map<string, string>;
  questions: Map<number, string>;
  labels: Map<number, string>;
};

type BalanceRow = { coin?: string; total?: string; entryNtl?: string };

type FillRow = {
  coin?: string;
  px?: string;
  sz?: string;
  side?: string;
  time?: number;
  startPosition?: string;
  dir?: string;
  closedPnl?: string;
  fee?: string;
};

type LedgerRow = { time?: number; delta?: Record<string, unknown> };

type PortfolioRow = [string, { accountValueHistory?: [number, string][] }];

type MetaCache = {
  at: number;
  outcomes: Map<number, OutcomeRow>;
  templates: Map<string, string>;
  questions: QuestionRow[];
};

let metaCache: MetaCache | null = null;
const settledCache = new Map<number, SettledOutcome | null>();

function num(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function nearZero(value: number): boolean {
  return Math.abs(value) < EPS;
}

export function parseOutcomeCoin(coin: string): { outcomeId: number; side: number } | null {
  const raw = coin.startsWith("#") || coin.startsWith("+") ? coin.slice(1) : coin;
  if (!/^\d{2,}$/.test(raw)) return null;
  const side = Number(raw.slice(-1));
  const outcomeId = Number(raw.slice(0, -1));
  if (!Number.isInteger(outcomeId) || !Number.isInteger(side)) return null;
  return { outcomeId, side };
}

function parseFields(description: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const part of description.split("|")) {
    const index = part.indexOf(":");
    if (index <= 0) continue;
    fields[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return fields;
}

function fillTemplate(template: string, fields: Record<string, string>): string {
  return template
    .replace(/\{(\w+)\}/g, (_, key: string) => fields[key] ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function marketTitle(row: OutcomeRow | undefined, templates: Map<string, string>, outcomeId: number): string {
  if (!row) return `Market ${outcomeId}`;
  const fields = parseFields(row.description || "");
  const name = row.name || "";
  if (name.startsWith("template:")) {
    const template = templates.get(name.slice("template:".length));
    if (template) {
      const title = fillTemplate(template, fields);
      if (title) return title;
    }
  }
  if (fields.participant) return fields.participant;
  if (fields.class === "priceBinary" && fields.underlying && fields.targetPrice) {
    const expiry = fields.expiry ? ` by ${fields.expiry}` : "";
    return `${fields.underlying} above ${fields.targetPrice}${expiry}`;
  }
  if (name && !name.startsWith("template:") && name !== "Recurring" && name !== "Recurring Fallback") return name;
  return `Market ${outcomeId}`;
}

function questionTitle(question: { name?: string; description?: string } | undefined, templates: Map<string, string>): string {
  if (!question) return "";
  const fields = parseFields(question.description || "");
  const name = question.name || "";
  if (name.startsWith("template:")) {
    const template = templates.get(name.slice("template:".length));
    if (template) {
      const title = fillTemplate(template, fields);
      if (title) return title;
    }
  }
  if (fields.participantA && fields.participantB) return `${fields.participantA} v ${fields.participantB}`;
  if (name && !name.startsWith("template:")) return name;
  return "";
}

function outcomeLabel(row: OutcomeRow | undefined, templates: Map<string, string>, outcomeId: number): string {
  const title = marketTitle(row, templates, outcomeId);
  return title.startsWith("Market ") ? "" : title;
}

function resolvedTitle(index: MarketIndex, outcomeId: number): string {
  const question = index.questions.get(outcomeId);
  if (question) return question;
  const title = marketTitle(index.outcomes.get(outcomeId), index.templates, outcomeId);
  if (title === `Market ${outcomeId}`) console.warn(`Market metadata missing for outcome ${outcomeId}`);
  return title;
}

function resolvedSide(index: MarketIndex, outcomeId: number, side: number): string {
  const yn = sideLabel(index.outcomes.get(outcomeId), side);
  const label = index.labels.get(outcomeId);
  if (label && label !== yn) return `${label} ${yn}`;
  return yn;
}

function sideLabel(row: OutcomeRow | undefined, side: number): string {
  const spec = row?.sideSpecs?.[side]?.name || "";
  const fields = parseFields(row?.description || "");
  if (spec.startsWith("template:")) return fillTemplate(spec.slice("template:".length), fields) || String(side);
  return spec || String(side);
}

function resultOf(realized: number): TradeOutcome {
  if (realized > 0.0000005) return "win";
  if (realized < -0.0000005) return "loss";
  return "push";
}

function endPosition(fill: FillRow): number {
  const start = num(fill.startPosition);
  const size = num(fill.sz);
  const dir = fill.dir || "";
  if (dir === "Settlement") return 0;
  if (dir.startsWith("Merge")) return start - size;
  if (dir === "Buy" || fill.side === "B") return start + size;
  return start - size;
}

function isBuy(fill: FillRow): boolean {
  const dir = fill.dir || "";
  if (dir === "Buy") return true;
  if (dir === "Sell" || dir === "Settlement" || dir.startsWith("Merge")) return false;
  return fill.side === "B";
}

export function closedTradesFromFills(
  fills: FillRow[],
  index: MarketIndex,
): ClosedTrade[] {
  const byCoin = new Map<string, FillRow[]>();
  for (const fill of fills) {
    const coin = fill.coin || "";
    if (!coin.startsWith("#")) continue;
    const rows = byCoin.get(coin) || [];
    rows.push(fill);
    byCoin.set(coin, rows);
  }
  const closed: ClosedTrade[] = [];
  for (const [coin, rows] of byCoin) {
    rows.sort((a, b) => num(a.time) - num(b.time));
    const parsed = parseOutcomeCoin(coin);
    const outcomeId = parsed?.outcomeId || 0;
    const market = shortMarketTitle(resolvedTitle(index, outcomeId));
    const side = shortSideLabel(resolvedSide(index, outcomeId, parsed?.side || 0));
    let entryNotional = 0;
    let entrySize = 0;
    let exitNotional = 0;
    let exitSize = 0;
    let pnl = 0;
    let fees = 0;
    let openedAt = 0;
    let active = false;
    const reset = () => {
      entryNotional = 0;
      entrySize = 0;
      exitNotional = 0;
      exitSize = 0;
      pnl = 0;
      fees = 0;
      openedAt = 0;
      active = false;
    };
    for (const fill of rows) {
      const start = num(fill.startPosition);
      const size = num(fill.sz);
      const price = num(fill.px);
      if (!active && nearZero(start)) {
        active = true;
        openedAt = num(fill.time);
      } else if (!active) {
        active = true;
        openedAt = num(fill.time);
      }
      const dir = fill.dir || "";
      if (dir.startsWith("Merge")) {
        exitNotional += 0.5 * size;
        exitSize += size;
      } else if (isBuy(fill)) {
        entryNotional += price * size;
        entrySize += size;
      } else {
        exitNotional += price * size;
        exitSize += size;
      }
      pnl += num(fill.closedPnl);
      fees += num(fill.fee);
      if (active && nearZero(endPosition(fill))) {
        const realized = pnl - fees;
        const closedAt = num(fill.time);
        closed.push({
          id: `${coin}-${closedAt}`,
          marketId: String(parsed?.outcomeId || coin),
          market,
          outcomeUrl: null,
          side,
          entryPrice: entrySize ? entryNotional / entrySize : 0,
          exitPrice: exitSize ? exitNotional / exitSize : 0,
          size: exitSize || entrySize,
          realizedPnl: realized,
          openedAt: openedAt ? iso(openedAt) : iso(closedAt),
          closedAt: iso(closedAt),
          outcome: resultOf(realized),
          reasoning: "",
        });
        reset();
      }
    }
  }
  closed.sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  return closed;
}

function openTime(fills: FillRow[], coinKey: string): string {
  const rows = fills
    .filter((fill) => (fill.coin || "").replace(/^[#]/, "") === coinKey)
    .sort((a, b) => num(a.time) - num(b.time));
  let opened = 0;
  for (const fill of rows) {
    if (nearZero(num(fill.startPosition))) opened = num(fill.time);
  }
  return opened ? iso(opened) : "";
}

export function openPositionsFromBalances(
  balances: BalanceRow[],
  mids: Record<string, string>,
  fills: FillRow[],
  index: MarketIndex,
): OpenPosition[] {
  const open: OpenPosition[] = [];
  for (const balance of balances) {
    const coin = balance.coin || "";
    if (!coin.startsWith("+")) continue;
    const total = num(balance.total);
    if (nearZero(total)) continue;
    const parsed = parseOutcomeCoin(coin);
    if (!parsed) continue;
    const midKey = `#${coin.slice(1)}`;
    const entry = total ? num(balance.entryNtl) / total : 0;
    const current = mids[midKey] !== undefined ? num(mids[midKey]) : entry;
    open.push({
      id: coin,
      marketId: String(parsed.outcomeId),
      market: shortMarketTitle(resolvedTitle(index, parsed.outcomeId)),
      outcomeUrl: null,
      side: shortSideLabel(resolvedSide(index, parsed.outcomeId, parsed.side)),
      entryPrice: entry,
      size: total,
      currentPrice: current,
      unrealizedPnl: (current - entry) * total,
      openedAt: openTime(fills, coin.slice(1)),
      reasoning: "",
    });
  }
  open.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  return open;
}

export function accountEquity(balances: BalanceRow[], accountValue: number, mids: Record<string, string>): number {
  let spotUsdc = 0;
  let tokens = 0;
  for (const balance of balances) {
    const coin = balance.coin || "";
    const total = num(balance.total);
    if (coin === "USDC") spotUsdc += total;
    else if (coin.startsWith("+")) tokens += total * num(mids[`#${coin.slice(1)}`]);
  }
  return spotUsdc + accountValue + tokens;
}

export function equitySeries(
  history: [number, string][],
  startTime: number,
  _startBalance: number,
  liveEquity: number,
  now: number,
): EquityPoint[] {
  const points: EquityPoint[] = [];
  for (const [time, value] of history) {
    if (time < startTime) continue;
    const equity = num(value);
    if (equity <= 0 && points.length === 0) continue;
    points.push({ t: iso(time), equity });
  }
  if (!points.length) points.push({ t: iso(startTime), equity: liveEquity });
  const last = points[points.length - 1];
  if (!last || last.t !== iso(now)) points.push({ t: iso(now), equity: liveEquity });
  else last.equity = liveEquity;
  return points;
}

export function laterFlowNote(rows: LedgerRow[], wallet: string, startTime: number): string {
  const me = wallet.toLowerCase();
  let deposit = false;
  let withdraw = false;
  for (const row of rows) {
    if (num(row.time) <= startTime) continue;
    const delta = row.delta || {};
    const type = String(delta.type || "");
    const destination = String(delta.destination || "").toLowerCase();
    const source = String(delta.user || "").toLowerCase();
    if (type === "accountClassTransfer" || type === "spotTransfer" || type === "cStakingTransfer") continue;
    if (type === "withdraw") withdraw = true;
    else if (type === "deposit") deposit = true;
    else if (type === "send") {
      if (destination === me) deposit = true;
      if (source === me) withdraw = true;
    }
  }
  if (deposit && withdraw) return "Deposit and withdrawal after start";
  if (deposit) return "Deposit after start";
  if (withdraw) return "Withdrawal after start";
  return "";
}

export function explorerUrl(wallet: string): string {
  return `https://app.hyperliquid.xyz/explorer/address/${wallet}`;
}

async function info<T>(body: unknown): Promise<T> {
  const response = await fetch(INFO, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`info ${response.status}`);
  return (await response.json()) as T;
}

async function loadMeta(now: number): Promise<MetaCache> {
  if (metaCache && now - metaCache.at < META_TTL_MS) return metaCache;
  const [meta, templates] = await Promise.all([
    info<{ outcomes?: OutcomeRow[]; questions?: QuestionRow[] }>({ type: "outcomeMeta" }),
    info<TemplateRow[]>({ type: "outcomeTemplates" }),
  ]);
  const outcomes = new Map<number, OutcomeRow>();
  for (const row of meta.outcomes || []) outcomes.set(row.outcome, row);
  const names = new Map<string, string>();
  for (const row of templates) if (row.id && row.name) names.set(row.id, row.name);
  metaCache = { at: now, outcomes, templates: names, questions: meta.questions || [] };
  return metaCache;
}

function readSettledCache(outcomeId: number): SettledOutcome | null | undefined {
  if (settledCache.has(outcomeId)) return settledCache.get(outcomeId);
  if (typeof localStorage === "undefined") return undefined;
  const saved = localStorage.getItem(`yp-settled-outcome-${outcomeId}`);
  if (!saved) return undefined;
  try {
    const parsed = JSON.parse(saved) as SettledOutcome;
    settledCache.set(outcomeId, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

async function loadSettled(outcomeId: number): Promise<SettledOutcome | null> {
  const cached = readSettledCache(outcomeId);
  if (cached !== undefined) return cached;
  try {
    const settled = await info<SettledOutcome | null>({ type: "settledOutcome", outcome: outcomeId });
    const value = settled?.spec ? settled : null;
    settledCache.set(outcomeId, value);
    if (value && typeof localStorage !== "undefined") {
      localStorage.setItem(`yp-settled-outcome-${outcomeId}`, JSON.stringify(value));
    }
    return value;
  } catch {
    return null;
  }
}

function indexQuestions(index: MarketIndex, questions: QuestionRow[]) {
  for (const question of questions) {
    const title = questionTitle(question, index.templates);
    if (!title) continue;
    const ids = [...(question.namedOutcomes || []), ...(question.settledNamedOutcomes || [])];
    if (typeof question.fallbackOutcome === "number") ids.push(question.fallbackOutcome);
    for (const id of ids) {
      index.questions.set(id, title);
      const label = outcomeLabel(index.outcomes.get(id), index.templates, id);
      if (label) index.labels.set(id, label);
    }
  }
}

async function buildMarketIndex(meta: MetaCache, outcomeIds: number[]): Promise<MarketIndex> {
  const index: MarketIndex = {
    outcomes: new Map(meta.outcomes),
    templates: meta.templates,
    questions: new Map(),
    labels: new Map(),
  };
  indexQuestions(index, meta.questions);
  const missing = [...new Set(outcomeIds)].filter((id) => !index.outcomes.has(id));
  await Promise.all(missing.map(async (id) => {
    const settled = await loadSettled(id);
    if (!settled?.spec) {
      console.warn(`Market metadata missing for outcome ${id}`);
      return;
    }
    index.outcomes.set(id, settled.spec);
    const title = questionTitle(settled.question, index.templates);
    if (title) index.questions.set(id, title);
    const label = outcomeLabel(settled.spec, index.templates, id);
    if (label && title) index.labels.set(id, label);
  }));
  return index;
}

function outcomeIdsFromBook(fills: FillRow[], balances: BalanceRow[]): number[] {
  const ids: number[] = [];
  for (const fill of fills) {
    const parsed = parseOutcomeCoin(fill.coin || "");
    if (parsed) ids.push(parsed.outcomeId);
  }
  for (const balance of balances) {
    const coin = balance.coin || "";
    if (!coin.startsWith("+")) continue;
    const parsed = parseOutcomeCoin(coin);
    if (parsed) ids.push(parsed.outcomeId);
  }
  return ids;
}

function matchupFor(questions: QuestionRow[] | undefined, outcomeId: number): { a: string; b: string } | null {
  const question = (questions || []).find((q) => (q.namedOutcomes || []).includes(outcomeId) || q.fallbackOutcome === outcomeId);
  if (!question) return null;
  const qf = parseFields(question.description || "");
  if (!qf.participantA || !qf.participantB) return null;
  return { a: shortTeam(qf.participantA), b: shortTeam(qf.participantB) };
}

function shortMarketName(
  row: OutcomeRow | undefined,
  templates: Map<string, string>,
  outcomeId: number,
  questions?: QuestionRow[],
): string {
  const fields = parseFields(row?.description || "");
  if (fields.shortNameA && fields.shortNameB) return `${fields.shortNameA} v ${fields.shortNameB}`;
  const matchup = matchupFor(questions, outcomeId);
  const name = row?.name || "";
  if (matchup && /Draw/i.test(name)) return `${matchup.a} v ${matchup.b} draw`;
  if (matchup && fields.participant) {
    const team = shortTeam(fields.participant);
    const opponent = team === matchup.a ? matchup.b : team === matchup.b ? matchup.a : "";
    if (opponent) return `${team} to beat ${opponent}`;
  }
  if (fields.participant) return fields.participant;
  if (fields.perp && fields.target) return `${fields.perp} ${fields.target}`;
  const title = marketTitle(row, templates, outcomeId);
  return title.length > 28 ? `${title.slice(0, 28).trim()}...` : title;
}

function compactUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}K`;
  return `$${Math.round(value)}`;
}

type SpotCtx = { coin?: string; dayNtlVlm?: string; midPx?: string };

export function topMarketsByVolume(
  contexts: SpotCtx[],
  outcomes: Map<number, OutcomeRow>,
  templates: Map<string, string>,
): LiveMarket[] {
  const grouped = new Map<number, { volume: number; sides: { side: number; mid: number }[] }>();
  for (const ctx of contexts) {
    const coin = ctx.coin || "";
    if (!coin.startsWith("#")) continue;
    const parsed = parseOutcomeCoin(coin);
    if (!parsed) continue;
    const bucket = grouped.get(parsed.outcomeId) || { volume: 0, sides: [] };
    bucket.volume += num(ctx.dayNtlVlm);
    bucket.sides.push({ side: parsed.side, mid: num(ctx.midPx) });
    grouped.set(parsed.outcomeId, bucket);
  }
  return [...grouped.entries()]
    .sort((a, b) => b[1].volume - a[1].volume)
    .slice(0, 3)
    .map(([outcomeId, bucket]) => {
      const row = outcomes.get(outcomeId);
      const yes = bucket.sides.find((side) => sideLabel(row, side.side).toLowerCase() === "yes");
      const stat = yes ? `Yes ${yes.mid.toFixed(2)}` : compactUsd(bucket.volume);
      return { title: shortMarketName(row, templates, outcomeId), stat };
    });
}

export async function loadLiveBook(config: LiveConfig, now = Date.now()): Promise<LiveSnapshot> {
  const user = config.walletAddress;
  const [spot, perps, mids, fills, portfolio, ledger, meta] = await Promise.all([
    info<{ balances?: BalanceRow[] }>({ type: "spotClearinghouseState", user }),
    info<{ marginSummary?: { accountValue?: string } }>({ type: "clearinghouseState", user }),
    info<Record<string, string>>({ type: "allMids" }),
    info<FillRow[]>({ type: "userFillsByTime", user, startTime: config.startTime, aggregateByTime: true }),
    info<PortfolioRow[]>({ type: "portfolio", user }),
    info<LedgerRow[]>({ type: "userNonFundingLedgerUpdates", user }),
    loadMeta(now),
  ]);
  const balances = spot.balances || [];
  const accountValue = num(perps.marginSummary?.accountValue);
  const equity = accountEquity(balances, accountValue, mids);
  const history = portfolio.find((row) => row[0] === "allTime")?.[1]?.accountValueHistory || [];
  const index = await buildMarketIndex(meta, outcomeIdsFromBook(fills, balances));
  return {
    equity,
    series: equitySeries(history, config.startTime, config.startBalance, equity, now),
    open: openPositionsFromBalances(balances, mids, fills, index),
    closed: closedTradesFromFills(fills, index),
    flowNote: laterFlowNote(ledger, user, config.startTime),
    markets: [],
    updatedAt: now,
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function completedWeek(now = Date.now()) {
  const date = new Date(now);
  const day = date.getUTCDay();
  const sinceMonday = (day + 6) % 7;
  let end = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - sinceMonday, 8, 0, 0, 0);
  if (now < end) end -= WEEK_MS;
  return { start: end - WEEK_MS, end };
}

/** The week in progress: most recent Monday 08:00 UTC (4 PM MYT) up to now. */
export function currentWeek(now = Date.now()) {
  const date = new Date(now);
  const sinceMonday = (date.getUTCDay() + 6) % 7;
  let start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - sinceMonday, 8, 0, 0, 0);
  if (now < start) start -= WEEK_MS;
  return { start, end: now };
}

export function weekToNowLabel(start: number) {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Singapore", month: "short", day: "numeric" });
  return `${fmt.format(start)} to now`;
}

export function weekDateLabel(start: number, end: number) {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Singapore", month: "short", day: "numeric" });
  return `${fmt.format(start)} to ${fmt.format(end)}`;
}

type Candle = { t?: number; T?: number; v?: string; c?: string };

function overlapNotional(candle: Candle, start: number, end: number, span = 86_400_000) {
  const open = num(candle.t);
  const close = num(candle.T) || open + span - 1;
  const lo = Math.max(open, start);
  const hi = Math.min(close, end);
  if (hi <= lo || close <= open) return 0;
  return ((hi - lo) / (close - open)) * num(candle.v) * num(candle.c);
}

async function mapPool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      try {
        await task(current);
      } catch {
        /* skip a coin that has no candles */
      }
    }
  });
  await Promise.all(workers);
}

export type WeeklyBoard = {
  weekLabel: string;
  dates: string;
  items: { title: string; stat: string; url: string }[];
};

const WEEK_BOARD_TTL_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const WEEK_BOARD_LAST_GOOD_KEY = "yp-week-vol-live-last-good";

type SavedWeeklyBoard = WeeklyBoard & { savedAt?: number; start?: number };

function readSavedBoard(key: string): SavedWeeklyBoard | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedWeeklyBoard;
    return parsed && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

function writeSavedBoard(key: string, board: SavedWeeklyBoard) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(board));
  } catch {
    /* storage full or blocked */
  }
}

function publicBoard(board: SavedWeeklyBoard): WeeklyBoard {
  return { weekLabel: board.weekLabel, dates: board.dates, items: board.items };
}

/**
 * Top 3 Outcome markets by volume this week so far (Monday 08:00 UTC to now).
 * Uses 1h candles so the Monday 08:00 UTC boundary is exact; only the current,
 * still-open hour is pro-rated by overlap. Cached in localStorage for 10 minutes.
 * If a refresh fails or comes back empty, the last good board is returned.
 */
export async function loadWeeklyMarkets(now = Date.now()): Promise<WeeklyBoard> {
  const week = currentWeek(now);
  const key = `yp-week-vol-live-${week.start}`;
  const dates = weekToNowLabel(week.start);
  const empty: WeeklyBoard = { weekLabel: "Top 3 markets this week", dates, items: [] };
  const saved = readSavedBoard(key);
  const fallback = (): WeeklyBoard => {
    if (saved?.items.length) return { ...publicBoard(saved), dates };
    const lastGood = readSavedBoard(WEEK_BOARD_LAST_GOOD_KEY);
    if (lastGood?.items.length) return publicBoard(lastGood);
    return empty;
  };
  if (saved?.items.length && saved.savedAt && now - saved.savedAt < WEEK_BOARD_TTL_MS && now >= saved.savedAt) {
    return { ...publicBoard(saved), dates };
  }
  try {
    const meta = await loadMeta(now);
    const spot = await info<[unknown, { coin?: string }[]]>({ type: "spotMetaAndAssetCtxs" });
    const coins = [...new Set((spot[1] || []).map((row) => row.coin || "").filter((coin) => coin.startsWith("#")))];
    const totals = new Map<number, number>();
    let fetched = 0;
    const tally = (coin: string, candles: Candle[]) => {
      const parsed = parseOutcomeCoin(coin);
      if (!parsed || !Array.isArray(candles)) return;
      fetched += 1;
      let notional = 0;
      for (const candle of candles) notional += overlapNotional(candle, week.start, week.end, HOUR_MS);
      if (notional <= 0) return;
      totals.set(parsed.outcomeId, (totals.get(parsed.outcomeId) || 0) + notional);
    };
    const fetchCandles = (coin: string) =>
      info<Candle[]>({
        type: "candleSnapshot",
        req: { coin, interval: "1h", startTime: week.start, endTime: week.end },
      });
    const failed: string[] = [];
    await mapPool(coins, 8, async (coin) => {
      try {
        tally(coin, await fetchCandles(coin));
      } catch {
        failed.push(coin);
      }
    });
    // One retry pass for coins that errored (the API intermittently returns 500), then skip.
    if (failed.length) {
      await mapPool(failed, 4, async (coin) => {
        tally(coin, await fetchCandles(coin));
      });
    }
    const items = [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([outcomeId, volume]) => ({
        title: shortMarketName(meta.outcomes.get(outcomeId), meta.templates, outcomeId, meta.questions),
        stat: compactUsd(volume),
        url: "",
      }));
    // Nothing came back (every coin failed, or no volume yet): keep the last good board.
    if (!items.length || fetched === 0) return fallback();
    const board: SavedWeeklyBoard = { ...empty, items, savedAt: now, start: week.start };
    writeSavedBoard(key, board);
    writeSavedBoard(WEEK_BOARD_LAST_GOOD_KEY, board);
    return publicBoard(board);
  } catch {
    return fallback();
  }
}
