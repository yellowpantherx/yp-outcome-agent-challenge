"use client";

import { useMemo, useState } from "react";
import { dayLabel } from "@/lib/format";
import type { Leader, PrizesConfig, ScoringConfig, SeriesPostScore } from "@/lib/types";
import { Prizes } from "./prizes";

export function LeaderboardView({
  leaders,
  posts,
  scoring,
  prizes,
  author,
}: {
  leaders: Leader[];
  posts: SeriesPostScore[];
  scoring: ScoringConfig;
  prizes: PrizesConfig;
  author: string;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^@/, "");
    if (!needle) return leaders;
    return leaders.filter((row) => {
      const comment = row.bestComment?.text.toLowerCase() || "";
      return row.handle.includes(needle) || row.name.toLowerCase().includes(needle) || comment.includes(needle);
    });
  }, [leaders, query]);

  return (
    <div className="lb-grid">
      <div>
        <label className="search">
          <span>Search</span>
          <input
            type="search"
            value={query}
            placeholder="Search handles or comments"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Prizes prizes={prizes} />
        {visible.length === 0 ? <p className="empty">No accounts match that search.</p> : null}
        <div className="cards lb-cards">
          {visible.map((row) => (
            <LeaderCard key={row.userId} row={row} />
          ))}
        </div>
        <div className="table-wrap card">
          <table className="lb-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Account</th>
                <th className="numc">Points</th>
                <th className="numc">Streak</th>
                <th className="numc">Posts</th>
                <th>Best comment</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.userId}>
                  <td className="numc">{row.rank}</td>
                  <td>
                    <Account row={row} />
                  </td>
                  <td className="numc pts" title={breakdownTitle(row)}>{formatPoints(row.points)}</td>
                  <td className="numc">{row.streak}</td>
                  <td className="numc">{row.postsEngaged}</td>
                  <td><Comment row={row} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="lb-side">
        <section className="card rules-card" aria-labelledby="points-title">
          <h2 id="points-title">How points work</h2>
          <p className="rule-line">Engage on any @{author} post about the Outcome agent</p>
          <ul className="rules">
            <li><span>Reply</span><b>{scoring.reply} pts</b></li>
            <li><span>Quote post</span><b>{scoring.quote} pts</b></li>
            <li><span>Repost</span><b>{scoring.repost} pts</b></li>
            <li>
              <span>Like</span>
              <b>{scoring.likesAvailable ? `${scoring.like} pt, only when like data is included` : "Not scored. Like data is not included."}</b>
            </li>
            <li>
              <span>Streak</span>
              <b>+{scoring.streakBonusPerPost} per post in the current streak, capped at +{scoring.streakBonusCap} per post</b>
            </li>
            <li>
              <span>Quality</span>
              <b>0 to {scoring.qualityMax} extra points on a reply or quote. A 0 for spam, gm only, emoji only, or a bot-like reply also drops the base points.</b>
            </li>
          </ul>
          <p className="fine">
            The current streak is the run of latest series posts you engaged. Miss the newest post and it goes back to 0. Points already earned stay on the total.
          </p>
          {!prizes.enabled ? <p className="only">Points and shoutouts only.</p> : null}
        </section>
        <section className="card series-card" aria-labelledby="series-title">
          <h2 id="series-title">Series posts</h2>
          <ol className="series">
            {posts.map((post) => (
              <li key={post.id} className="series-item">
                <time dateTime={post.createdAt}>{dayLabel(post.createdAt)}</time>
                <p>{post.text}</p>
                <p className="counts">
                  <span>{post.counts.reply} replies</span>
                  <span>{post.counts.quote} quotes</span>
                  <span>{post.counts.repost} reposts</span>
                  <span>{scoring.likesAvailable ? `${post.counts.like} likes` : "Likes not included"}</span>
                </p>
                {post.url ? (
                  <a href={post.url} target="_blank" rel="noreferrer">View on X</a>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}

function LeaderCard({ row }: { row: Leader }) {
  return (
    <article className="card lb-card">
      <div className="rank">{row.rank}</div>
      <div>
        <Account row={row} />
        <Comment row={row} />
        <p className="lb-meta">
          <span>Streak {row.streak}</span>
          <span>{row.postsEngaged} posts</span>
        </p>
      </div>
      <div className="pts" title={breakdownTitle(row)}>{formatPoints(row.points)}</div>
    </article>
  );
}

function Account({ row }: { row: Leader }) {
  return (
    <a className="who" href={`https://x.com/${row.handle}`} target="_blank" rel="noreferrer">
      {row.avatarUrl ? <img src={row.avatarUrl} alt="" width={40} height={40} /> : <span className="avatar-fallback" />}
      <span>
        <b>@{row.handle}</b>
        <small>{row.name}</small>
      </span>
    </a>
  );
}

function Comment({ row }: { row: Leader }) {
  if (!row.bestComment) return <p className="comment muted">No comment</p>;
  const quality = row.bestComment.quality === null ? "" : `Quality ${row.bestComment.quality}. `;
  return <p className="comment">{quality}“{row.bestComment.text}”</p>;
}

function formatPoints(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function breakdownTitle(row: Leader) {
  const part = row.breakdown;
  return `Reply ${part.reply}, quote ${part.quote}, repost ${part.repost}, like ${part.like}, quality ${part.quality}, streak ${part.streak}`;
}
