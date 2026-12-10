"use client";

import Link from "next/link";
import { LAYOUTS } from "@/lib/layout-id";
import { useLayoutMode } from "./layout-mode";

export function Header({ creatorUrl }: { creatorUrl: string }) {
  const { layout, choose } = useLayoutMode();

  return (
    <header className="header">
      <div className="wrap header-inner">
        <Link href="/" className="lockup" aria-label="Outcome x YP">
          <img className="logo-dark" src="/brand/outcome-logo-on-dark.svg" alt="" />
          <img className="logo-light" src="/brand/outcome-logo-on-light.svg" alt="" />
          <span className="lockup-x">x</span>
          <span className="lockup-yp">YP</span>
        </Link>
        <div className="look" role="group" aria-label="Layout">
          {LAYOUTS.map((item) => (
            <button key={item.id} type="button" aria-pressed={layout === item.id} onClick={() => choose(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        <a className="follow" href={creatorUrl}>
          @yellowpantherx
        </a>
      </div>
    </header>
  );
}
