export function Footer({
  creatorUrl,
  partnerUrl,
  prizesEnabled,
}: {
  creatorUrl: string;
  partnerUrl: string;
  prizesEnabled: boolean;
}) {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <p>
          A <a href={creatorUrl}>yellowpanther</a> challenge in partnership with{" "}
          <a href={partnerUrl}>Outcome</a>.
        </p>
        {prizesEnabled ? null : <p className="footer-note">Points and shoutouts only.</p>}
      </div>
    </footer>
  );
}
