"use client";

import { useEffect, useState } from "react";
import { outcomeHref } from "@/lib/outcome-link";

export type FeaturedItem = {
  title: string;
  side?: "YES" | "NO";
  odds?: number;
  stat?: string;
  note?: string;
  url: string;
};

const PAGE = 2;

export function FeaturedBoard({
  weekLabel,
  dates = "",
  items,
  outcomeRef,
  variant,
}: {
  weekLabel: string;
  dates?: string;
  items: FeaturedItem[];
  outcomeRef: string;
  variant: "wall" | "strip";
}) {
  const list = items.slice(0, 3);
  const [start, setStart] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (reduced || list.length <= PAGE) return;
    const timer = window.setInterval(() => setStart((value) => (value + 1) % list.length), 5000);
    return () => window.clearInterval(timer);
  }, [reduced, list.length]);

  const visible = list.length <= 3 || reduced ? list : [0, 1].map((offset) => list[(start + offset) % list.length]);

  return (
    <div className={variant === "wall" ? "featured-board" : "featured-strip"} aria-label="Featured markets this week">
      <p className="featured-week">{weekLabel}</p>
      {dates ? <p className="featured-dates">{dates}</p> : null}
      <div className="featured-list" key={reduced ? "static" : start}>
        {visible.map((item) => (
          <FeaturedCard key={item.title} item={item} outcomeRef={outcomeRef} />
        ))}
      </div>
    </div>
  );
}

function marketHref(url: string, outcomeRef: string) {
  if (!url || /outcome\.xyz/i.test(url)) return "";
  return outcomeHref(url, outcomeRef);
}

function FeaturedCard({ item, outcomeRef }: { item: FeaturedItem; outcomeRef: string }) {
  const href = marketHref(item.url, outcomeRef);
  const body = (
    <>
      <span className="featured-title">{item.title}</span>
      <span className="featured-meta">
        {item.stat
          ? item.stat
          : `${item.side ? item.side : ""}${typeof item.odds === "number" ? ` ${item.odds.toFixed(2)}` : ""}`}
      </span>
      {item.note ? <span className="featured-note">{item.note}</span> : null}
      {href ? <span className="featured-go">View market</span> : null}
    </>
  );
  if (!href) return <div className="featured-card">{body}</div>;
  return (
    <a className="featured-card" href={href} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  );
}
