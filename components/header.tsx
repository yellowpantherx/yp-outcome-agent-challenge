export function Header({ creatorUrl, profileUrl }: { creatorUrl: string; profileUrl: string }) {
  return (
    <header className="header">
      <div className="wrap header-inner">
        <div className="lockup">
          <a className="logo-depth" href="/" aria-label="Outcome">
            <i className="s-hi" />
            <i className="s1" />
            <i className="s2" />
            <i className="s3" />
            <img src="/brand/outcome-header-logo.svg" alt="" />
          </a>
          <a className="lockup-words" href={creatorUrl}>
            x YellowPanther
          </a>
        </div>
        <a className="profile-link" href={profileUrl} target="_blank" rel="noopener noreferrer">
          View the live Outcome profile
        </a>
      </div>
    </header>
  );
}
