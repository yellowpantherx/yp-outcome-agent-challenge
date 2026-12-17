export function Header({ creatorUrl, title }: { creatorUrl: string; title: string }) {
  return (
    <header className="hero-banner">
      <div className="wrap hero-banner-inner">
        <div className="hero-copy">
          <a className="hero-brand" href={creatorUrl}>
            yellowpantherx
          </a>
          <h1>{title}</h1>
          <p>Prediction markets on Hyperliquid.</p>
        </div>
        <p className="hero-goal">
          <span>Goal</span>
          <strong>$1K to $10K</strong>
        </p>
      </div>
    </header>
  );
}
