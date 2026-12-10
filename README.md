# Outcome x YP

A public page for yellowpanther's audience challenge. An AI trading agent runs a real $1,000 on Outcome prediction markets, and the X audience earns points for supporting the series.

The site is static. Visitors see the agent's execution and a leaderboard. They never see a chat with the agent. Numbers on the page come only from the JSON files in `data/`.

The site is one screen. The book, the agent room, and the leaderboard share `/`. The default view does not scroll. Longer lists, filters, and how points work open in a Show all drawer. Trade rows are one line (market, side, P&L, time in MYT). Tap a row for the reasoning.

`layout` in `data/config.json` is `e3` (Stage). Command and Split stay in the code. The header does not switch layouts. The header logo is the unmodified file from `https://outcome.xyz/lockup-dark-gray.svg`, shown at 28px tall, then the word yellowpantherx.

| Key | Name | Composition |
| --- | --- | --- |
| `e1` | Command | Bento. The agent room is the center tile, with balance, a sparkline, and short Open, History, and Leaderboard tiles. |
| `e2` | Split | Two columns. Balance, stats, and the equity line on the left. Agent room and a tabbed panel on the right. |
| `e3` | Stage | The agent room is a wide banner with balance and P&L in the corner, then three short columns. |

On a phone, every option uses the same idea: the agent room and the balance on top, then tabs for Open, History, and Leaderboard with three rows. The palette is Outcome black, with green and red only for wins and losses.

Screenshots of each look, on a phone and on a desktop, are in `docs/previews/`.

## Run it

```bash
npm install
npm test
npm run dev
```

`npm run build` scores the leaderboard, then writes a static site to `out/`. `npm run score` only rewrites `data/leaderboard.json`. `npm run og` redraws the share images in `public/og/` from the current book and leaderboard.

Open `http://localhost:3000` for the book and `http://localhost:3000/leaderboard` for the points.

## Demo data

`data/config.json` has `"demo": true`. While that flag is true, every page shows a **Demo data** banner so the sample book is not mistaken for a live result. The sample posts, trades, and accounts are fictional.

When a real book is loaded, set `"demo": false`. The banner goes away. No other code change is required.

## Prizes

Prizes are off. The site talks about points and shoutouts only, and it does not render a prizes block.

`data/config.json` includes a `prizes` object so a later update can turn them on without a code change:

```json
"prizes": {
  "enabled": false,
  "title": "",
  "description": "",
  "tiers": [{ "rank": "1", "reward": "" }],
  "terms": ""
}
```

Set `enabled` to `true` and fill `title`, `description`, `tiers`, and `terms`. The leaderboard then shows a Prizes section with the tiers and the terms. While `enabled` is `false`, that section is not rendered, and the page keeps the line "Points and shoutouts only."

## Update the data

An outside job can refresh the site by editing JSON, running the scorer, and committing. It should not need to change application code.

1. Replace `data/trades.json` and `data/equity.json` with the latest book.
2. Search X for new series posts (rule below) and upsert them into `data/series_posts.json`.
3. Append raw audience actions to `data/engagements.json`. A review step sets `qualityScore` on replies and quotes before scoring.
4. Run `npm run score`. It checks every series post against the rule, recomputes `data/leaderboard.json`, and exits non-zero if the inputs are invalid.
5. Run `npm test`.
6. If the balance or the leader changed and you want new share images, run `npm run og`.
7. Commit the JSON files (and `public/og/` if you regenerated it) and push. The host rebuilds the site.

`npm run build` runs the scorer first, so a deploy also fails if the series posts do not match the rule.

## Series posts

A series post is an original post by the configured author whose text contains every keyword. The shipped rule is:

```json
"seriesRule": {
  "author": "yellowpantherx",
  "allKeywords": ["outcome", "agent"]
}
```

The leaderboard explains it as: Engage on any @yellowpantherx post about the Outcome agent.

Matching is case insensitive.

- A keyword matches as a whole word in the body. `outcome` matches "the outcome agent" and "Outcome's agent". It does not match "outcomes". `agent` does not match "agents".
- A keyword also matches when it sits inside a hashtag, including as part of a longer tag. `#OutcomeAgent` matches both `outcome` and `agent`.
- The author is compared without a leading `@`, and without regard to case.
- `original` must not be `false`. Replies and reposts are not series posts. Set `"original": true` on every row the collector inserts.

Suggested search, then let the script be the check:

```text
from:yellowpantherx outcome agent -is:reply -is:retweet
from:yellowpantherx #OutcomeAgent -is:reply -is:retweet
```

