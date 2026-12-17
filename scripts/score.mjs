import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TYPES = new Set(["reply", "quote", "repost", "like"]);

export function keywordMatches(text, keyword) {
  const kw = String(keyword || "").toLowerCase();
  if (!kw) return false;
  const source = String(text || "");
  const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(kw)}(?=$|[^a-z0-9])`, "i");
  if (re.test(source)) return true;
  const tags = source.toLowerCase().match(/#[a-z0-9_]+/g) || [];
  return tags.some((tag) => tag.slice(1).includes(kw));
}

export function checkPost(post, rule) {
  const author = normalizeHandle(post?.author);
  const expected = normalizeHandle(rule?.author);
  if (!author || author !== expected) {
    return {
      ok: false,
      reason: `author "${post?.author ?? ""}" does not match "${rule?.author ?? ""}"`,
    };
  }
  if (post?.original === false) {
    return { ok: false, reason: "post is not an original post" };
  }
  const missing = (rule?.allKeywords || []).filter(
    (keyword) => !keywordMatches(post?.text || "", keyword),
  );
  if (missing.length) {
    return { ok: false, reason: `missing keywords: ${missing.join(", ")}` };
  }
  return { ok: true };
}

export function validateSeries(series, rule) {
  const errors = [];
  const posts = series?.posts;
  if (!Array.isArray(posts) || posts.length === 0) {
    errors.push("series_posts.json needs a posts array with at least one post");
    return errors;
  }
  const seen = new Set();
  for (const post of posts) {
    if (!post?.id) {
      errors.push("a series post is missing id");
      continue;
    }
    if (seen.has(post.id)) errors.push(`duplicate series post id ${post.id}`);
    seen.add(post.id);
    if (!post.createdAt) errors.push(`post ${post.id} is missing createdAt`);
    if (!post.text) errors.push(`post ${post.id} is missing text`);
    const result = checkPost(post, rule);
    if (!result.ok) errors.push(`post ${post.id}: ${result.reason}`);
  }
  return errors;
}

export function buildLeaderboard({ config, series, engagements }) {
  const scoring = config?.scoring;
  if (!scoring) throw new Error("config.json is missing scoring");
  const required = ["reply", "quote", "repost", "like", "streakBonusPerPost", "streakBonusCap", "qualityMax"];
  for (const key of required) {
    if (typeof scoring[key] !== "number") {
      throw new Error(`config.scoring.${key} must be a number`);
    }
  }
  if (typeof scoring.likesAvailable !== "boolean") {
    throw new Error("config.scoring.likesAvailable must be true or false");
  }

  const rule = config.seriesRule;
  if (!rule?.author || !Array.isArray(rule.allKeywords) || rule.allKeywords.length === 0) {
    throw new Error("config.seriesRule needs author and allKeywords");
  }

  const seriesErrors = validateSeries(series, rule);
  if (seriesErrors.length) {
    throw new Error(`Series posts failed the rule:\n- ${seriesErrors.join("\n- ")}`);
  }

  const posts = [...series.posts].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)));
  const postIds = new Set(posts.map((post) => post.id));
  const rows = engagements?.engagements;
  if (!Array.isArray(rows)) throw new Error("engagements.json needs an engagements array");

  const seenIds = new Set();
  const byUser = new Map();
  const errors = [];

  for (const raw of rows) {
    if (!raw?.id) {
      errors.push("an engagement is missing id");
      continue;
    }
    if (seenIds.has(raw.id)) errors.push(`duplicate engagement id ${raw.id}`);
    seenIds.add(raw.id);
    if (!raw.userId) errors.push(`engagement ${raw.id} is missing userId`);
    if (!raw.handle) errors.push(`engagement ${raw.id} is missing handle`);
    if (!TYPES.has(raw.type)) errors.push(`engagement ${raw.id} has unknown type ${raw.type}`);
    if (!postIds.has(raw.postId)) errors.push(`engagement ${raw.id} references unknown post ${raw.postId}`);
    if (raw.type === "reply" || raw.type === "quote") {
      try {
        qualityOf(raw.qualityScore, scoring.qualityMax);
      } catch (error) {
        errors.push(`engagement ${raw.id}: ${error.message}`);
      }
    }
    if (!raw.userId) continue;
    if (!byUser.has(raw.userId)) {
      byUser.set(raw.userId, {
        userId: raw.userId,
        handle: normalizeHandle(raw.handle),
        name: raw.name || normalizeHandle(raw.handle),
        avatarUrl: raw.avatarUrl || "",
        events: [],
      });
    }
    const user = byUser.get(raw.userId);
    user.handle = normalizeHandle(raw.handle) || user.handle;
    if (raw.name) user.name = raw.name;
    if (raw.avatarUrl) user.avatarUrl = raw.avatarUrl;
    user.events.push(raw);
  }

  if (errors.length) {
    throw new Error(`Engagements failed validation:\n- ${errors.join("\n- ")}`);
  }

  const leaders = [];
  for (const user of byUser.values()) {
    const byPost = new Map();
    for (const event of user.events) {
      if (!byPost.has(event.postId)) byPost.set(event.postId, []);
      byPost.get(event.postId).push(event);
    }

    let streak = 0;
    let points = 0;
    let postsEngaged = 0;
    let best = null;
    const breakdown = { reply: 0, quote: 0, repost: 0, like: 0, quality: 0, streak: 0 };

    for (const post of posts) {
      const acts = byPost.get(post.id) || [];
      let engaged = false;
      for (const event of acts) {
        const scored = scoreEngagement(event, scoring);
        if (!scored || scored.dead) {
          if (event.type === "reply" || event.type === "quote") {
            best = considerComment(best, event, 0);
          }
          continue;
        }
        points += scored.points;
        if (scored.bucket === "reply" || scored.bucket === "quote") {
          breakdown[scored.bucket] += scored.base;
          breakdown.quality += scored.bonus;
          best = considerComment(best, event, scored.reviewed ? scored.qualityScore : null);
        } else {
          breakdown[scored.bucket] += scored.points;
        }
        engaged = true;
      }
      if (engaged) {
        streak += 1;
        const bonus = Math.min(streak * scoring.streakBonusPerPost, scoring.streakBonusCap);
        points += bonus;
        breakdown.streak += bonus;
        postsEngaged += 1;
      } else {
        streak = 0;
      }
    }

    if (points <= 0) continue;
    leaders.push({
      userId: user.userId,
      handle: user.handle,
      name: user.name,
      avatarUrl: user.avatarUrl,
      points: roundPoints(points),
      streak,
      postsEngaged,
      bestComment: best,
      breakdown: {
        reply: roundPoints(breakdown.reply),
        quote: roundPoints(breakdown.quote),
        repost: roundPoints(breakdown.repost),
        like: roundPoints(breakdown.like),
        quality: roundPoints(breakdown.quality),
        streak: roundPoints(breakdown.streak),
      },
    });
  }

  leaders.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.postsEngaged !== a.postsEngaged) return b.postsEngaged - a.postsEngaged;
    if (b.streak !== a.streak) return b.streak - a.streak;
    return a.handle.localeCompare(b.handle);
  });

  let rank = 0;
  let seen = 0;
  let lastPoints = null;
  for (const row of leaders) {
    seen += 1;
    if (lastPoints === null || row.points !== lastPoints) {
      rank = seen;
      lastPoints = row.points;
    }
    row.rank = rank;
  }

  const counts = new Map(posts.map((post) => [post.id, { reply: 0, quote: 0, repost: 0, like: 0, engagedUsers: new Set() }]));
  for (const user of byUser.values()) {
    const engagedPosts = new Set();
    for (const event of user.events) {
      const bucket = counts.get(event.postId);
      if (!bucket || !TYPES.has(event.type)) continue;
      bucket[event.type] += 1;
      const scored = scoreEngagement(event, scoring);
      if (scored && !scored.dead) engagedPosts.add(event.postId);
    }
    for (const postId of engagedPosts) counts.get(postId).engagedUsers.add(user.userId);
  }

  return {
    generatedAt: latestStamp(posts, rows),
    demo: Boolean(config.demo),
    rule: { author: normalizeHandle(rule.author), allKeywords: rule.allKeywords },
    scoring: {
      reply: scoring.reply,
      quote: scoring.quote,
      repost: scoring.repost,
      like: scoring.like,
      likesAvailable: scoring.likesAvailable,
      streakBonusPerPost: scoring.streakBonusPerPost,
      streakBonusCap: scoring.streakBonusCap,
      qualityMax: scoring.qualityMax,
    },
    posts: posts.map((post) => {
      const bucket = counts.get(post.id);
      return {
        id: post.id,
        url: post.url || "",
        text: post.text,
        createdAt: post.createdAt,
        author: normalizeHandle(post.author),
        counts: {
          reply: bucket.reply,
          quote: bucket.quote,
          repost: bucket.repost,
          like: bucket.like,
          engagedUsers: bucket.engagedUsers.size,
        },
      };
    }),
    leaders,
  };
}

export function readData(dir) {
  return {
    config: readJson(path.join(dir, "config.json")),
    series: readJson(path.join(dir, "series_posts.json")),
    engagements: readJson(path.join(dir, "engagements.json")),
  };
}

export function scoreDirectory(dir, fileName = "leaderboard.json") {
  const data = readData(dir);
  const leaderboard = buildLeaderboard(data);
  const out = path.join(dir, fileName);
  fs.writeFileSync(out, `${JSON.stringify(leaderboard, null, 2)}\n`);
  return { leaderboard, out };
}

function scoreEngagement(event, scoring) {
  if (event.type === "like") {
    if (!scoring.likesAvailable || !(scoring.like > 0)) return null;
    return { points: scoring.like, bucket: "like", dead: false };
  }
  if (event.type === "repost") {
    if (!(scoring.repost > 0)) return null;
    return { points: scoring.repost, bucket: "repost", dead: false };
  }
  if (event.type === "reply" || event.type === "quote") {
    const quality = qualityOf(event.qualityScore, scoring.qualityMax);
    if (quality.reviewed && quality.score === 0) {
      return { points: 0, bucket: event.type, dead: true, base: 0, bonus: 0, reviewed: true, qualityScore: 0 };
    }
    const base = event.type === "reply" ? scoring.reply : scoring.quote;
    const bonus = quality.reviewed ? quality.score : 0;
    return {
      points: base + bonus,
      bucket: event.type,
      dead: false,
      base,
      bonus,
      reviewed: quality.reviewed,
      qualityScore: quality.score,
    };
  }
  return null;
}

function considerComment(best, event, quality) {
  if (quality === 0) return best;
  const text = String(event.text || "").trim();
  if (!text) return best;
  const cand = {
    text,
    postId: event.postId,
    type: event.type,
    quality: quality === null ? null : quality,
  };
  if (!best) return cand;
  const bq = best.quality === null || best.quality === undefined ? -1 : best.quality;
  const cq = cand.quality === null || cand.quality === undefined ? -1 : cand.quality;
  if (cq > bq) return cand;
  if (cq === bq && cand.text.length > best.text.length) return cand;
  return best;
}

function qualityOf(raw, max) {
  if (raw === null || raw === undefined || raw === "") return { reviewed: false, score: null };
  const score = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(score) || score < 0 || score > max) {
    throw new Error(`qualityScore ${raw} must be an integer from 0 to ${max}`);
  }
  return { reviewed: true, score };
}

function normalizeHandle(value) {
  return String(value || "").trim().replace(/^@+/, "").toLowerCase();
}

function latestStamp(posts, rows) {
  const stamps = [];
  for (const post of posts) if (post.createdAt) stamps.push(post.createdAt);
  for (const row of rows) if (row.createdAt) stamps.push(row.createdAt);
  stamps.sort();
  return stamps.at(-1) || null;
}

function roundPoints(value) {
  return Math.round(value * 1000) / 1000;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function main() {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
  const { out, leaderboard } = scoreDirectory(dir, "scored_leaderboard.json");
  console.log(`Wrote ${out} (${leaderboard.leaders.length} accounts, ${leaderboard.posts.length} posts)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message || error);
    process.exit(1);
  }
}
