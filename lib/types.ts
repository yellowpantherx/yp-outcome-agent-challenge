export type Side = string;
export type TradeOutcome = "win" | "loss" | "push";

export type OpenPosition = {
  id: string;
  marketId: string;
  market: string;
  outcomeUrl: string | null;
  side: Side;
  entryPrice: number;
  size: number;
  currentPrice: number;
  unrealizedPnl: number;
  openedAt: string;
  reasoning: string;
};

export type ClosedTrade = {
  id: string;
  marketId: string;
  market: string;
  outcomeUrl: string | null;
  side: Side;
  entryPrice: number;
  exitPrice: number;
  size: number;
  realizedPnl: number;
  openedAt: string;
  closedAt: string;
  outcome: TradeOutcome;
  reasoning: string;
};

export type EquityPoint = { t: string; equity: number };

export type PrizeTier = { rank: string; reward: string };

export type PrizesConfig = {
  enabled: boolean;
  title: string;
  description: string;
  tiers: PrizeTier[];
  terms: string;
};

export type ScoringConfig = {
  reply: number;
  quote: number;
  repost: number;
  like: number;
  likesAvailable: boolean;
  streakBonusPerPost: number;
  streakBonusCap: number;
  qualityMax: number;
};

export type BestComment = {
  text: string;
  postId: string;
  type: "reply" | "quote";
  quality: number | null;
};

export type AudienceEntry = {
  handle: string;
  name: string;
  avatar: string;
  score: number;
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
};

export type Leader = {
  rank: number;
  userId: string;
  handle: string;
  name: string;
  avatarUrl: string;
  points: number;
  streak: number;
  postsEngaged: number;
  bestComment: BestComment | null;
  breakdown: {
    reply: number;
    quote: number;
    repost: number;
    like: number;
    quality: number;
    streak: number;
  };
};

export type SeriesPostScore = {
  id: string;
  url: string;
  text: string;
  createdAt: string;
  author: string;
  counts: {
    reply: number;
    quote: number;
    repost: number;
    like: number;
    engagedUsers: number;
  };
};

export type ThemeId = "a" | "b" | "c" | "d";

export type AgentState =
  | "idle"
  | "researching"
  | "trading"
  | "waiting"
  | "celebrating"
  | "licking_wounds";

export type AgentStatus = {
  state: AgentState;
  message: string;
  updatedAt: string;
};

export type ThemeDef = {
  id: ThemeId;
  name: string;
  vibe: string;
  fonts: { ui: string; display: string; numeric: string };
  palette: Record<string, string>;
};
