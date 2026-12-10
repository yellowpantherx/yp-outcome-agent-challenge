"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { ThemeId } from "@/lib/types";

type ThemeChoice = { id: ThemeId; name: string };

declare global {
  interface Window {
    __applyTheme?: (id: string) => void;
  }
}

export function Header({
  themes,
  defaultTheme,
  creatorUrl,
  creatorHandle,
}: {
  themes: ThemeChoice[];
  defaultTheme: ThemeId;
  creatorUrl: string;
  creatorHandle: string;
}) {
  const path = usePathname();
  const [theme, setTheme] = useState<ThemeId>(defaultTheme);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "a" || current === "b" || current === "c" || current === "d") setTheme(current);
  }, []);

  function choose(id: ThemeId) {
    window.__applyTheme?.(id);
    const url = new URL(window.location.href);
    url.searchParams.set("theme", id);
    window.history.replaceState(null, "", url);
    setTheme(id);
  }

  const onBook = path === "/";
  const onBoard = path.startsWith("/leaderboard");

  return (
    <header className="header">
      <div className="wrap header-inner">
        <Link href="/" className="lockup" aria-label="Outcome x YP">
          <img className="logo-dark" src="/brand/outcome-logo-on-dark.svg" alt="" />
          <img className="logo-light" src="/brand/outcome-logo-on-light.svg" alt="" />
          <span className="lockup-x">x</span>
          <span className="lockup-yp">YP</span>
        </Link>
        <nav className="nav" aria-label="Pages">
          <Link href="/" aria-current={onBook ? "page" : undefined}>
            Book
          </Link>
          <Link href="/leaderboard" aria-current={onBoard ? "page" : undefined}>
            Leaderboard
          </Link>
        </nav>
        <div className="look" role="group" aria-label="Design options">
          {themes.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={theme === item.id}
              onClick={() => choose(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <a className="follow" href={creatorUrl}>
          @{creatorHandle}
        </a>
      </div>
    </header>
  );
}
