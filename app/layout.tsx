import type { Metadata } from "next";
import { Bebas_Neue, IBM_Plex_Mono, Inter } from "next/font/google";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import config from "@/data/config.json";
import themes from "@/data/themes.json";
import type { ThemeId } from "@/lib/types";
import { activeTheme } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex" });

const themeIds: ThemeId[] = ["a", "b", "c", "d"];
const theme = themes.themes[activeTheme()];
const rootCss = `:root{${Object.entries(theme.palette)
  .map(([key, value]) => `--${key}:${value}`)
  .join(";")};--font-ui:${theme.fonts.ui};--font-display:${theme.fonts.display};--font-num:${theme.fonts.numeric}}`;

const boot = `(function(){
  var themes = ${JSON.stringify(themes.themes)};
  var fallback = ${JSON.stringify(activeTheme())};
  function apply(id){
    var use = themes[id] ? id : fallback;
    var theme = themes[use];
    var root = document.documentElement;
    root.setAttribute("data-theme", use);
    var palette = theme.palette || {};
    for (var key in palette) root.style.setProperty("--" + key, palette[key]);
    if (theme.fonts) {
      root.style.setProperty("--font-ui", theme.fonts.ui);
      root.style.setProperty("--font-display", theme.fonts.display);
      root.style.setProperty("--font-num", theme.fonts.numeric);
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && palette.bg) meta.setAttribute("content", palette.bg);
  }
  window.__applyTheme = apply;
  var query = new URLSearchParams(location.search).get("theme");
  apply(query || fallback);
})();`;

export const metadata: Metadata = {
  metadataBase: config.siteUrl ? new URL(config.siteUrl) : undefined,
  title: {
    default: config.site.name,
    template: `%s | ${config.site.name}`,
  },
  description: config.site.description,
  applicationName: config.site.name,
  openGraph: { siteName: config.site.name, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const choices = themeIds.map((id) => ({ id, name: themes.themes[id].name }));
  return (
    <html
      lang="en"
      className={`${inter.variable} ${bebas.variable} ${plex.variable}`}
      data-theme={activeTheme()}
      suppressHydrationWarning
    >
      <head>
        <meta name="theme-color" content={theme.palette.bg} />
        <style dangerouslySetInnerHTML={{ __html: rootCss }} />
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>
        {config.demo ? (
          <div className="demo" role="status">
            <strong>Demo data.</strong> These figures are a sample, not live trading results.
          </div>
        ) : null}
        <Header
          themes={choices}
          defaultTheme={activeTheme()}
          creatorUrl={config.site.creatorUrl}
          creatorHandle={config.site.creatorHandle}
        />
        <main className="wrap">{children}</main>
        <Footer
          creatorUrl={config.site.creatorUrl}
          partnerUrl={config.site.partnerUrl}
          prizesEnabled={config.prizes.enabled}
        />
      </body>
    </html>
  );
}
