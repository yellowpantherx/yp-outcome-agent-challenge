import { LiveBook } from "@/components/live-book";
import { OnePager } from "@/components/one-pager";
import agentStatus from "@/data/agent_status.json";
import config from "@/data/config.json";
import featured from "@/data/featured.json";
import equity from "@/data/equity.json";
import leaderboard from "@/data/leaderboard.json";
import rulesFile from "@/data/rules.json";
import seriesPosts from "@/data/series_posts.json";
import trades from "@/data/trades.json";
import { pageMeta } from "@/lib/meta";
import { summarize } from "@/lib/metrics";
import type { FeaturedItem } from "@/components/featured-board";
import type { AgentStatus, AudienceEntry, ClosedTrade, OpenPosition, SeriesPostScore } from "@/lib/types";
import { activeTheme } from "@/lib/theme";

const description = config.site.description;

export const metadata = pageMeta({
  title: config.site.hero,
  description,
  path: "/",
  image: `/og/${activeTheme()}-book.png`,
  alt: "Public book for a $1,000 AI agent challenge",
});

const shared = {
  sentence: config.site.hero,
  leaders: [...(leaderboard.entries as AudienceEntry[])].sort((a, b) => b.score - a.score),
  posts: seriesPosts.posts.map((post) => ({
    ...post,
    counts: { reply: 0, quote: 0, repost: 0, like: 0, engagedUsers: 0 },
  })) as SeriesPostScore[],
  status: agentStatus as AgentStatus,
  scoring: config.scoring,
  prizes: config.prizes,
  author: config.seriesRule.author,
  featured: { weekLabel: featured.weekLabel, items: featured.items as FeaturedItem[] },
  outcomeRef: config.outcomeRef,
  rulesTitle: rulesFile.title,
  rules: rulesFile.rules,
};

export default function Page() {
  if (!config.demo) {
    return (
      <LiveBook
        {...shared}
        walletAddress={config.walletAddress}
        refreshSeconds={config.refreshSeconds}
        startBalance={config.startBalance}
        startTime={config.startTime}
      />
    );
  }
  const open = trades.open as OpenPosition[];
  const closed = trades.closed as ClosedTrade[];
  const summary = summarize(equity.points, closed, equity.startingBalance || config.site.startingBankroll);
  return <OnePager {...shared} summary={summary} open={open} closed={closed} />;
}
