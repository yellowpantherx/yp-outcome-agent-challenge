import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildLeaderboard, checkPost, keywordMatches, scoreDirectory } from "./score.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rule = { author: "yellowpantherx", allKeywords: ["outcome", "agent"] };

function baseConfig(overrides = {}) {
  return {
    demo: true,
    seriesRule: rule,
    scoring: {
      reply: 3,
      quote: 5,
      repost: 2,
      like: 1,
      likesAvailable: true,
      streakBonusPerPost: 2,
      streakBonusCap: 10,
      qualityMax: 5,
      ...overrides,
    },
  };
}

function post(id, text, extra = {}) {
  return {
    id,
    url: `https://x.com/yellowpantherx/status/${id}`,
    author: "yellowpantherx",
    original: true,
    createdAt: extra.createdAt || `2026-12-0${id.slice(-1)}T00:00:00Z`,
    text,
    ...extra,
  };
}

test("keywords match whole words and hashtag parts", () => {
  assert.equal(keywordMatches("The outcome agent is live", "outcome"), true);
  assert.equal(keywordMatches("The outcome agent is live", "agent"), true);
  assert.equal(keywordMatches("shipping #OutcomeAgent today", "outcome"), true);
  assert.equal(keywordMatches("shipping #OutcomeAgent today", "agent"), true);
  assert.equal(keywordMatches("Outcome's agent", "outcome"), true);
  assert.equal(keywordMatches("the agent likes outcomes", "outcome"), false);
  assert.equal(keywordMatches("agents of outcome", "agent"), false);
  assert.equal(checkPost(post("p", "shipping #OutcomeAgent today"), rule).ok, true);
  assert.equal(checkPost(post("p", "the agent likes outcomes"), rule).ok, false);
  assert.equal(checkPost(post("p", "just the agent"), rule).ok, false);
  assert.equal(checkPost({ ...post("p", "The outcome agent"), author: "someone" }, rule).ok, false);
  assert.equal(checkPost({ ...post("p", "The outcome agent"), author: "@YellowPantherX" }, rule).ok, true);
  assert.equal(checkPost({ ...post("p", "The outcome agent"), original: false }, rule).ok, false);
});

test("scores replies, quotes, reposts, likes, quality, and the streak cap", () => {
  const three = [1, 2, 3].map((n) =>
    post(`p${n}`, "The outcome agent update", { createdAt: `2026-12-0${n}T00:00:00Z` }),
  );
  const engagements = [
    { id: "sam1", postId: "p1", userId: "sam", handle: "sam", type: "reply", qualityScore: 5, text: "Specific and worth arguing with.", createdAt: "2026-12-01T02:00:00Z" },
    { id: "sam1b", postId: "p1", userId: "sam", handle: "sam", type: "like", createdAt: "2026-12-01T02:01:00Z" },
    { id: "sam2", postId: "p2", userId: "sam", handle: "sam", type: "quote", qualityScore: 2, text: "Adding the sizing note.", createdAt: "2026-12-02T02:00:00Z" },
    { id: "sam3", postId: "p3", userId: "sam", handle: "sam", type: "repost", createdAt: "2026-12-03T02:00:00Z" },
    { id: "spam1", postId: "p1", userId: "spam", handle: "spam", type: "reply", qualityScore: 0, text: "gm", createdAt: "2026-12-01T03:00:00Z" },
    { id: "spam2", postId: "p2", userId: "spam", handle: "spam", type: "quote", qualityScore: 0, text: "🔥", createdAt: "2026-12-02T03:00:00Z" },
    { id: "kim1", postId: "p1", userId: "kim", handle: "kim", type: "repost", createdAt: "2026-12-01T04:00:00Z" },
    { id: "kim3", postId: "p3", userId: "kim", handle: "kim", type: "reply", qualityScore: 1, text: "Late but on the loss.", createdAt: "2026-12-03T04:00:00Z" },
    { id: "raw1", postId: "p1", userId: "raw", handle: "raw", type: "reply", text: "Unreviewed but on topic.", createdAt: "2026-12-01T05:00:00Z" },
  ];

  const board = buildLeaderboard({
    config: baseConfig(),
    series: { posts: three },
    engagements: { engagements },
  });
  const byId = Object.fromEntries(board.leaders.map((row) => [row.userId, row]));

  assert.equal(byId.sam.points, 30);
  assert.equal(byId.sam.streak, 3);
  assert.equal(byId.sam.postsEngaged, 3);
  assert.equal(byId.sam.bestComment.text, "Specific and worth arguing with.");
  assert.equal(byId.sam.bestComment.quality, 5);

  assert.equal(byId.spam, undefined);

  assert.equal(byId.kim.points, 10);
  assert.equal(byId.kim.streak, 1);
  assert.equal(byId.kim.postsEngaged, 2);

  assert.equal(byId.raw.points, 5);
  assert.equal(byId.raw.breakdown.reply, 3);
  assert.equal(byId.raw.breakdown.quality, 0);
  assert.equal(byId.raw.bestComment.quality, null);

  const six = [1, 2, 3, 4, 5, 6].map((n) =>
    post(`c${n}`, "The outcome agent update", { createdAt: `2026-12-0${n}T00:00:00Z` }),
  );
  const capped = buildLeaderboard({
    config: baseConfig(),
    series: { posts: six },
    engagements: {
      engagements: six.map((item, index) => ({
        id: `cap${index}`,
        postId: item.id,
        userId: "cap",
        handle: "cap",
        type: "repost",
        createdAt: item.createdAt,
      })),
    },
  });
  assert.equal(capped.leaders[0].points, 52);
  assert.equal(capped.leaders[0].streak, 6);
  assert.equal(capped.leaders[0].breakdown.streak, 40);
  assert.equal(capped.leaders[0].breakdown.repost, 12);
});

