import { LeaderboardView } from "@/components/leaderboard-view";
import config from "@/data/config.json";
import leaderboard from "@/data/leaderboard.json";
import { pageMeta } from "@/lib/meta";
import type { Leader, SeriesPostScore } from "@/lib/types";
import { activeTheme } from "@/lib/theme";

const description = config.prizes.enabled
  ? "Points for supporting the Outcome agent series on X. Rank, streak, and the best comment."
  : "Points for supporting the Outcome agent series on X. Rank, streak, and the best comment. Points and shoutouts only.";

export const metadata = pageMeta({
  title: "Leaderboard",
  description,
  path: "/leaderboard",
  image: `/og/${activeTheme()}-board.png`,
  alt: "Outcome x YP leaderboard",
});

export default function LeaderboardPage() {
  return (
    <>
      <header className="page-head">
        <p className="kicker">Audience</p>
        <h1>Leaderboard</h1>
        <p className="lede">Points for showing up on the series. The book stays public either way.</p>
      </header>
      <LeaderboardView
        leaders={leaderboard.leaders as Leader[]}
        posts={leaderboard.posts as SeriesPostScore[]}
        scoring={config.scoring}
        prizes={config.prizes}
        author={config.seriesRule.author}
      />
    </>
  );
}
