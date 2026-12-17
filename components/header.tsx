export function Header({ creatorUrl, title }: { creatorUrl: string; title: string }) {
  return (
    <header className="header">
      <div className="wrap header-inner">
        <a className="lockup" href={creatorUrl}>
          <span className="lockup-name">yellowpantherx</span>
          <span className="lockup-title">{title}</span>
        </a>
      </div>
    </header>
  );
}
