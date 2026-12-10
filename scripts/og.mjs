import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const themes = JSON.parse(fs.readFileSync(path.join(root, "data/themes.json"), "utf8")).themes;
const config = JSON.parse(fs.readFileSync(path.join(root, "data/config.json"), "utf8"));
const equity = JSON.parse(fs.readFileSync(path.join(root, "data/equity.json"), "utf8"));
const leaderboard = JSON.parse(fs.readFileSync(path.join(root, "data/leaderboard.json"), "utf8"));

const outDir = path.join(root, "public/og");
fs.mkdirSync(outDir, { recursive: true });

const last = equity.points[equity.points.length - 1];
const start = equity.startingBalance;
const pnl = last.equity - start;
const pnlPct = (pnl / start) * 100;
const top = leaderboard.leaders[0];

function money(value, sign = false) {
  const body = `$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (value < 0) return `-${body}`;
  if (sign && value > 0) return `+${body}`;
  return body;
}

function logo(file, x, y, width) {
  const raw = fs.readFileSync(path.join(root, "public/brand", file), "utf8");
  const viewBox = /viewBox="([^"]+)"/.exec(raw)?.[1] || "0 0 152 24";
  const [, , vw, vh] = viewBox.split(/\s+/).map(Number);
  const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const height = (width * vh) / vw;
  return { markup: `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${viewBox}">${inner}</svg>`, height };
}

function card({ theme, kind }) {
  const palette = themes[theme].palette;
  const light = theme === "a";
  const display = theme === "c" ? "Bebas Neue" : "Inter";
  const logoFile = light ? "outcome-logo-on-light.svg" : "outcome-logo-on-dark.svg";
  const logoWidth = 230;
  const mark = logo(logoFile, 72, 58, logoWidth);
  const titleLines = kind === "book"
    ? ["$1,000. One AI agent.", "Every trade in public."]
    : ["Leaderboard"];
  const figure = kind === "book" ? money(last.equity) : String(top.points);
  const sub = kind === "book"
    ? `${money(pnl, true)}, ${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}% from ${money(start)}`
    : `@${top.handle} leads the series`;
  const kicker = kind === "book" ? "PUBLIC BOOK" : "AUDIENCE";
  const titleSize = theme === "c" ? 68 : 48;
  const titleStart = 230;
  const titleMarkup = titleLines
    .map((line, index) => `<text x="72" y="${titleStart + index * (titleSize + 8)}" fill="${palette.text}" font-family="${display}" font-size="${titleSize}" font-weight="${theme === "c" ? 400 : 650}">${escapeXml(line)}</text>`)
    .join("\n  ");
  const figureY = titleStart + titleLines.length * (titleSize + 8) + (theme === "c" ? 90 : 70);
  const demo = config.demo
    ? `<rect x="72" y="548" width="168" height="36" rx="18" fill="${palette.caution}"/>
       <text x="156" y="572" text-anchor="middle" fill="#0b0c0f" font-family="Inter" font-size="16" font-weight="700">DEMO DATA</text>`
    : "";
  const wash = theme === "c"
    ? `<circle cx="1120" cy="40" r="280" fill="${palette.magenta}" fill-opacity="0.18"/>
       <circle cx="40" cy="20" r="180" fill="${palette.cyan}" fill-opacity="0.12"/>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="${palette.bg}"/>
  ${wash}
  ${mark.markup}
  <text x="${72 + logoWidth + 18}" y="${58 + mark.height * 0.72}" fill="${palette.text}" font-family="${display}" font-size="${theme === "c" ? 42 : 32}" font-weight="600">x YP</text>
  <text x="72" y="168" fill="${palette.cyan}" font-family="Inter" font-size="18" font-weight="700" letter-spacing="3">${kicker}</text>
  ${titleMarkup}
  <text x="72" y="${figureY}" fill="${kind === "book" ? palette.text : palette.mint}" font-family="${display}" font-size="${theme === "c" ? 92 : 72}" font-weight="${theme === "c" ? 400 : 600}">${escapeXml(figure)}</text>
  <text x="72" y="${figureY + 48}" fill="${pnl >= 0 ? palette.mint : palette.loss}" font-family="Inter" font-size="28" font-weight="600">${escapeXml(sub)}</text>
  ${demo}
</svg>`;
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

for (const theme of ["a", "b", "c", "d"]) {
  for (const kind of ["book", "board"]) {
    const file = path.join(outDir, `${theme}-${kind}.png`);
    await sharp(Buffer.from(card({ theme, kind }))).png().toFile(file);
    console.log(file);
  }
}