test("likes score only when like data is marked available", () => {
  const posts = [post("p1", "The outcome agent", { createdAt: "2026-12-01T00:00:00Z" })];
  const engagements = [
    { id: "l1", postId: "p1", userId: "liker", handle: "liker", type: "like", createdAt: "2026-12-01T01:00:00Z" },
  ];
  const on = buildLeaderboard({
    config: baseConfig({ likesAvailable: true }),
    series: { posts },
    engagements: { engagements },
  });
  assert.equal(on.leaders[0].points, 3);

  const off = buildLeaderboard({
    config: baseConfig({ likesAvailable: false }),
    series: { posts },
    engagements: { engagements },
  });
  assert.equal(off.leaders.length, 0);
});

test("invalid series posts and bad engagements fail the script", () => {
  assert.throws(
    () =>
      buildLeaderboard({
        config: baseConfig(),
        series: { posts: [post("p1", "no keywords here")] },
        engagements: { engagements: [] },
      }),
    /missing keywords/,
  );
  assert.throws(
    () =>
      buildLeaderboard({
        config: baseConfig(),
        series: { posts: [post("p1", "The outcome agent")] },
        engagements: {
          engagements: [
            { id: "x", postId: "missing", userId: "a", handle: "a", type: "like", createdAt: "2026-12-01T00:00:00Z" },
          ],
        },
      }),
    /unknown post/,
  );
});

test("demo data recomputes the committed leaderboard", () => {
  const dir = path.join(root, "data");
  const config = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  const series = JSON.parse(fs.readFileSync(path.join(dir, "series_posts.json"), "utf8"));
  const engagements = JSON.parse(fs.readFileSync(path.join(dir, "engagements.json"), "utf8"));
  const fresh = buildLeaderboard({ config, series, engagements });
  const committed = JSON.parse(fs.readFileSync(path.join(dir, "leaderboard.json"), "utf8"));
  assert.deepEqual(fresh, committed);

  const byHandle = Object.fromEntries(fresh.leaders.map((row) => [row.handle, row]));
  assert.equal(byHandle.clearsignal.rank, 1);
  assert.equal(byHandle.clearsignal.points, 81);
  assert.equal(byHandle.clearsignal.streak, 5);
  assert.equal(byHandle.paperlane.points, 57);
  assert.equal(byHandle.lowlatency.points, 46);
  assert.equal(byHandle.nightbook.points, 45);
  assert.equal(byHandle.nightbook.streak, 2);
  assert.equal(byHandle.fieldnote.points, 29);
  assert.equal(byHandle.quietodds.points, 21);
  assert.equal(byHandle.quietodds.streak, 0);
  assert.equal(byHandle.tape_reader.points, 15);
  assert.equal(byHandle.secondread.points, 14);
  assert.equal(byHandle.marlow.points, 14);
  assert.equal(byHandle.secondread.rank, byHandle.marlow.rank);
  assert.equal(byHandle.gmbot.points, 3);
  assert.equal(byHandle.gmbot.breakdown.reply, 0);
  assert.equal(byHandle.gmbot.breakdown.like, 1);
  assert.equal(byHandle.gmbot.bestComment, null);
  assert.equal(byHandle.onlygm, undefined);
  for (const seriesPost of series.posts) {
    assert.equal(checkPost(seriesPost, config.seriesRule).ok, true);
  }
});

test("scoreDirectory writes leaderboard.json", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yp-score-"));
  const data = path.join(root, "data");
  for (const file of ["config.json", "series_posts.json", "engagements.json"]) {
    fs.copyFileSync(path.join(data, file), path.join(dir, file));
  }
  const { out } = scoreDirectory(dir);
  const written = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.equal(written.leaders[0].handle, "clearsignal");
});
