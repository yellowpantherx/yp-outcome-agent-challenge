// Short, clear trade titles for the open and past trade lists.

const TEAM_SHORT: Record<string, string> = {
  "newcastle united": "Newcastle",
  "manchester city": "Man City",
  "manchester united": "Man Utd",
  "tottenham hotspur": "Tottenham",
  "ipswich town": "Ipswich",
  "wolverhampton wanderers": "Wolves",
  "brighton and hove albion": "Brighton",
  "brighton & hove albion": "Brighton",
  "west ham united": "West Ham",
  "leeds united": "Leeds",
  "paris saint-germain": "PSG",
  "paris saint germain": "PSG",
  "atletico madrid": "Atletico",
  "atlético madrid": "Atletico",
  "inter milan": "Inter",
  "bayern munich": "Bayern",
  "borussia dortmund": "Dortmund",
};

const ASSET_NAMES: Record<string, { name: string; money: boolean }> = {
  GOLD: { name: "Gold", money: true },
  SILVER: { name: "Silver", money: true },
  SP500: { name: "S&P 500", money: false },
  USA500: { name: "S&P 500", money: false },
  BTC: { name: "BTC", money: true },
  ETH: { name: "ETH", money: true },
  HYPE: { name: "HYPE", money: true },
  SOL: { name: "SOL", money: true },
  CL: { name: "Oil", money: true },
  WTIOIL: { name: "Oil", money: true },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function shortTeam(name: string): string {
  const trimmed = name.trim();
  const mapped = TEAM_SHORT[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed.replace(/\s+(FC|AFC|CF|SC)$/i, "").replace(/^(FC|AFC|CF|SC)\s+/i, "").trim() || trimmed;
}

function formatNumber(raw: string): string {
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function formatExpiry(raw: string): string {
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return "";
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return "";
  return `${month} ${Number(m[3])}`;
}

function shortPriceTitle(title: string): string | null {
  const m = title.match(/^(?:[a-z0-9]+:)?([A-Za-z0-9]+)\s+(touches|above|below|hits|reaches)\s+\$?([\d,.]+)(?:\s+by\s+(\S+))?$/i);
  if (!m) return null;
  const key = m[1].toUpperCase();
  const asset = ASSET_NAMES[key] ?? { name: key, money: true };
  const verbRaw = m[2].toLowerCase();
  const verb = verbRaw === "above" ? "above" : verbRaw === "below" ? "below" : "hits";
  const price = `${asset.money ? "$" : ""}${formatNumber(m[3].replace(/,/g, ""))}`;
  const expiry = m[4] ? formatExpiry(m[4]) : "";
  return `${asset.name} ${verb} ${price}${expiry ? ` by ${expiry}` : ""}`;
}

function shortFutureTitle(title: string): string | null {
  const m = title.match(/^(?:\d{4}(?:[\/-]\d{2,4})?\s+)?(.+?)\s+(winner|champion|champions)$/i);
  if (!m) return null;
  const comp = m[1].trim()
    .replace(/UEFA Champions League/i, "UCL")
    .replace(/English Premier League/i, "Premier League")
    .replace(/UEFA Europa League/i, "Europa League");
  return `${comp} winner`;
}

function shortMatchTitle(title: string): string | null {
  let body = title;
  const colon = body.indexOf(":");
  if (colon > 0 && /\sv\.?s?\s/i.test(body.slice(colon + 1))) body = body.slice(colon + 1).trim();
  const m = body.match(/^(.+?)\s+v\.?s?\.?\s+(.+)$/i);
  if (!m) return null;
  return `${shortTeam(m[1])} vs ${shortTeam(m[2])}`;
}

export function shortMarketTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  return shortPriceTitle(clean) ?? shortMatchTitle(clean) ?? shortFutureTitle(clean) ?? clean;
}

export function shortSideLabel(side: string): string {
  const m = side.match(/^(.+?)\s+(Yes|No)$/i);
  if (!m) return side;
  return `${shortTeam(m[1])} ${m[2]}`;
}
