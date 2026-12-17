export function Footer({
  creatorUrl,
  prizesEnabled,
}: {
  creatorUrl: string;
  prizesEnabled: boolean;
}) {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <p>
          A <a href={creatorUrl}>yellowpanther</a> challenge.
        </p>
        {prizesEnabled ? null : <p className="footer-note">Points and shoutouts only.</p>}
        <p className="footer-disclaimer">
          This is not financial advice. Please proceed at your own risk. This is for content and education purposes only.
        </p>
      </div>
    </footer>
  );
}
