"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { LayoutId } from "@/lib/layout-id";

type Mode = { layout: LayoutId; choose: (id: LayoutId) => void };

const LayoutContext = createContext<Mode | null>(null);

export function LayoutMode({ initial, children }: { initial: LayoutId; children: React.ReactNode }) {
  const [layout, setLayout] = useState<LayoutId>(initial);

  useEffect(() => {
    const apply = () => {
      const query = new URLSearchParams(window.location.search).get("layout");
      const next: LayoutId = query === "e1" || query === "e2" || query === "e3" ? query : initial;
      setLayout(next);
      document.documentElement.dataset.layout = next;
      document.documentElement.dataset.layoutReady = "1";
    };
    apply();
    window.addEventListener("popstate", apply);
    return () => window.removeEventListener("popstate", apply);
  }, [initial]);

  function choose(id: LayoutId) {
    const url = new URL(window.location.href);
    url.searchParams.set("layout", id);
    window.history.replaceState(null, "", url);
    setLayout(id);
    document.documentElement.dataset.layout = id;
  }

  return <LayoutContext.Provider value={{ layout, choose }}>{children}</LayoutContext.Provider>;
}

export function useLayoutMode() {
  const value = useContext(LayoutContext);
  if (!value) throw new Error("Layout mode is missing");
  return value;
}
