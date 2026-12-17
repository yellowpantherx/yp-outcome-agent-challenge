"use client";

import { useEffect, useState } from "react";
import { OnePager } from "@/components/one-pager";
import type { FeaturedItem } from "@/components/featured-board";
import { summarize } from "@/lib/metrics";
import { explorerUrl, loadLiveBook, type LiveSnapshot } from "@/lib/outcome-live";
import type { AgentStatus, ClosedTrade, EquityPoint, Leader, OpenPosition, PrizesConfig, ScoringConfig, SeriesPostScore } from "@/lib/types";

type Props = {
  walletAddress: string;
  refreshSeconds: number;
  startBalance: number;
  startTime: number;
  sentence: string;
  leaders: Leader[];
  posts: SeriesPostScore[];
  status: AgentStatus;
  scoring: ScoringConfig;
  prizes: PrizesConfig;
  author: string;
  featured: { weekLabel: string; items: FeaturedItem[] };
  outcomeRef: string;
  rulesTitle: string;
  rules: string[];
};

function placeholder(startBalance: number, startTime: number): LiveSnapshot {
  const point: EquityPoint = { t: new Date(startTime).toISOString(), equity: startBalance };
  return { equity: startBalance, series: [point], open: [], closed: [], flowNote: "", markets: [], updatedAt: 0 };
}

export function LiveBook(props: Props) {
  const [book, setBook] = useState<LiveSnapshot>(() => placeholder(props.startBalance, props.startTime));
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    let stop = false;
    const pull = async () => {
      if (document.hidden) return;
      try {
        const next = await loadLiveBook({
          walletAddress: props.walletAddress,
          startBalance: props.startBalance,
          startTime: props.startTime,
        });
        if (stop) return;
        setBook(next);
        setUpdatedAt(next.updatedAt);
      } catch {
        /* keep the last good book */
      }
    };
    pull();
    const timer = window.setInterval(pull, Math.max(5, props.refreshSeconds) * 1000);
    const onVisible = () => {
      if (!document.hidden) pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [props.walletAddress, props.refreshSeconds, props.startBalance, props.startTime]);

  const summary = summarize(book.series, book.closed as ClosedTrade[], props.startBalance);
  summary.current = book.equity;
  summary.pnl = book.equity - props.startBalance;
  summary.pnlPct = props.startBalance ? summary.pnl / props.startBalance : 0;

  return (
    <OnePager
      sentence={props.sentence}
      summary={summary}
      open={book.open as OpenPosition[]}
      closed={book.closed}
      leaders={props.leaders}
      posts={props.posts}
      status={{ ...props.status, message: book.markets.length ? "Top 3 by volume" : "" }}
      scoring={props.scoring}
      prizes={props.prizes}
      author={props.author}
      featured={{
        weekLabel: "Top 3 markets by volume",
        items: book.markets.map((market) => ({ title: market.title, stat: market.stat, url: "" })),
      }}
      outcomeRef={props.outcomeRef}
      rulesTitle={props.rulesTitle}
      rules={props.rules}
      liveUpdatedAt={updatedAt}
      walletUrl={explorerUrl(props.walletAddress)}
      flowNote={book.flowNote}
    />
  );
}
