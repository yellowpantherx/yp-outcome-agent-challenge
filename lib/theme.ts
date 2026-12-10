import config from "@/data/config.json";
import type { ThemeId } from "@/lib/types";

const themeIds: ThemeId[] = ["a", "b", "c"];

export function activeTheme(): ThemeId {
  return themeIds.includes(config.theme as ThemeId) ? (config.theme as ThemeId) : "b";
}
