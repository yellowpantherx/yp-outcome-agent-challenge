// Optional. Needs `playwright` installed locally and Chrome at CHROME_PATH.
// Not part of the site build. Writes docs/previews.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "docs/previews");
fs.mkdirSync(outDir, { recursive: true });

const base = process.env.PREVIEW_URL || "http://127.0.0.1:3456";
const themes = [
  ["a", "daybook"],
  ["b", "tape"],
  ["c", "signal"],
];
const pages = [
  ["/", "dashboard"],
  ["/leaderboard/", "leaderboard"],
];
const viewports = [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const notes = [];
for (const [id, name] of themes) {
  for (const [route, pageName] of pages) {
    for (const [viewportName, viewport] of viewports) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      const url = `${base}${route}?theme=${id}`;
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(url, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      const file = path.join(outDir, `${id}-${name}-${pageName}-${viewportName}.png`);
      await page.screenshot({ path: file, fullPage: true });
      const text = await page.locator("body").innerText();
      const theme = await page.locator("html").getAttribute("data-theme");
      notes.push({ file, theme, errors, hasDemo: text.includes("Demo data"), hasPrize: /prize/i.test(text) });
      await page.close();
    }
  }
}

const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${base}/?theme=b`, { waitUntil: "networkidle" });
const openSection = page.locator("section").filter({ has: page.locator("#open-title") });
await openSection.locator("select").nth(1).selectOption("pnl");
const firstOpen = await openSection.locator(".trade-card").first().innerText();
await page.goto(`${base}/leaderboard/?theme=a`, { waitUntil: "networkidle" });
await page.getByPlaceholder("Search handles or comments").fill("clear");
const searchText = await page.locator(".lb-cards").innerText();
const prizeCount = await page.getByText(/prize/i).count();
await browser.close();

const report = {
  notes,
  firstOpenAfterPnlSort: firstOpen.split("\n")[0],
  searchShowsClear: searchText.includes("@clearsignal"),
  searchHidesGm: !searchText.includes("@gmbot"),
  prizeCount,
};
fs.writeFileSync(path.join(outDir, "check.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