Merge the two result sets, drop anything the script rejects, and write the keepers to `data/series_posts.json`. The list is the detected posts. The scorer does not search X itself.

### `data/series_posts.json`

```json
{
  "posts": [
    {
      "id": "1861200000000000001",
      "url": "https://x.com/yellowpantherx/status/1861200000000000001",
      "author": "yellowpantherx",
      "original": true,
      "createdAt": "2026-11-20T16:00:00Z",
      "text": "The Outcome agent is live with $1,000. Every trade goes on the public book."
    }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | string | yes | Stable post id. Referenced by engagements. |
| `url` | string | no | Link shown as "View on X". |
| `author` | string | yes | Must match `seriesRule.author`. |
| `original` | boolean | yes | `true` for an original post. `false` fails the scorer. |
| `createdAt` | string | yes | ISO 8601. Order of the series, oldest first. |
| `text` | string | yes | Full post text, including hashtags. |

## Scoring

All weights live in `data/config.json` under `scoring`. The shipped values:

| Action | Points |
| --- | --- |
| Reply | 3 |
| Quote post | 5 |
| Repost | 2 |
| Like | 1, only when `likesAvailable` is true |
| Streak | +2 per post in the current streak, capped at +10 on that post |
| Quality | 0 to 5, added on top of a reply or quote |

Rules the scorer applies:

- Each engagement row is one action. A person can earn reply points and like points on the same post.
- A reply or quote with `qualityScore` omitted has not been reviewed. It earns the base points and no quality bonus.
- A reply or quote with `qualityScore` 0 is spam, gm only, emoji only, or bot-like. It earns no base points and no quality bonus, and it does not extend a streak.
- A reply or quote with `qualityScore` from 1 to `qualityMax` earns base points plus that score.
- A post counts as engaged when the person has at least one action on it that earns points.
- The streak bonus is added once per engaged post, not once per action. Walk the series from oldest to newest. Each engaged post increments the streak and adds `min(streak * streakBonusPerPost, streakBonusCap)`. A missed post resets the streak to 0. The streak shown on the board is the current one: the run of latest posts still engaged. Miss the newest post and the shown streak is 0. Bonus points already earned stay in the total.
- Likes are scored only when `scoring.likesAvailable` is true and `scoring.like` is above 0. If a pull did not include likes, set `likesAvailable` to false. Like rows are then ignored, even if some were left in the file.
- Accounts whose points are 0 are left off the board.
- Rank is by points, highest first. Equal points share a rank. Within a tie, the order is more posts engaged, then a longer current streak, then handle A to Z.
- `generatedAt` is the newest `createdAt` in the inputs, not the wall clock, so rerunning the script does not churn the file.

### `data/engagements.json`

```json
{
  "engagements": [
    {
      "id": "eng_001",
      "postId": "1861200000000000001",
      "userId": "user_clearsignal",
      "handle": "clearsignal",
      "name": "Clear Signal",
      "avatarUrl": "/avatars/clearsignal.svg",
      "type": "reply",
      "text": "The public book is the whole point. Post the losers too.",
      "qualityScore": 5,
      "createdAt": "2026-11-20T18:01:07Z"
    }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | string | yes | Unique. Duplicates fail the scorer. |
| `postId` | string | yes | Must be a series post id. |
| `userId` | string | yes | Stable account id. The board is keyed on this, not the handle. |
| `handle` | string | yes | Without `@`. The latest row wins if the handle changes. |
| `name` | string | no | Display name beside the handle. |
| `avatarUrl` | string | no | Path or URL. Latest non-empty value is used. |
| `type` | string | yes | `reply`, `quote`, `repost`, or `like`. |
| `text` | string | no | Required in practice for a reply or quote that should be eligible as the best comment. |
| `qualityScore` | integer or omitted | no | `0` through `qualityMax` for replies and quotes. Omit it when a review has not run. |
| `createdAt` | string | yes | ISO 8601. |

### `data/leaderboard.json`

Written by `npm run score`. Do not edit it by hand.

```json
{
  "generatedAt": "2026-12-09T18:54:18Z",
  "demo": true,
  "rule": { "author": "yellowpantherx", "allKeywords": ["outcome", "agent"] },
  "scoring": { "reply": 3, "quote": 5, "repost": 2, "like": 1, "likesAvailable": true, "streakBonusPerPost": 2, "streakBonusCap": 10, "qualityMax": 5 },
  "posts": [
    {
      "id": "1861200000000000001",
      "url": "https://x.com/yellowpantherx/status/1861200000000000001",
      "text": "The Outcome agent is live with $1,000.",
      "createdAt": "2026-11-20T16:00:00Z",
      "author": "yellowpantherx",
      "counts": { "reply": 6, "quote": 1, "repost": 4, "like": 3, "engagedUsers": 7 }
    }
  ],
  "leaders": [
    {
      "rank": 1,
      "userId": "user_clearsignal",
      "handle": "clearsignal",
      "name": "Clear Signal",
      "avatarUrl": "/avatars/clearsignal.svg",
      "points": 81,
      "streak": 5,
      "postsEngaged": 5,
      "bestComment": { "text": "Weekend risk is the tell.", "postId": "1861200000000000005", "type": "quote", "quality": 5 },
      "breakdown": { "reply": 9, "quote": 10, "repost": 6, "like": 4, "quality": 22, "streak": 30 }
    }
  ]
}
```

`counts` include every raw action, including a quality 0 reply. `engagedUsers` counts accounts that earned points on that post. `bestComment` is the reply or quote with the highest quality, then the longer text. A quality 0 comment is never the best comment. `quality` is `null` when the winning comment was not reviewed.

## The book

The page reads `data/equity.json` and `data/trades.json`. It does not recompute P&L from prices. Store the P&L the agent actually marked.

Balance is the last equity point. Total P&L is that balance minus `startingBalance`. The percent is P&L divided by `startingBalance`. Win rate is wins divided by wins plus losses. A `push` is shown in the past trades and is left out of the rate. Trade times on the page are labeled MYT.

`size` is the cost of the position in USD. `entryPrice`, `exitPrice`, and `currentPrice` are the price of the side that was bought, from 0 to 1. A useful check, for both YES and NO, is `size * (exit - entry) / entry`.

### `data/equity.json`

```json
{
  "startingBalance": 1000,
  "currency": "USD",
  "points": [
    { "t": "2026-11-18T15:00:00Z", "equity": 1000 },
    { "t": "2026-12-10T15:00:00Z", "equity": 1186.6 }
  ]
}
```

`points` is the equity curve. `t` is ISO 8601. Keep `startingBalance` equal to `site.startingBankroll` in config unless the challenge stake changes.

### `data/trades.json`

```json
{
  "currency": "USD",
  "updatedAt": "2026-12-10T15:00:00Z",
  "open": [
    {
      "id": "pos_nba",
      "marketId": "winner-nba",
      "market": "2026/27 NBA winner",
      "outcomeUrl": "https://outcome.xyz/markets/sports/winner-nba",
      "side": "YES",
      "entryPrice": 0.32,
      "size": 160,
      "currentPrice": 0.44,
      "unrealizedPnl": 60,
      "openedAt": "2026-12-08T18:10:00Z",
      "reasoning": "Short note from the agent."
    }
  ],
  "closed": [
    {
      "id": "tr_epl",
      "marketId": "winner-epl",
      "market": "2026/27 EPL winner",
      "outcomeUrl": "https://outcome.xyz/markets/sports/winner-epl",
      "side": "YES",
      "entryPrice": 0.4,
      "exitPrice": 0.58,
      "size": 100,
      "realizedPnl": 45,
      "openedAt": "2026-11-19T15:12:00Z",
      "closedAt": "2026-11-22T19:40:00Z",
      "outcome": "win",
      "reasoning": "Short note from the agent."
    }
  ]
}
```

`side` is `YES` or `NO`. `outcome` on a closed trade is `win`, `loss`, or `push`. `outcomeUrl` is the Outcome market page, or `null` when there is no page to link. `reasoning` is the short public note. Do not put a chat transcript in it.

## Config

`data/config.json` is the switchboard: demo flag, theme key, site URL, copy, series rule, scoring, and prizes.

Set `siteUrl` to the production origin, with no trailing slash, before sharing. Open Graph image URLs need that absolute origin. Example: `"siteUrl": "https://your-project.vercel.app"`.

`data/themes.json` holds the four palettes and the font stacks. Change a hex there and the next build picks it up. Replacement logo files go in `public/brand/` under the same filenames (`outcome-logo-on-dark.svg`, `outcome-logo-on-light.svg`, `outcome-mark.svg`). The header lockup is the Outcome logo, then the text "x YP".

## Brand

Outcome is the primary identity. YP appears as the letters YP in the "Outcome x YP" lockup, and as the name yellowpanther in the footer line: "A yellowpanther challenge in partnership with Outcome."

Assets in `public/brand/`, fetched on 2026-12-10:

| File | Source |
| --- | --- |
| `outcome-logo-on-dark.svg` | https://outcome.xyz/logo.svg |
| `outcome-logo-on-light.svg` | The same file, with the wordmark recolored from `#F5F8FF` to `#0B0C0F` so it reads on the light theme. The cyan and magenta mark is unchanged. |
| `outcome-lockup-mono.svg` | https://outcome.xyz/lockup-dark-gray.svg |
| `outcome-mark-mono-on-dark.svg` | https://cdn.outcome.xyz/assets/favicon/icon-dark.svg |
| `outcome-mark-mono-on-light.svg` | https://cdn.outcome.xyz/assets/favicon/icon-light.svg |
| `outcome-mark.svg` | The two mark paths cropped from `logo.svg`. |

The palette in `data/themes.json` comes from the CSS variables on outcome.xyz: `--oc-black` `#0b0c0f`, `--oc-primary` `#f5f8ff`, `--oc-primary-light` `#c2d6ff`, `--oc-green` `#99ffbc`, `--oc-red` `#ff3d5e`, `--oc-caution` `#ff8825`, `--oc-cyan` `#0ff`, `--oc-purple` `#ff00f2`, plus `#04503c` and `#8b1a2b` where a light background needs a darker green or red. The logo mark itself is `#00FFFF` and `#FF00F2`.

Type on the site is Inter, IBM Plex Mono, and Bebas Neue. outcome.xyz loads all three (Bebas Neue is preloaded, Inter and IBM Plex are font tokens). outcome.xyz also loads PP Neue Corp, which is a commercial face and is not included here.

Yellow is not used. Outcome's own `--oc-yellow` token is intentionally left out. YP has no brand color on this site.

This is yellowpanther's challenge page in partnership with Outcome. It does not add Outcome sign-in, legal, or announcement copy.

## Deploy on Vercel

1. Push this repository to a Git host Vercel can import.
2. Import the project. Framework preset: Next.js.
3. Node.js 22.
4. Build command: `npm run build`.
5. Output directory: `out`. The Next config uses `output: "export"`, so the deployable site is the `out` folder, not a Node server.
6. No environment variables are required.
7. Set `siteUrl` in `data/config.json` to the Vercel URL and push again so the Open Graph tags use absolute image URLs.
8. Later data updates are just commits. Vercel rebuilds from the JSON.

Share images are `public/og/a-book.png`, `a-board.png`, and the same pair for `b`, `c`, and `d`. The page metadata points at the pair for the theme in config. Each is 1200 by 630.

Times on the site are shown in MYT (Asia/Kuala_Lumpur). The JSON files stay in UTC ISO 8601.

## Featured markets

Edit `data/featured.json`. `weekLabel` is the heading on the office board. `items` holds up to 4 markets, each with `title`, optional `side` (`YES` or `NO`), optional `odds` from 0 to 1, optional `note`, and `url` as a full outcome.xyz link. The board shows two at a time and crossfades when there are more than two. Set `outcomeRef` in `data/config.json` to append `?ref=` on every Outcome link. Leave it empty until you have a code.

## Agent status

Noir shows a small Agent room on the book page. It reads `data/agent_status.json`. The room is hidden on the other looks.

```json
{
  "state": "researching",
  "message": "Fed holds in January",
  "updatedAt": "2026-12-10T06:40:00Z"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `state` | string | yes | `idle`, `researching`, `trading`, `waiting`, `celebrating`, or `licking_wounds`. |
| `message` | string | no | Short detail. The page shows it as `Researching: Fed holds in January`. |
| `updatedAt` | string | yes | ISO 8601. If it is missing, unreadable, or older than 24 hours, the agent wanders as if idle. |

Behaviors: researching stands at the whiteboard, trading stands at the desk with a flashing order, waiting stands at the coffee machine, celebrating jumps with green confetti, licking wounds slumps at the desk. `idle`, and any stale or missing file, wanders between those spots. The ticker and the desk odds come from the open rows in `data/trades.json`. The wall screen uses `data/equity.json`. The scene is drawn on a canvas, with no image files. `prefers-reduced-motion` holds the agent still.

## Tests

`npm test` checks the keyword rule, the point math (including a quality 0 reply that earns nothing), the streak cap, likes that score only when like data is available, and that `data/leaderboard.json` matches a fresh run of the scorer on the files in `data/`.
