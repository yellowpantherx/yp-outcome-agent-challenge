import { outcomeHref } from "@/lib/outcome-link";

export function Footer({
  creatorUrl,
  partnerUrl,
  prizesEnabled,
  outcomeRef = "",
}: {
  creatorUrl: string;
  partnerUrl: string;
  prizesEnabled: boolean;
  outcomeRef?: string;
}) {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <p>
          A <a href={creatorUrl}>yellowpanther</a> challenge in partnership with{" "}
          <a href={outcomeHref(partnerUrl, outcomeRef)}>Outcome</a>.
        </p>
        {prizesEnabled ? null : <p className="footer-note">Points and shoutouts only.</p>}
      </div>
    </footer>
  );
}
