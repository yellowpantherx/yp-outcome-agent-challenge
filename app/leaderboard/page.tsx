"use client";

import { useEffect } from "react";

export default function LeaderboardRedirect() {
  useEffect(() => {
    const layout = new URLSearchParams(window.location.search).get("layout");
    const next = layout === "e1" || layout === "e2" || layout === "e3" ? `/?layout=${layout}` : "/";
    window.location.replace(next);
  }, []);
  return <p className="op-empty">Opening the book.</p>;
}
