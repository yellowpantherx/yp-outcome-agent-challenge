import Link from "next/link";

export function Header({ creatorUrl }: { creatorUrl: string }) {
  return (
    <header className="header">
      <div className="wrap header-inner">
        <div className="lockup">
          <Link href="/" aria-label="Outcome">
            <img src="/brand/outcome-header-logo.svg" alt="Outcome" />
          </Link>
          <span className="lockup-x">x</span>
          <a className="lockup-name" href={creatorUrl}>
            yellowpantherx
          </a>
        </div>
      </div>
    </header>
  );
}
